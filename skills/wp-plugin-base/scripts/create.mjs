#!/usr/bin/env node
/**
 * Creates a WordPress plugin from a release of quasipapa/wp-plugin-base and
 * publishes it as a new GitHub repository. Every check runs before anything is
 * written, and nothing reaches GitHub before the last step.
 *
 * Uses only Node.js built-ins, because an installed skill has no node_modules.
 * Run with --help for the options.
 */
import { spawn } from 'node:child_process';
import {
	accessSync,
	constants as fileConstants,
	existsSync,
	mkdtempSync,
	readFileSync,
	renameSync,
	rmSync,
	statSync,
} from 'node:fs';
import { constants } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const BASE_REPO = 'quasipapa/wp-plugin-base';
const BASE_URL = `https://github.com/${ BASE_REPO }.git`;
const OLDEST = 'v0.2.0';

const USAGE = `Usage: node create.mjs --name <name> --slug <slug> [options]

Creates a plugin from a wp-plugin-base release and publishes it on GitHub.

--name <name>            plugin name (required)
--slug <slug>            plugin slug (required)
--repo <[owner/]name>    GitHub repository; default: <gh login>/<slug>
--author <author>        plugin author; default: your gh login
--base <vX.Y.Z>          base release; default: the newest
--dir <path>             target directory; default: ./<repository name>
--nested                 allow a target inside another Git work tree
--public                 create a public repository; default: private
--dry-run                stop before the GitHub repository is created
--text-domain <domain>   passed to init-template.mjs
--namespace <prefix>     passed to init-template.mjs
--prefix <prefix>        passed to init-template.mjs
--license <license>      passed to init-template.mjs
--help                   show this help
`;

const INIT_OPTIONS = [ 'text-domain', 'namespace', 'prefix', 'license' ];

/** A reason to stop, shown without a stack trace. */
class Stop extends Error {}

/** SIGINT or SIGTERM stopped create; it exits with 128 + the signal number. */
class Stopped extends Stop {
	constructor( signal, message = `Stopped by ${ signal }.` ) {
		super( message );
		this.signal = signal;
	}
}

const SIGNALS = [ 'SIGINT', 'SIGTERM' ];
// The command that runs now, and the first signal create received.
let current;
let received;

/**
 * Passes SIGINT and SIGTERM to the running command instead of exiting, so the
 * code that waits for the command can remove what it wrote. Every wait is a
 * command, so a signal between two commands stops the next one.
 */
function stopOnSignals() {
	for ( const signal of SIGNALS )
		process.on( signal, () => {
			received ??= signal;
			current?.kill( signal );
		} );
}

/**
 * Runs a command without a shell.
 *
 * @param {string}   command           Executable.
 * @param {string[]} args              Arguments.
 * @param {Object}   [options]         Options.
 * @param {string}   [options.cwd]     Working directory.
 * @param {boolean}  [options.inherit] Show the output instead of returning it.
 * @return {Promise<string>} Trimmed standard output.
 * @throws {Stopped} If a signal stopped create or the command.
 * @throws {Error} With the error output as message and the exit code as status.
 */
function run( command, args, { cwd, inherit = false } = {} ) {
	return new Promise( ( resolveRun, reject ) => {
		if ( received ) {
			reject( new Stopped( received ) );
			return;
		}
		const child = spawn( command, args, {
			cwd,
			// Without output to show, stdin is empty, as with execFileSync().
			stdio: inherit ? 'inherit' : [ 'ignore', 'pipe', 'pipe' ],
		} );
		current = child;
		const output = { stdout: '', stderr: '' };
		for ( const stream of [ 'stdout', 'stderr' ] )
			child[ stream ]
				?.setEncoding( 'utf8' )
				.on( 'data', ( chunk ) => ( output[ stream ] += chunk ) );
		child.on( 'error', ( error ) => {
			current = undefined;
			reject(
				error.code === 'ENOENT'
					? new Stop( `${ command } is not installed.` )
					: error
			);
		} );
		child.on( 'close', ( status, signal ) => {
			current = undefined;
			// Ctrl+C reaches the command too, which may end before create sees it.
			const stopped =
				received ?? ( SIGNALS.includes( signal ) ? signal : undefined );
			if ( stopped ) reject( new Stopped( stopped ) );
			else if ( status === 0 ) resolveRun( output.stdout.trim() );
			else
				reject(
					Object.assign(
						new Error(
							output.stderr.trim() ||
								`${ command } ${ args.join( ' ' ) } failed.`
						),
						{ status }
					)
				);
		} );
	} );
}

const parseVersion = ( tag ) => /^v\d+\.\d+\.\d+$/.test( tag );

// Compares versions such as v0.10.0, 24.22.3 or 11.16.0 by their numbers.
const compareVersions = ( a, b ) => {
	const [ x, y ] = [ a, b ].map( ( version ) =>
		version.replace( /^v/, '' ).split( /[.-]/ ).slice( 0, 3 ).map( Number )
	);
	return x[ 0 ] - y[ 0 ] || x[ 1 ] - y[ 1 ] || x[ 2 ] - y[ 2 ];
};

function readOptions() {
	let values;
	try {
		( { values } = parseArgs( {
			options: {
				name: { type: 'string' },
				slug: { type: 'string' },
				repo: { type: 'string' },
				author: { type: 'string' },
				base: { type: 'string' },
				dir: { type: 'string' },
				nested: { type: 'boolean', default: false },
				public: { type: 'boolean', default: false },
				'dry-run': { type: 'boolean', default: false },
				help: { type: 'boolean', default: false },
				...Object.fromEntries(
					INIT_OPTIONS.map( ( option ) => [
						option,
						{ type: 'string' },
					] )
				),
			},
		} ) );
	} catch ( error ) {
		throw new Stop( `${ error.message }\n\n${ USAGE }` );
	}
	if ( values.help ) return values;
	for ( const option of [ 'name', 'slug' ] )
		if ( ! values[ option ] )
			throw new Stop( `Missing --${ option }.\n\n${ USAGE }` );
	return values;
}

async function newestRelease() {
	let tags;
	try {
		tags = (
			await run( 'gh', [
				'api',
				'--paginate',
				`repos/${ BASE_REPO }/releases?per_page=100`,
				'--jq',
				'.[] | select( .draft | not ) | .tag_name',
			] )
		).split( '\n' );
	} catch ( error ) {
		if ( error instanceof Stop ) throw error;
		throw new Stop(
			`Could not list the releases of ${ BASE_REPO }: ${ error.message }\n` +
				'Pass the release with --base vX.Y.Z.'
		);
	}
	const [ newest ] = tags
		.filter( parseVersion )
		.sort( ( a, b ) => compareVersions( b, a ) );
	if ( ! newest )
		throw new Stop(
			`${ BASE_REPO } has no release. Pass a tag with --base vX.Y.Z.`
		);
	return newest;
}

async function checkTag( tag ) {
	if ( ! parseVersion( tag ) )
		throw new Stop( `--base ${ tag }: expected a tag like ${ OLDEST }.` );
	if ( compareVersions( tag, OLDEST ) < 0 )
		throw new Stop(
			`--base ${ tag }: create supports ${ OLDEST } and later.`
		);
	try {
		await run( 'git', [
			'ls-remote',
			'--exit-code',
			'--tags',
			BASE_URL,
			`refs/tags/${ tag }`,
		] );
	} catch ( error ) {
		if ( error instanceof Stop ) throw error;
		if ( error.status === 2 )
			throw new Stop(
				`--base ${ tag }: ${ BASE_REPO } has no such tag.`
			);
		throw new Stop(
			`Could not reach ${ BASE_URL } to check ${ tag }: ${ error.message }`
		);
	}
	return tag;
}

async function checkRepositoryAbsent( repo ) {
	try {
		await run( 'gh', [ 'repo', 'view', repo, '--json', 'name' ] );
	} catch ( error ) {
		if ( error instanceof Stop ) throw error;
		if ( /Could not resolve to a Repository/.test( error.message ) ) return;
		throw new Stop(
			`Could not check whether ${ repo } exists: ${ error.message }`
		);
	}
	throw new Stop( `${ repo } already exists on GitHub.` );
}

/**
 * Stops unless gh is logged in. gh auth status calls a token it could not
 * check invalid, also when GitHub cannot be reached; its error line tells.
 */
async function checkLogin() {
	try {
		await run( 'gh', [ 'auth', 'status' ] );
	} catch ( error ) {
		if ( error instanceof Stop ) throw error;
		const output = error.message;
		if ( /not logged into any|\b401\b/.test( output ) )
			throw new Stop(
				'gh is not logged in, or its token is no longer valid. ' +
					`Run: gh auth login\n\n${ output }`
			);
		if (
			/dial tcp|no such host|connection refused|timeout|unreachable|error connecting/i.test(
				output
			)
		)
			throw new Stop(
				'Could not reach GitHub to check the gh login. Check the ' +
					`connection, then try again.\n\n${ output }`
			);
		throw new Stop(
			'gh auth status failed. Check that gh is logged in (gh auth login) ' +
				`and that GitHub can be reached.\n\n${ output }`
		);
	}
}

/**
 * Stops unless the target can be created: it is absent, its parent is a
 * writable directory, and it lies in no other Git work tree unless --nested
 * allows it.
 *
 * @param {string}  target Target directory.
 * @param {boolean} nested Value of --nested.
 */
async function checkTarget( target, nested ) {
	if ( existsSync( target ) ) throw new Stop( `${ target } already exists.` );
	const parent = dirname( target );
	let existing = parent;
	while ( ! existsSync( existing ) ) existing = dirname( existing );
	if ( ! statSync( existing ).isDirectory() )
		throw new Stop(
			`${ existing } is not a directory. Choose another --dir.`
		);
	if ( existing !== parent )
		throw new Stop(
			`${ parent } is missing. Create it or choose another --dir.`
		);
	try {
		accessSync( parent, fileConstants.W_OK );
	} catch {
		throw new Stop( `${ parent } is not writable. Choose another --dir.` );
	}
	if ( nested ) return;
	let workTree;
	try {
		workTree = await run( 'git', [ 'rev-parse', '--show-toplevel' ], {
			cwd: parent,
		} );
	} catch ( error ) {
		if ( error instanceof Stop ) throw error;
		return;
	}
	throw new Stop(
		`${ target } lies inside the Git work tree ${ workTree }. Choose ` +
			'another --dir, or pass --nested to create the plugin there.'
	);
}

/**
 * Checks everything that can be checked before anything is written.
 *
 * @param {Object} values Command line options.
 * @return {Object} What to create.
 */
async function prepare( values ) {
	const dryRun = values[ 'dry-run' ];
	await run( 'git', [ '--version' ] );
	const npmVersion = await run( 'npm', [ '--version' ] );
	try {
		await run( 'docker', [ 'info' ] );
	} catch ( error ) {
		if ( error instanceof Stop ) throw error;
		throw new Stop(
			`Docker is not running, but npm run i18n:generate needs it: ${ error.message }`
		);
	}
	try {
		await run( 'git', [ 'var', 'GIT_COMMITTER_IDENT' ] );
	} catch ( error ) {
		if ( error instanceof Stop ) throw error;
		throw new Stop(
			'git has no user name or email. Set user.name and user.email.'
		);
	}
	if ( ! dryRun ) await checkLogin();

	let login;
	const owner = async () => {
		if ( login === undefined ) {
			try {
				login = await run( 'gh', [ 'api', 'user', '--jq', '.login' ] );
			} catch ( error ) {
				if ( error instanceof Stop ) throw error;
				throw new Stop(
					`Could not read your GitHub login: ${ error.message }\n` +
						'Pass --author and --repo owner/name.'
				);
			}
		}
		return login;
	};
	const tag = await checkTag( values.base ?? ( await newestRelease() ) );
	const repoName = values.repo ?? values.slug;
	const repo = repoName.includes( '/' )
		? repoName
		: `${ await owner() }/${ repoName }`;
	if ( ! /^[\w.-]+\/[\w.-]+$/.test( repo ) )
		throw new Stop( `--repo ${ repoName }: expected owner/name.` );
	const author = values.author ?? ( await owner() );
	if ( ! dryRun ) await checkRepositoryAbsent( repo );

	const target = resolve( values.dir ?? basename( repo ) );
	await checkTarget( target, values.nested );

	return {
		...values,
		author,
		repo,
		tag,
		target,
		dryRun,
		npmVersion,
	};
}

/**
 * Stops if Node.js or npm are older than the release requires. Only the form
 * `>=X.Y.Z`, which the base uses, is checked.
 *
 * @param {string} root       Directory of the release.
 * @param {string} npmVersion Installed npm version.
 */
function checkEngines( root, npmVersion ) {
	const { engines = {} } = JSON.parse(
		readFileSync( join( root, 'package.json' ), 'utf8' )
	);
	const installed = { node: process.version, npm: npmVersion };
	const tooOld = Object.entries( installed )
		.filter( ( [ tool, version ] ) => {
			const required = /^>=(\d+\.\d+\.\d+)$/.exec(
				engines[ tool ] ?? ''
			);
			return required && compareVersions( version, required[ 1 ] ) < 0;
		} )
		.map(
			( [ tool, version ] ) =>
				`${ tool } ${ version } is installed, the release needs ${ engines[ tool ] }.`
		);
	if ( tooOld.length ) throw new Stop( tooOld.join( '\n' ) );
}

/**
 * Fetches the release and initializes it next to the target, then moves it
 * there. The target appears only if init accepted the values; the temporary
 * directory goes in any case, also on SIGINT or SIGTERM.
 *
 * @param {Object} plan Result of prepare().
 */
async function fetchAndInit( plan ) {
	const temporary = mkdtempSync(
		join( dirname( plan.target ), '.wppb-create-' )
	);
	try {
		const source = join( temporary, 'plugin' );
		try {
			await run( 'git', [
				'clone',
				'--quiet',
				'--depth=1',
				`--branch=${ plan.tag }`,
				'--config=advice.detachedHead=false',
				BASE_URL,
				source,
			] );
		} catch ( error ) {
			if ( error instanceof Stop ) throw error;
			throw new Stop(
				`Could not fetch ${ plan.tag }: ${ error.message }`
			);
		}
		rmSync( join( source, '.git' ), { recursive: true, force: true } );
		checkEngines( source, plan.npmVersion );
		const values = {
			name: plan.name,
			slug: plan.slug,
			author: plan.author,
			repo: plan.repo,
			...Object.fromEntries(
				INIT_OPTIONS.filter( ( option ) => plan[ option ] ).map(
					( option ) => [ option, plan[ option ] ]
				)
			),
		};
		try {
			await run(
				process.execPath,
				[
					'scripts/init-template.mjs',
					...Object.entries( values ).map(
						( [ option, value ] ) => `--${ option }=${ value }`
					),
				],
				{ cwd: source }
			);
		} catch ( error ) {
			if ( error instanceof Stop ) throw error;
			throw new Stop( error.message );
		}
		renameSync( source, plan.target );
	} finally {
		rmSync( temporary, { recursive: true, force: true } );
	}
}

const publishCommand = ( plan ) =>
	`gh repo create ${ plan.repo } --${ plan.public ? 'public' : 'private' } --source=. --remote=origin --push`;

/**
 * Installs, formats, translates and commits the plugin. A failure or a signal
 * keeps the directory and names the steps that are left.
 *
 * @param {Object} plan Result of prepare().
 */
async function build( plan ) {
	const steps = [
		[ 'npm', 'ci' ],
		[ 'npm', 'run', 'composer:install' ],
		[ 'npm', 'run', 'format' ],
		[ 'npm', 'run', 'i18n:generate' ],
		[ 'git', 'init', '--quiet', '-b', 'main' ],
		[ 'git', 'add', '-A' ],
		[
			'git',
			'commit',
			'--quiet',
			'-m',
			`Create ${ plan.name } from wp-plugin-base ${ plan.tag }`,
		],
	];
	for ( const [ index, [ command, ...args ] ] of steps.entries() ) {
		try {
			await run( command, args, { cwd: plan.target, inherit: true } );
		} catch ( error ) {
			const step = `${ command } ${ args.join( ' ' ) }`;
			const stopped = error instanceof Stopped;
			const left = steps
				.slice( index )
				.map( ( remaining ) => `  ${ remaining.join( ' ' ) }` )
				.concat( `  ${ publishCommand( plan ) }` );
			const message =
				( stopped
					? `Stopped by ${ error.signal } during ${ step } in ${ plan.target }.\n`
					: `${ step } failed in ${ plan.target }.\n` ) +
				'The directory stays, and nothing was created on GitHub. ' +
				( stopped ? 'To finish' : 'Fix the cause, then' ) +
				' run the remaining steps there:\n' +
				left.join( '\n' );
			throw stopped
				? new Stopped( error.signal, message )
				: new Stop( message );
		}
	}
}

async function main() {
	const values = readOptions();
	if ( values.help ) {
		process.stdout.write( USAGE );
		return;
	}
	const plan = await prepare( values );
	await fetchAndInit( plan );
	await build( plan );
	if ( plan.dryRun ) {
		console.log(
			`\nCreated ${ plan.target } from wp-plugin-base ${ plan.tag }; ` +
				'dry run, so nothing was published. To publish it:\n' +
				`  cd ${ plan.target }\n  ${ publishCommand( plan ) }`
		);
		return;
	}
	try {
		await run(
			'gh',
			[
				'repo',
				'create',
				plan.repo,
				`--${ plan.public ? 'public' : 'private' }`,
				`--source=${ plan.target }`,
				'--remote=origin',
				'--push',
			],
			{ inherit: true }
		);
	} catch ( error ) {
		if ( error instanceof Stopped )
			throw new Stopped(
				error.signal,
				`Stopped by ${ error.signal } while creating ${ plan.repo }. ` +
					`The plugin is committed in ${ plan.target }. Check whether ` +
					`the repository exists: gh repo view ${ plan.repo }`
			);
		// gh creates the repository before it pushes, so it may exist now.
		let created = true;
		try {
			await run( 'gh', [ 'repo', 'view', plan.repo, '--json', 'name' ] );
		} catch ( viewError ) {
			if ( viewError instanceof Stopped ) throw viewError;
			created = false;
		}
		if ( created )
			throw new Stop(
				`${ plan.repo } was created, but the push failed. The plugin is ` +
					`committed in ${ plan.target }. Push it from there:\n` +
					`  cd ${ plan.target }\n` +
					`  git remote get-url origin || git remote add origin https://github.com/${ plan.repo }.git\n` +
					'  git push -u origin main'
			);
		throw new Stop(
			`Creating ${ plan.repo } failed; nothing was created on GitHub. The ` +
				`plugin is committed in ${ plan.target }. Publish it from there:\n` +
				`  cd ${ plan.target }\n  ${ publishCommand( plan ) }`
		);
	}
	console.log(
		`\nCreated https://github.com/${ plan.repo } from wp-plugin-base ${ plan.tag }. Next:\n` +
			`  cd ${ plan.target }\n  npm run env:start\n  npm run check`
	);
}

stopOnSignals();
try {
	await main();
} catch ( error ) {
	if ( ! ( error instanceof Stop ) ) throw error;
	console.error( error.message );
	process.exit(
		error instanceof Stopped ? 128 + constants.signals[ error.signal ] : 1
	);
}

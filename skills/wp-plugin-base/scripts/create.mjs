#!/usr/bin/env node
/**
 * Creates a WordPress plugin from a release of quasipapa/wp-plugin-base and
 * publishes it as a new GitHub repository. Every check runs before anything is
 * written, and nothing reaches GitHub before the last step.
 *
 * Uses only Node.js built-ins, because an installed skill has no node_modules.
 * Run with --help for the options.
 */
import { execFileSync } from 'node:child_process';
import {
	existsSync,
	mkdtempSync,
	readFileSync,
	renameSync,
	rmSync,
} from 'node:fs';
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

/**
 * Runs a command without a shell and returns its output.
 *
 * @param {string}   command   Executable.
 * @param {string[]} args      Arguments.
 * @param {Object}   [options] Options of execFileSync().
 * @return {string} Trimmed standard output.
 * @throws {Error} With the error output as message and the exit code as status.
 */
function run( command, args, options = {} ) {
	try {
		return execFileSync( command, args, {
			encoding: 'utf8',
			stdio: 'pipe',
			...options,
		} ).trim();
	} catch ( error ) {
		if ( error.code === 'ENOENT' )
			throw new Stop( `${ command } is not installed.` );
		throw Object.assign(
			new Error( error.stderr?.trim() || error.message ),
			{ status: error.status }
		);
	}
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

function newestRelease() {
	let tags;
	try {
		tags = run( 'gh', [
			'api',
			'--paginate',
			`repos/${ BASE_REPO }/releases?per_page=100`,
			'--jq',
			'.[] | select( .draft | not ) | .tag_name',
		] ).split( '\n' );
	} catch ( error ) {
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

function checkTag( tag ) {
	if ( ! parseVersion( tag ) )
		throw new Stop( `--base ${ tag }: expected a tag like ${ OLDEST }.` );
	if ( compareVersions( tag, OLDEST ) < 0 )
		throw new Stop(
			`--base ${ tag }: create supports ${ OLDEST } and later.`
		);
	try {
		run( 'git', [
			'ls-remote',
			'--exit-code',
			'--tags',
			BASE_URL,
			`refs/tags/${ tag }`,
		] );
	} catch ( error ) {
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

function checkRepositoryAbsent( repo ) {
	try {
		run( 'gh', [ 'repo', 'view', repo, '--json', 'name' ] );
	} catch ( error ) {
		if ( /Could not resolve to a Repository/.test( error.message ) ) return;
		throw new Stop(
			`Could not check whether ${ repo } exists: ${ error.message }`
		);
	}
	throw new Stop( `${ repo } already exists on GitHub.` );
}

/**
 * Checks everything that can be checked before anything is written.
 *
 * @param {Object} values Command line options.
 * @return {Object} What to create.
 */
function prepare( values ) {
	const dryRun = values[ 'dry-run' ];
	run( 'git', [ '--version' ] );
	const npmVersion = run( 'npm', [ '--version' ] );
	try {
		run( 'docker', [ 'info' ] );
	} catch ( error ) {
		if ( error instanceof Stop ) throw error;
		throw new Stop(
			`Docker is not running, but npm run i18n:generate needs it: ${ error.message }`
		);
	}
	try {
		run( 'git', [ 'var', 'GIT_COMMITTER_IDENT' ] );
	} catch {
		throw new Stop(
			'git has no user name or email. Set user.name and user.email.'
		);
	}
	if ( ! dryRun ) {
		try {
			run( 'gh', [ 'auth', 'status' ] );
		} catch ( error ) {
			if ( error instanceof Stop ) throw error;
			throw new Stop( 'gh is not logged in. Run: gh auth login' );
		}
	}

	let login;
	const owner = () => {
		if ( login === undefined ) {
			try {
				login = run( 'gh', [ 'api', 'user', '--jq', '.login' ] );
			} catch ( error ) {
				throw new Stop(
					`Could not read your GitHub login: ${ error.message }\n` +
						'Pass --author and --repo owner/name.'
				);
			}
		}
		return login;
	};
	const tag = checkTag( values.base ?? newestRelease() );
	const repoName = values.repo ?? values.slug;
	const repo = repoName.includes( '/' )
		? repoName
		: `${ owner() }/${ repoName }`;
	if ( ! /^[\w.-]+\/[\w.-]+$/.test( repo ) )
		throw new Stop( `--repo ${ repoName }: expected owner/name.` );
	const author = values.author ?? owner();
	if ( ! dryRun ) checkRepositoryAbsent( repo );

	const target = resolve( values.dir ?? basename( repo ) );
	if ( existsSync( target ) ) throw new Stop( `${ target } already exists.` );
	if ( ! existsSync( dirname( target ) ) )
		throw new Stop(
			`${ dirname( target ) } is missing. Create it or choose another --dir.`
		);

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
 * there. The target appears only if init accepted the values.
 *
 * @param {Object} plan Result of prepare().
 */
function fetchAndInit( plan ) {
	const temporary = mkdtempSync(
		join( dirname( plan.target ), '.wppb-create-' )
	);
	try {
		const source = join( temporary, 'plugin' );
		try {
			run( 'git', [
				'clone',
				'--quiet',
				'--depth=1',
				`--branch=${ plan.tag }`,
				'--config=advice.detachedHead=false',
				BASE_URL,
				source,
			] );
		} catch ( error ) {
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
			run(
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
 * Installs, formats, translates and commits the plugin. A failure keeps the
 * directory and names the steps that are left.
 *
 * @param {Object} plan Result of prepare().
 */
function build( plan ) {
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
	steps.forEach( ( [ command, ...args ], index ) => {
		try {
			execFileSync( command, args, {
				cwd: plan.target,
				stdio: 'inherit',
			} );
		} catch {
			const left = steps
				.slice( index )
				.map( ( step ) => `  ${ step.join( ' ' ) }` )
				.concat( `  ${ publishCommand( plan ) }` );
			throw new Stop(
				`${ command } ${ args.join( ' ' ) } failed in ${ plan.target }.\n` +
					'The directory stays, and nothing was created on GitHub. ' +
					'Fix the cause, then run the remaining steps there:\n' +
					left.join( '\n' )
			);
		}
	} );
}

function main() {
	const values = readOptions();
	if ( values.help ) {
		process.stdout.write( USAGE );
		return;
	}
	const plan = prepare( values );
	fetchAndInit( plan );
	build( plan );
	if ( plan.dryRun ) {
		console.log(
			`\nCreated ${ plan.target } from wp-plugin-base ${ plan.tag }; ` +
				'dry run, so nothing was published. To publish it:\n' +
				`  cd ${ plan.target }\n  ${ publishCommand( plan ) }`
		);
		return;
	}
	try {
		execFileSync(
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
			{ stdio: 'inherit' }
		);
	} catch {
		// gh creates the repository before it pushes, so it may exist now.
		let created = true;
		try {
			run( 'gh', [ 'repo', 'view', plan.repo, '--json', 'name' ] );
		} catch {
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

try {
	main();
} catch ( error ) {
	if ( ! ( error instanceof Stop ) ) throw error;
	console.error( error.message );
	process.exit( 1 );
}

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
import { existsSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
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

const parseVersion = ( tag ) =>
	/^v(\d+)\.(\d+)\.(\d+)$/.exec( tag )?.slice( 1 ).map( Number );

const compareVersions = ( a, b ) => {
	const [ x, y ] = [ parseVersion( a ), parseVersion( b ) ];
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
			throw new Stop( `--base ${ tag }: ${ BASE_REPO } has no such tag.` );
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
		if ( /Could not resolve to a Repository/.test( error.message ) )
			return;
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

function main() {
	const values = readOptions();
	if ( values.help ) {
		process.stdout.write( USAGE );
		return;
	}
	prepare( values );
}

try {
	main();
} catch ( error ) {
	if ( ! ( error instanceof Stop ) ) throw error;
	console.error( error.message );
	process.exit( 1 );
}

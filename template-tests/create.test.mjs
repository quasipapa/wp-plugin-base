/**
 * The `create` command of the skill: it builds a plugin from a base release
 * and publishes it. The base is a local repository with tags, and `gh`, `npm`
 * and `docker` are stubs that record their calls, so nothing reaches GitHub.
 *
 * Usage: node --test template-tests/*.test.mjs
 */
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
	chmodSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { copyTemplate, readJson, template } from './helpers.mjs';

const BASE_URL = 'https://github.com/quasipapa/wp-plugin-base.git';
const CREATE = join( template, 'skills/wp-plugin-base/scripts/create.mjs' );

// One stub for gh, npm and docker; it acts by its file name and stub.json.
const stub = `#!/usr/bin/env node
const { appendFileSync, readFileSync } = require( 'node:fs' );
const { basename, join } = require( 'node:path' );
const tool = basename( __filename );
const args = process.argv.slice( 2 );
const config = JSON.parse( readFileSync( join( __dirname, 'stub.json' ), 'utf8' ) );
appendFileSync(
	join( __dirname, 'calls.jsonl' ),
	JSON.stringify( { tool, args, cwd: process.cwd() } ) + '\\n'
);
const fail = ( message ) => {
	console.error( message );
	process.exit( 1 );
};
if ( tool === 'gh' ) {
	const [ command, sub ] = args;
	if ( command === 'auth' && config.offline )
		fail( 'You are not logged into any GitHub hosts.' );
	if ( command === 'api' ) {
		if ( config.offline ) fail( 'error connecting to api.github.com' );
		if ( sub === 'user' ) console.log( 'octocat' );
		else process.stdout.write( config.releases.map( ( tag ) => tag + '\\n' ).join( '' ) );
	}
	// With pushFails, gh repo create creates the repository and then fails.
	const created = () =>
		readFileSync( join( __dirname, 'calls.jsonl' ), 'utf8' ).includes( '"create"' );
	if ( command === 'repo' && sub === 'create' && config.pushFails )
		fail( 'failed to run git: git push: exit status 128' );
	if ( command === 'repo' && sub === 'view' && ! config.existing.includes( args[ 2 ] ) && ! ( config.pushFails && created() ) )
		fail( "GraphQL: Could not resolve to a Repository with the name '" + args[ 2 ] + "'." );
} else if ( tool === 'npm' ) {
	if ( args[ 0 ] === '--version' ) console.log( '11.16.0' );
	else if ( args[ 0 ] === 'run' && args[ 1 ] === config.failNpm )
		fail( 'npm stub: ' + args[ 1 ] + ' failed' );
} else if ( tool === 'docker' && config.noDocker ) {
	fail( 'Cannot connect to the Docker daemon.' );
}
`;

let env;
let workspace;
let removeBase;

const git = ( cwd, ...args ) =>
	execFileSync( 'git', args, { cwd, encoding: 'utf8', env } ).trim();

before( () => {
	workspace = mkdtempSync( join( tmpdir(), 'wppb-create-' ) );
	env = {
		...process.env,
		GIT_AUTHOR_NAME: 'Test',
		GIT_AUTHOR_EMAIL: 'test@example.invalid',
		GIT_COMMITTER_NAME: 'Test',
		GIT_COMMITTER_EMAIL: 'test@example.invalid',
		GIT_CONFIG_GLOBAL: '/dev/null',
		GIT_CONFIG_COUNT: '1',
	};
	const base = copyTemplate( {
		after: ( remove ) => {
			removeBase = remove;
		},
	} );
	env.GIT_CONFIG_KEY_0 = `url.${ pathToFileURL( base ) }.insteadOf`;
	env.GIT_CONFIG_VALUE_0 = BASE_URL;
	git( base, 'init', '-qb', 'main' );
	const editJson = ( path, edit ) => {
		const value = readJson( base, path );
		edit( value );
		writeFileSync(
			join( base, path ),
			JSON.stringify( value, null, '\t' ) + '\n'
		);
	};
	const { engines } = readJson( base, 'package.json' );
	const release = ( version, nodeVersion = engines.node ) => {
		editJson( 'template-meta/base.json', ( meta ) => {
			meta.version = version;
		} );
		editJson( 'package.json', ( manifest ) => {
			manifest.engines.node = nodeVersion;
		} );
		git( base, 'add', '-A' );
		git( base, 'commit', '-qm', version );
		git( base, 'tag', version );
	};
	release( 'v0.1.1' );
	release( 'v0.5.0', '>=99.0.0' );
	release( 'v0.9.0' );
	release( 'v0.10.0' );
} );

after( () => {
	removeBase();
	rmSync( workspace, { recursive: true, force: true } );
} );

/**
 * Prepares an empty parent directory and the stubs for one run of create.
 *
 * @param {Object}   t                Test context.
 * @param {Object}   [stubs]          Behaviour of the stubs.
 * @param {boolean}  [stubs.offline]  gh is neither logged in nor reachable.
 * @param {string[]} [stubs.existing] Repositories that exist on GitHub.
 * @param {string}   [stubs.failNpm]  npm script that fails.
 * @param {boolean}  [stubs.noDocker] Docker is not running.
 * @param {boolean}  [stubs.pushFails] gh repo create creates, then fails.
 * @return {Object} The parent directory and helpers.
 */
function createRun( t, stubs = {} ) {
	const root = mkdtempSync( join( workspace, 'run-' ) );
	t.after( () => rmSync( root, { recursive: true, force: true } ) );
	const dir = join( root, 'parent' );
	const bin = join( root, 'bin' );
	mkdirSync( dir );
	mkdirSync( bin );
	writeFileSync(
		join( bin, 'stub.json' ),
		JSON.stringify( {
			releases: [ 'v0.9.0', 'v0.10.0', 'v0.5.0' ],
			existing: [],
			...stubs,
		} )
	);
	for ( const tool of [ 'gh', 'npm', 'docker' ] ) {
		writeFileSync( join( bin, tool ), stub );
		chmodSync( join( bin, tool ), 0o755 );
	}
	const calls = join( bin, 'calls.jsonl' );
	return {
		dir,
		bin,
		run: ( ...args ) =>
			spawnSync( process.execPath, [ CREATE, ...args ], {
				cwd: dir,
				encoding: 'utf8',
				env: {
					...env,
					PATH: `${ bin }${ delimiter }${ process.env.PATH }`,
				},
			} ),
		calls: () =>
			existsSync( calls )
				? readFileSync( calls, 'utf8' )
						.trim()
						.split( '\n' )
						.map( ( line ) => JSON.parse( line ) )
				: [],
	};
}

const published = ( calls ) =>
	calls.some(
		( { tool, args } ) =>
			tool === 'gh' && args[ 0 ] === 'repo' && args[ 1 ] === 'create'
	);

describe( 'create stops before writing anything', { concurrency: true }, () => {
	const plugin = [ '--name', 'My Plugin', '--slug', 'my-plugin' ];
	const known = [ '--author', 'octocat', '--repo', 'octocat/my-plugin' ];
	const cases = [
		[ 'unknown option', {}, [ ...plugin, '--colour', 'red' ], /--colour/ ],
		[ 'missing name', {}, [ '--slug', 'x', '--dry-run' ], /--name/ ],
		[
			'Docker not running',
			{ noDocker: true },
			[ ...plugin, '--dry-run' ],
			/Docker/,
		],
		[
			'tag older than v0.2.0',
			{},
			[ ...plugin, '--base', 'v0.1.1', '--dry-run' ],
			/v0\.2\.0/,
		],
		[
			'unknown tag',
			{},
			[ ...plugin, '--base', 'v9.9.9', '--dry-run' ],
			/v9\.9\.9/,
		],
		[
			'no release list',
			{ offline: true },
			[ ...plugin, ...known, '--dry-run' ],
			/--base/,
		],
		[
			'repository exists',
			{ existing: [ 'octocat/my-plugin' ] },
			[ ...plugin, '--base', 'v0.9.0' ],
			/octocat\/my-plugin/,
		],
		[
			'repository without owner belongs to the gh login',
			{ existing: [ 'octocat/other-name' ] },
			[ ...plugin, '--repo', 'other-name', '--base', 'v0.9.0' ],
			/octocat\/other-name/,
		],
		[
			'parent directory missing',
			{},
			[ ...plugin, '--dir', 'missing/deeper', '--dry-run' ],
			/missing/,
		],
		[
			'not logged in',
			{ offline: true },
			[ ...plugin, ...known, '--base', 'v0.9.0' ],
			/gh auth login/,
		],
	];
	for ( const [ name, stubs, args, message ] of cases ) {
		test( name, ( t ) => {
			const { dir, run, calls } = createRun( t, stubs );
			const result = run( ...args );
			assert.equal( result.status, 1, result.stdout );
			assert.match( result.stderr, message );
			assert.deepEqual( readdirSync( dir ), [] );
			assert.ok( ! published( calls() ) );
		} );
	}

	test( 'directory exists', ( t ) => {
		const { dir, run, calls } = createRun( t );
		mkdirSync( join( dir, 'my-plugin' ) );
		const result = run( ...plugin, '--base', 'v0.9.0', '--dry-run' );
		assert.equal( result.status, 1, result.stdout );
		assert.match( result.stderr, /exists/ );
		assert.deepEqual( readdirSync( dir ), [ 'my-plugin' ] );
		assert.deepEqual( readdirSync( join( dir, 'my-plugin' ) ), [] );
		assert.ok( ! published( calls() ) );
	} );

	test( '--help lists the options', ( t ) => {
		const result = createRun( t ).run( '--help' );
		assert.equal( result.status, 0, result.stderr );
		assert.match( result.stdout, /--dry-run/ );
	} );
} );

describe( 'create builds the plugin', { concurrency: true }, () => {
	const plugin = [ '--name', 'My Plugin', '--slug', 'my-plugin' ];
	// One dry run from the newest release, shared by the tests that read it.
	const cleanups = [];
	let created;
	let target;
	before( () => {
		const context = { after: ( cleanup ) => cleanups.push( cleanup ) };
		created = createRun( context );
		created.result = created.run( ...plugin, '--dry-run' );
		target = join( created.dir, 'my-plugin' );
	} );
	after( () => cleanups.forEach( ( cleanup ) => cleanup() ) );

	const succeeded = ( result ) =>
		assert.equal( result.status, 0, result.stderr + result.stdout );

	test( 'from the newest release by version order', () => {
		succeeded( created.result );
		assert.equal(
			readJson( target, 'template-meta/base-lock.json' ).baseVersion,
			'v0.10.0'
		);
	} );

	test( 'as one commit on main', () => {
		succeeded( created.result );
		assert.equal(
			git( target, 'log', '--format=%s' ),
			'Create My Plugin from wp-plugin-base v0.10.0'
		);
		assert.equal( git( target, 'branch', '--show-current' ), 'main' );
		assert.equal( git( target, 'status', '--porcelain' ), '' );
	} );

	test( 'installs, formats and translates in the new directory', () => {
		succeeded( created.result );
		const npm = created
			.calls()
			.filter(
				( { tool, args } ) =>
					tool === 'npm' && args[ 0 ] !== '--version'
			);
		assert.deepEqual(
			npm.map( ( { args } ) => args.join( ' ' ) ),
			[ 'ci', 'run composer:install', 'run format', 'run i18n:generate' ]
		);
		for ( const { cwd } of npm ) assert.equal( cwd, target );
	} );

	test( 'without drift or placeholders', () => {
		succeeded( created.result );
		const audit = spawnSync(
			process.execPath,
			[ 'scripts/base-audit.mjs', '--json' ],
			{
				cwd: target,
				encoding: 'utf8',
				env: {
					...env,
					PATH: `${ created.bin }${ delimiter }${ process.env.PATH }`,
				},
			}
		);
		succeeded( audit );
		const report = JSON.parse( audit.stdout );
		assert.equal( report.releaseCheck, 'up-to-date' );
		const changed = Object.entries( report.files ).filter(
			( [ , { status } ] ) => status !== 'unchanged'
		);
		assert.deepEqual( changed, [] );
		const tokens = spawnSync(
			'git',
			[ 'grep', '-lE', '(^|[^$])\\{\\{[A-Z_]+\\}\\}' ],
			{ cwd: target, encoding: 'utf8' }
		);
		assert.deepEqual( tokens.stdout.trim().split( '\n' ), [
			'docs/using-the-base/build.md',
			'scripts/init-template.mjs',
		] );
	} );

	test( 'from a given release', ( t ) => {
		const { dir, run } = createRun( t );
		succeeded( run( ...plugin, '--base', 'v0.9.0', '--dry-run' ) );
		assert.equal(
			readJson( join( dir, 'my-plugin' ), 'template-meta/base-lock.json' )
				.baseVersion,
			'v0.9.0'
		);
	} );

	test( 'with a repository name that differs from the slug', ( t ) => {
		const { dir, run } = createRun( t );
		const name = 'My "Quoted" & Plugin';
		succeeded(
			run(
				'--name',
				name,
				'--slug',
				'my-plugin',
				'--repo',
				'octocat/other-name',
				'--dry-run'
			)
		);
		const root = join( dir, 'other-name' );
		const config = readJson( root, 'plugin.config.json' );
		assert.equal( config.slug, 'my-plugin' );
		assert.equal( config.repo, 'octocat/other-name' );
		assert.equal( config.name, name );
		assert.ok( existsSync( join( root, 'my-plugin.php' ) ) );
		assert.deepEqual( readdirSync( dir ), [ 'other-name' ] );
	} );

	test( 'not with an invalid slug', ( t ) => {
		const { dir, run } = createRun( t );
		const result = run(
			'--name',
			'Viewer',
			'--slug',
			'3d-viewer',
			'--dry-run'
		);
		assert.equal( result.status, 1, result.stdout );
		assert.match( result.stderr, /--slug/ );
		assert.deepEqual( readdirSync( dir ), [] );
	} );

	test( 'not if the release needs a newer Node.js', ( t ) => {
		const { dir, run } = createRun( t );
		const result = run( ...plugin, '--base', 'v0.5.0', '--dry-run' );
		assert.equal( result.status, 1, result.stdout );
		assert.match( result.stderr, />=99\.0\.0/ );
		assert.deepEqual( readdirSync( dir ), [] );
	} );

	test( 'keeps the directory if a step fails', ( t ) => {
		const { dir, run, calls } = createRun( t, { failNpm: 'format' } );
		const result = run( ...plugin );
		assert.equal( result.status, 1, result.stdout );
		assert.match( result.stderr, /npm run format/ );
		assert.ok( result.stderr.includes( join( dir, 'my-plugin' ) ) );
		assert.ok( existsSync( join( dir, 'my-plugin', 'my-plugin.php' ) ) );
		assert.ok( ! published( calls() ) );
	} );
} );

describe( 'create publishes', { concurrency: true }, () => {
	const plugin = [ '--name', 'My Plugin', '--slug', 'my-plugin' ];
	const ghCalls = ( calls ) =>
		calls
			.filter( ( { tool } ) => tool === 'gh' )
			.map( ( { args } ) => args );

	for ( const visibility of [ 'private', 'public' ] ) {
		test( `as a ${ visibility } repository, last`, ( t ) => {
			const { dir, run, calls } = createRun( t );
			const args = visibility === 'public' ? [ '--public' ] : [];
			const result = run( ...plugin, ...args );
			assert.equal( result.status, 0, result.stderr + result.stdout );
			assert.deepEqual( calls().at( -1 ).args, [
				'repo',
				'create',
				'octocat/my-plugin',
				`--${ visibility }`,
				`--source=${ join( dir, 'my-plugin' ) }`,
				'--remote=origin',
				'--push',
			] );
		} );
	}

	test( 'advises a push if the repository exists but the push failed', ( t ) => {
		const { dir, run } = createRun( t, { pushFails: true } );
		const result = run( ...plugin );
		assert.equal( result.status, 1, result.stdout );
		assert.match( result.stderr, /octocat\/my-plugin was created/ );
		assert.ok(
			result.stderr.includes( `cd ${ join( dir, 'my-plugin' ) }` ),
			result.stderr
		);
		assert.match( result.stderr, /git push -u origin main/ );
		assert.doesNotMatch( result.stderr, /gh repo create/ );
	} );

	test( 'nothing in a dry run', ( t ) => {
		const { run, calls } = createRun( t );
		const result = run( ...plugin, '--dry-run' );
		assert.equal( result.status, 0, result.stderr + result.stdout );
		assert.deepEqual(
			ghCalls( calls() ).filter( ( [ command ] ) => command !== 'api' ),
			[]
		);
	} );
} );

describe( 'SKILL.md', () => {
	const skill = join( template, 'skills/wp-plugin-base/SKILL.md' );
	const options = ( text ) =>
		[ ...new Set( text.match( /--[a-z][a-z-]*/g ) ) ].sort();

	test( 'documents exactly the options of create', ( t ) => {
		const help = createRun( t ).run( '--help' ).stdout;
		const usage = help
			.split( '\n' )
			.filter( ( line ) => line.startsWith( '--' ) )
			.join( '\n' );
		const section = readFileSync( skill, 'utf8' )
			.split( /^## /m )
			.find( ( part ) => part.startsWith( 'Create' ) );
		assert.ok( section, 'SKILL.md has a "## Create" section' );
		assert.deepEqual( options( section ), options( usage ) );
	} );

	test( 'names nothing that the base has removed', () => {
		const text = readFileSync( skill, 'utf8' );
		for ( const removed of [ 'managed-files.txt', '--base-version' ] )
			assert.ok( ! text.includes( removed ), removed );
	} );
} );

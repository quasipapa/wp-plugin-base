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
	if ( command === 'repo' && sub === 'view' && ! config.existing.includes( args[ 2 ] ) )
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

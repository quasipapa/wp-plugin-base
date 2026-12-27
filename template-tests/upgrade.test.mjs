/**
 * Lifecycle of a derived plugin: create it from a base release, or adopt an
 * existing plugin, then audit it and upgrade it. The base and the plugin's
 * remote are local repositories, and `gh` is a stub, so nothing reaches GitHub.
 *
 * Usage: node --test template-tests/*.test.mjs
 */
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
	appendFileSync,
	chmodSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import Ajv from 'ajv/dist/2020.js';
import { copyTemplate, init, read, readJson } from './helpers.mjs';

const BASE_URL = 'https://github.com/quasipapa/wp-plugin-base.git';

// Answers `gh api` with the tags in releases.txt and records pull requests.
const ghStub = `#!/usr/bin/env node
const { appendFileSync, existsSync, readFileSync } = require( 'node:fs' );
const { join } = require( 'node:path' );
const args = process.argv.slice( 2 );
const releases = join( __dirname, 'releases.txt' );
if ( args[ 0 ] === 'api' ) {
	if ( ! existsSync( releases ) ) {
		console.error( 'gh: could not resolve host' );
		process.exit( 1 );
	}
	process.stdout.write( readFileSync( releases, 'utf8' ) );
} else if ( existsSync( join( __dirname, 'offline' ) ) ) {
	console.error( 'gh: not logged in' );
	process.exit( 1 );
} else {
	const body = args.includes( '--body-file' ) ? readFileSync( 0, 'utf8' ) : '';
	appendFileSync( join( __dirname, 'pulls.jsonl' ), JSON.stringify( { args, body } ) + '\\n' );
}
`;

const git = ( cwd, ...args ) =>
	execFileSync( 'git', args, { cwd, encoding: 'utf8', env } ).trim();

let env;
let workspace;
let base;
let removeBase;

function editJson( root, path, edit ) {
	const value = readJson( root, path );
	edit( value );
	writeFileSync(
		join( root, path ),
		JSON.stringify( value, null, '\t' ) + '\n'
	);
}

function commit( root, message ) {
	git( root, 'add', '-A' );
	git( root, 'commit', '-qm', message );
}

function releaseBase( version ) {
	editJson( base, 'template-meta/base.json', ( meta ) => {
		meta.version = version;
	} );
	commit( base, version );
	git( base, 'tag', version );
}

before( () => {
	workspace = mkdtempSync( join( tmpdir(), 'wppb-upgrade-' ) );
	const identity = { name: 'Test', email: 'test@example.invalid' };
	env = {
		...process.env,
		GIT_AUTHOR_NAME: identity.name,
		GIT_AUTHOR_EMAIL: identity.email,
		GIT_COMMITTER_NAME: identity.name,
		GIT_COMMITTER_EMAIL: identity.email,
		GIT_CONFIG_GLOBAL: '/dev/null',
		GIT_CONFIG_COUNT: '1',
	};

	base = copyTemplate( {
		after: ( remove ) => {
			removeBase = remove;
		},
	} );
	env.GIT_CONFIG_KEY_0 = `url.${ pathToFileURL( base ) }.insteadOf`;
	env.GIT_CONFIG_VALUE_0 = BASE_URL;
	git( base, 'init', '-qb', 'main' );
	releaseBase( 'v1.0.0' );

	// v1.1.0: every kind of change.
	appendFileSync(
		join( base, '.wp-env.json' ),
		'\n' // Contains placeholders, so it must arrive with the plugin's values.
	);
	appendFileSync( join( base, '.editorconfig' ), '# base v1.1.0\n' );
	writeFileSync(
		join( base, 'scripts/new-tool.mjs' ),
		"export const slug = '{{SLUG}}';\n"
	);
	rmSync( join( base, 'tests/vitest/style-mock.js' ) );
	appendFileSync( join( base, 'readme.txt' ), '\nSeeded change.\n' );
	appendFileSync(
		join( base, 'template-meta/project/AGENTS.md' ),
		'\nSeeded change.\n'
	);
	appendFileSync( join( base, 'plugin-main.php' ), '// Seeded change.\n' );
	appendFileSync(
		join( base, 'docs/operations/ci.md' ),
		'\nManaged change.\n'
	);
	editJson( base, 'template-meta/file-classes.json', ( classes ) => {
		classes.managed = classes.managed
			.filter(
				( path ) =>
					! [
						'tests/vitest/style-mock.js',
						'.gitattributes',
					].includes( path )
			)
			.concat( 'scripts/new-tool.mjs' );
		classes.seeded.push( '.gitattributes' );
	} );
	editJson( base, 'package.json', ( manifest ) => {
		manifest.scripts.build = 'wp-scripts build --base';
		manifest.scripts.start = 'wp-scripts start --base';
		delete manifest.devDependencies[ 'github-slugger' ];
	} );
	writeFileSync(
		join( base, 'CHANGELOG.md' ),
		read( base, 'CHANGELOG.md' ).replace(
			'## v0.1.0',
			'## v1.1.0\n\n- First upgrade, see [CI](template-docs/ci.md).\n\n## v0.1.0'
		)
	);
	releaseBase( 'v1.1.0' );

	// v1.2.0: the file that the plugin changed changes once more.
	appendFileSync( join( base, '.editorconfig' ), '# base v1.2.0\n' );
	releaseBase( 'v1.2.0' );
} );

after( () => {
	removeBase();
	rmSync( workspace, { recursive: true, force: true } );
} );

/**
 * Creates a plugin from v1.0.0 with a remote and a stub for `gh`.
 *
 * @param {Object} t Test context.
 * @return {Object} Directory and helpers.
 */
function createPlugin( t ) {
	const dir = mkdtempSync( join( workspace, 'plugin-' ) );
	t.after( () => rmSync( dir, { recursive: true, force: true } ) );
	const root = join( dir, 'plugin' );
	const remote = join( dir, 'remote.git' );
	const bin = join( dir, 'bin' );
	git( dir, 'clone', '-q', '--branch', 'v1.0.0', BASE_URL, root );
	rmSync( join( root, '.git' ), { recursive: true } );
	const result = init( root );
	assert.equal( result.status, 0, result.stderr );
	git( dir, 'init', '-q', '--bare', remote );
	git( root, 'init', '-qb', 'main' );
	git( root, 'remote', 'add', 'origin', remote );
	commit( root, 'Initial commit' );
	git( root, 'push', '-q', 'origin', 'main' );
	mkdirSync( bin );
	writeFileSync( join( bin, 'gh' ), ghStub );
	chmodSync( join( bin, 'gh' ), 0o755 );
	const pulls = join( bin, 'pulls.jsonl' );
	const node = ( script, ...args ) =>
		spawnSync( process.execPath, [ script, ...args ], {
			cwd: root,
			encoding: 'utf8',
			env: {
				...env,
				PATH: `${ bin }${ delimiter }${ process.env.PATH }`,
			},
		} );
	return {
		root,
		remote,
		bin,
		publish: ( ...tags ) =>
			writeFileSync(
				join( bin, 'releases.txt' ),
				tags.map( ( tag ) => `${ tag }\n` ).join( '' )
			),
		run: ( script, ...args ) => node( `scripts/${ script }`, ...args ),
		// Runs base-adopt.mjs from a checkout of the tag, as adopt.md says.
		adopt: ( tag, ...args ) => {
			const checkout = join( dir, `base-${ tag }` );
			if ( ! existsSync( checkout ) )
				git(
					dir,
					'-c',
					'advice.detachedHead=false',
					'clone',
					'-q',
					'--branch',
					tag,
					BASE_URL,
					checkout
				);
			return node( join( checkout, 'scripts/base-adopt.mjs' ), ...args );
		},
		pulls: () =>
			existsSync( pulls )
				? readFileSync( pulls, 'utf8' )
						.trim()
						.split( '\n' )
						.map( ( line ) => JSON.parse( line ) )
				: [],
		// Everything an upgrade could change.
		state: () => ( {
			head: git( root, 'rev-parse', 'HEAD' ),
			branch: git( root, 'branch', '--show-current' ),
			status: git( root, 'status', '--porcelain' ),
			refs: git( root, 'for-each-ref', 'refs/heads' ),
			worktrees: git( root, 'worktree', 'list' ),
			remote: git( remote, 'for-each-ref' ),
		} ),
	};
}

const upgraded = ( result ) =>
	assert.equal( result.status, 0, result.stderr + result.stdout );

describe( 'upgrade', () => {
	test( 'twice keeps everything that belongs to the plugin', ( t ) => {
		const plugin = createPlugin( t );
		const { root } = plugin;
		const merge = ( version ) => {
			git(
				root,
				'merge',
				'-q',
				'--ff-only',
				`base/upgrade-${ version }`
			);
			git( root, 'push', '-q', 'origin', 'main' );
		};
		appendFileSync( join( root, '.editorconfig' ), '# local change\n' );
		appendFileSync( join( root, 'README.md' ), '\nMy own text.\n' );
		writeFileSync(
			join( root, 'docs/own.md' ),
			'[CI](operations/ci.md)\n'
		);
		editJson( root, 'package.json', ( manifest ) => {
			manifest.version = '3.2.1';
			manifest.scripts.start = 'my-start';
			manifest.scripts.own = 'my-script';
		} );
		commit( root, 'Plugin work' );
		const seeded = [
			'plugin.config.json',
			'README.md',
			'AGENTS.md',
			'CHANGELOG.md',
			'readme.txt',
			'composer.json',
			'my-plugin.php',
			'src/block.json',
			'.gitattributes',
		];
		const own = Object.fromEntries(
			seeded.map( ( path ) => [ path, read( root, path ) ] )
		);
		const main = git( root, 'rev-parse', 'HEAD' );

		upgraded( plugin.run( 'base-upgrade.mjs', '--to', 'v1.1.0' ) );

		// The checkout stays as it is; the change waits on its branch.
		assert.equal( git( root, 'rev-parse', 'HEAD' ), main );
		assert.equal( git( root, 'branch', '--show-current' ), 'main' );
		assert.equal( git( root, 'status', '--porcelain' ), '' );
		assert.equal( git( root, 'worktree', 'list' ).split( '\n' ).length, 1 );
		assert.equal(
			git( plugin.remote, 'rev-parse', 'base/upgrade-v1.1.0' ),
			git( root, 'rev-parse', 'base/upgrade-v1.1.0' )
		);
		merge( 'v1.1.0' );

		assert.ok( read( root, '.wp-env.json' ).endsWith( '\n\n' ) );
		assert.equal(
			read( root, 'scripts/new-tool.mjs' ),
			"export const slug = 'my-plugin';\n"
		);
		assert.ok( ! existsSync( join( root, 'tests/vitest/style-mock.js' ) ) );
		const manifest = readJson( root, 'package.json' );
		assert.equal( manifest.name, 'my-plugin' );
		assert.equal( manifest.version, '3.2.1' );
		assert.equal( manifest.scripts.build, 'wp-scripts build --base' );
		assert.equal( manifest.scripts.start, 'my-start' );
		assert.equal( manifest.scripts.own, 'my-script' );
		assert.ok( ! ( 'github-slugger' in manifest.devDependencies ) );
		const lockfile = readJson( root, 'package-lock.json' );
		assert.deepEqual(
			lockfile.packages[ '' ].devDependencies,
			manifest.devDependencies
		);
		const validate = new Ajv().compile(
			readJson( root, 'template-meta/base-lock.schema.json' )
		);
		const lock = readJson( root, 'template-meta/base-lock.json' );
		assert.ok( validate( lock ), JSON.stringify( validate.errors ) );
		assert.equal( lock.baseVersion, 'v1.1.0' );

		const [ first ] = plugin.pulls();
		assert.deepEqual( first.args.slice( 0, 2 ), [ 'pr', 'create' ] );
		assert.ok( first.args.includes( 'base/upgrade-v1.1.0' ) );
		const section = ( body, heading ) =>
			body
				.split( /^## /m )
				.find( ( part ) => part.startsWith( heading ) ) ?? '';
		assert.match( section( first.body, 'Conflicts' ), /\.editorconfig/ );
		assert.match( section( first.body, 'Conflicts' ), /scripts\.start/ );
		assert.match( section( first.body, 'Updated' ), /\.wp-env\.json/ );
		assert.match( section( first.body, 'Added' ), /new-tool\.mjs/ );
		assert.match( section( first.body, 'Removed' ), /style-mock\.js/ );
		assert.match( section( first.body, 'No longer' ), /\.gitattributes/ );
		assert.match( section( first.body, 'Changelog' ), /First upgrade/ );
		const templates = section( first.body, 'Seeded files whose template' );
		assert.match(
			templates,
			/wp-plugin-base\/compare\/v1\.0\.0\.\.\.v1\.1\.0/
		);
		assert.deepEqual( templates.match( /^- .*$/gm ).sort(), [
			'- `AGENTS.md`',
			'- `my-plugin.php`',
			'- `readme.txt`',
		] );
		assert.match(
			section( first.body, 'Your documents that link' ),
			/^- `docs\/operations\/ci\.md`: .*`docs\/own\.md`/m
		);

		upgraded( plugin.run( 'base-upgrade.mjs', '--to', 'v1.2.0' ) );
		merge( 'v1.2.0' );

		const { body } = plugin.pulls()[ 1 ];
		assert.match( section( body, 'Conflicts' ), /\.editorconfig/ );
		assert.equal( section( body, 'Seeded files whose template' ), '' );
		assert.equal( section( body, 'Your documents that link' ), '' );
		assert.match( read( root, '.editorconfig' ), /# local change\n$/ );
		assert.doesNotMatch( read( root, '.editorconfig' ), /# base/ );
		for ( const path of seeded )
			assert.equal( read( root, path ), own[ path ], path );
		const tokens = spawnSync(
			'git',
			[ 'grep', '-lE', '(^|[^$])\\{\\{[A-Z_]+\\}\\}' ],
			{ cwd: root, encoding: 'utf8' }
		);
		assert.deepEqual( tokens.stdout.trim().split( '\n' ), [
			'docs/using-the-base/build.md',
			'scripts/init-template.mjs',
		] );
	} );

	test( 'skips more than one release', ( t ) => {
		const plugin = createPlugin( t );
		upgraded( plugin.run( 'base-upgrade.mjs', '--to', 'v1.2.0' ) );
		assert.match(
			git( plugin.root, 'show', 'base/upgrade-v1.2.0:.editorconfig' ),
			/# base v1\.1\.0\n# base v1\.2\.0$/
		);
		assert.match( plugin.pulls()[ 0 ].body, /First upgrade/ );
	} );

	test( 'only reports with --dry-run, even in a dirty tree', ( t ) => {
		const plugin = createPlugin( t );
		appendFileSync( join( plugin.root, '.editorconfig' ), '# local\n' );
		const before = plugin.state();
		const result = plugin.run(
			'base-upgrade.mjs',
			'--to',
			'v1.1.0',
			'--dry-run'
		);
		upgraded( result );
		assert.match( result.stdout, /Conflicts[^#]*\.editorconfig/ );
		assert.match( result.stdout, /Added[^#]*new-tool\.mjs/ );
		assert.deepEqual( plugin.state(), before );
		assert.deepEqual( plugin.pulls(), [] );
	} );

	test( 'says so when the current release cannot be fetched', ( t ) => {
		const plugin = createPlugin( t );
		editJson( plugin.root, 'template-meta/base-lock.json', ( lock ) => {
			lock.baseVersion = 'v0.9.0';
		} );
		commit( plugin.root, 'Base release without a tag' );
		upgraded( plugin.run( 'base-upgrade.mjs', '--to', 'v1.1.0' ) );
		assert.match(
			plugin.pulls()[ 0 ].body,
			/## Seeded files whose template changed\n\nCould not compare: git fetch: .*v0\.9\.0/
		);
	} );

	test( 'keeps the committed branch when the pull request fails', ( t ) => {
		const plugin = createPlugin( t );
		writeFileSync( join( plugin.bin, 'offline' ), '' );
		const result = plugin.run( 'base-upgrade.mjs', '--to', 'v1.1.0' );
		assert.equal( result.status, 1 );
		assert.match( result.stderr, /not logged in/ );
		assert.match(
			result.stderr,
			/gh pr create --head base\/upgrade-v1\.1\.0/
		);
		assert.equal(
			git( plugin.remote, 'rev-parse', 'base/upgrade-v1.1.0' ),
			git( plugin.root, 'rev-parse', 'base/upgrade-v1.1.0' )
		);
		assert.equal( git( plugin.root, 'branch', '--show-current' ), 'main' );
	} );

	for ( const [ reason, args, message, prepare ] of [
		[ 'no target version', [], /Usage/ ],
		[ 'an invalid version', [ '--to', '1.1.0' ], /Usage/ ],
		[ 'an unknown option', [ '--too', 'v1.1.0' ], /--too/ ],
		[ 'an unknown tag', [ '--to', 'v9.9.9' ], /git clone: .*v9\.9\.9/ ],
		[ 'an older version', [ '--to', 'v0.9.0' ], /not newer/ ],
		[ 'the current version', [ '--to', 'v1.0.0' ], /not newer/ ],
		[
			'a dirty working tree',
			[ '--to', 'v1.1.0' ],
			/uncommitted/,
			( { root } ) => writeFileSync( join( root, 'new.txt' ), '' ),
		],
		[
			'an existing local branch',
			[ '--to', 'v1.1.0' ],
			/base\/upgrade-v1\.1\.0 already exists/,
			( { root } ) => git( root, 'branch', 'base/upgrade-v1.1.0' ),
		],
		[
			'an existing remote branch',
			[ '--to', 'v1.1.0' ],
			/base\/upgrade-v1\.1\.0 already exists/,
			( { root } ) =>
				git( root, 'push', '-q', 'origin', 'main:base/upgrade-v1.1.0' ),
		],
		[
			'an unreachable remote',
			[ '--to', 'v1.1.0' ],
			/does\/not\/exist/,
			( { root } ) =>
				git( root, 'remote', 'set-url', 'origin', '/does/not/exist' ),
		],
		[
			'a failing checkout of the new branch',
			[ '--to', 'v1.1.0' ],
			/git worktree/,
			( { root } ) => {
				const hook = join( root, '.git/hooks/post-checkout' );
				mkdirSync( dirname( hook ), { recursive: true } );
				writeFileSync( hook, '#!/bin/sh\nexit 1\n' );
				chmodSync( hook, 0o755 );
			},
		],
		[
			'a failing lockfile update',
			[ '--to', 'v1.1.0' ],
			/npm is broken/,
			( { bin } ) => {
				writeFileSync(
					join( bin, 'npm' ),
					'#!/bin/sh\necho "npm is broken" >&2\nexit 1\n'
				);
				chmodSync( join( bin, 'npm' ), 0o755 );
			},
		],
	] )
		test( `stops without a change: ${ reason }`, ( t ) => {
			const plugin = createPlugin( t );
			prepare?.( plugin );
			const before = plugin.state();
			const result = plugin.run( 'base-upgrade.mjs', ...args );
			assert.equal( result.status, 1 );
			assert.match( result.stderr, message );
			assert.doesNotMatch( result.stderr, /^\s+at /m );
			assert.deepEqual( plugin.state(), before );
			assert.deepEqual( plugin.pulls(), [] );
		} );
} );

describe( 'audit', () => {
	const audit = ( plugin ) => {
		const result = plugin.run( 'base-audit.mjs', '--json' );
		assert.equal( result.status, 0, result.stderr );
		return JSON.parse( result.stdout );
	};

	test( 'shows what the newest release would change', ( t ) => {
		const plugin = createPlugin( t );
		appendFileSync( join( plugin.root, '.editorconfig' ), '# local\n' );
		// A seeded file that the plugin deleted has no counterpart to review.
		rmSync( join( plugin.root, 'readme.txt' ) );
		writeFileSync(
			join( plugin.root, 'docs/own.md' ),
			'[CI](operations/ci.md)\n'
		);
		writeFileSync(
			join( plugin.root, 'docs/audits/2026-12-27-own.md' ),
			'[CI](../operations/ci.md)\n'
		);
		// GitHub lists releases by date, not by version.
		plugin.publish( 'v1.0.0', 'v1.2.0', 'v1.1.0' );
		const before = plugin.state();
		const report = audit( plugin );
		assert.equal( report.releaseCheck, 'upgrade-available' );
		assert.equal( report.latestBase, 'v1.2.0' );
		assert.equal( report.upgradeAvailable, 'v1.2.0' );
		assert.equal( report.files[ '.editorconfig' ].status, 'conflict' );
		assert.equal( report.files[ '.wp-env.json' ].status, 'update' );
		assert.equal( report.files[ 'scripts/new-tool.mjs' ].status, 'add' );
		assert.ok(
			report.packageJson.some(
				( { section, key, status } ) =>
					section === 'scripts' &&
					key === 'build' &&
					status === 'update'
			)
		);
		assert.deepEqual( report.seededFiles, {
			entries: [
				{ path: 'my-plugin.php', change: 'changed' },
				{ path: 'AGENTS.md', change: 'changed' },
			],
		} );
		const [ document, ...others ] = report.linkingDocuments.entries;
		assert.deepEqual( others, [] );
		assert.equal( document.path, 'docs/operations/ci.md' );
		assert.equal( document.status, 'update' );
		assert.ok( document.linkedFrom.includes( 'docs/own.md' ) );
		assert.ok(
			! document.linkedFrom.some(
				( path ) =>
					path.startsWith( 'docs/audits/' ) || path in report.files
			),
			document.linkedFrom.join( ', ' )
		);
		assert.deepEqual( plugin.state(), before );
		const { stdout } = plugin.run( 'base-audit.mjs' );
		assert.match( stdout, /## Seeded files whose template changed/ );
		assert.match( stdout, /## Your documents that link to changed/ );
		assert.match( stdout, /base-upgrade\.mjs --to v1\.2\.0/ );
		assert.match( stdout, /Conflicts[^#]*\.editorconfig/ );
	} );

	test( 'reports local changes when the plugin is up to date', ( t ) => {
		const plugin = createPlugin( t );
		appendFileSync( join( plugin.root, '.editorconfig' ), '# local\n' );
		rmSync( join( plugin.root, '.wp-env.json' ) );
		plugin.publish( 'v1.0.0' );
		const report = audit( plugin );
		assert.equal( report.releaseCheck, 'up-to-date' );
		assert.equal( report.upgradeAvailable, null );
		assert.equal( report.seededFiles, null );
		assert.equal( report.linkingDocuments, null );
		assert.equal(
			report.files[ '.editorconfig' ].status,
			'locally-modified'
		);
		assert.equal( report.files[ '.wp-env.json' ].status, 'missing' );
		assert.equal( report.files[ 'eslint.config.cjs' ].status, 'unchanged' );
		assert.match( plugin.run( 'base-audit.mjs' ).stdout, /Up to date/ );
	} );

	test( 'does not call a plugin up to date if the check failed', ( t ) => {
		const plugin = createPlugin( t );
		const report = audit( plugin );
		assert.equal( report.releaseCheck, 'failed' );
		assert.match( report.releaseCheckError, /could not resolve host/ );
		assert.equal( report.files[ '.editorconfig' ].status, 'unchanged' );
		const { stdout } = plugin.run( 'base-audit.mjs' );
		assert.match( stdout, /Could not check/ );
		assert.doesNotMatch( stdout, /Up to date/ );
	} );

	test( 'names an available release that cannot be compared', ( t ) => {
		const plugin = createPlugin( t );
		plugin.publish( 'v1.5.0' );
		const report = audit( plugin );
		assert.equal( report.releaseCheck, 'upgrade-available' );
		assert.equal( report.upgradeAvailable, 'v1.5.0' );
		assert.match( report.compareError, /v1\.5\.0/ );
		assert.equal( report.files[ '.editorconfig' ].status, 'unchanged' );
	} );
} );

/**
 * Turns a plugin of v1.0.0 into one that was not created from the base: no
 * lock and no upgrade machinery, local versions of managed files, a managed
 * file under another name, and files and `package.json` keys of its own.
 *
 * @param {Object} t Test context.
 * @return {Object} Result of createPlugin().
 */
function legacyPlugin( t ) {
	const plugin = createPlugin( t );
	const { root } = plugin;
	rmSync( join( root, 'template-meta' ), { recursive: true } );
	for ( const path of [
		'scripts/base-audit.mjs',
		'scripts/base-upgrade.mjs',
		'scripts/lib/upgrade-plan.mjs',
		'docs/index.md',
	] )
		rmSync( join( root, path ) );
	appendFileSync( join( root, '.editorconfig' ), '# legacy\n' );
	appendFileSync( join( root, '.github/workflows/ci.yml' ), '# legacy\n' );
	git( root, 'mv', 'scripts/build-zip.sh', 'scripts/zip.sh' );
	mkdirSync( join( root, 'includes' ) );
	writeFileSync( join( root, 'includes/class-legacy.php' ), '<?php\n' );
	editJson( root, 'package.json', ( manifest ) => {
		manifest.scripts[ 'plugin:zip' ] = 'sh scripts/zip.sh';
		manifest.scripts.own = 'my-script';
		delete manifest.scripts[ 'test:ci' ];
		delete manifest.devDependencies[ 'github-slugger' ];
	} );
	commit( root, 'Legacy plugin' );
	git( root, 'push', '-q', 'origin', 'main' );
	return plugin;
}

const section = ( body, heading ) =>
	body.split( /^## /m ).find( ( part ) => part.startsWith( heading ) ) ?? '';

const sha256 = ( text ) =>
	createHash( 'sha256' ).update( text ).digest( 'hex' );

describe( 'adopt', () => {
	test( 'takes an existing plugin onto the base, which then upgrades it', ( t ) => {
		const plugin = legacyPlugin( t );
		const { root } = plugin;
		const merge = ( branch ) => {
			git( root, 'merge', '-q', '--ff-only', branch );
			git( root, 'push', '-q', 'origin', 'main' );
		};
		const own = [
			'plugin.config.json',
			'README.md',
			'AGENTS.md',
			'CHANGELOG.md',
			'readme.txt',
			'my-plugin.php',
			'src/block.json',
			'scripts/zip.sh',
			'includes/class-legacy.php',
		];
		const before = Object.fromEntries(
			own.map( ( path ) => [ path, read( root, path ) ] )
		);
		const main = git( root, 'rev-parse', 'HEAD' );

		upgraded( plugin.adopt( 'v1.0.0' ) );

		assert.equal( git( root, 'rev-parse', 'HEAD' ), main );
		assert.equal( git( root, 'branch', '--show-current' ), 'main' );
		assert.equal( git( root, 'status', '--porcelain' ), '' );
		assert.equal( git( root, 'worktree', 'list' ).split( '\n' ).length, 1 );
		assert.equal(
			git( plugin.remote, 'rev-parse', 'base/adopt-v1.0.0' ),
			git( root, 'rev-parse', 'base/adopt-v1.0.0' )
		);
		assert.equal(
			git( root, 'rev-list', '--count', 'main..base/adopt-v1.0.0' ),
			'1'
		);
		const [ adoption ] = plugin.pulls();
		assert.ok( adoption.args.includes( 'base/adopt-v1.0.0' ) );
		assert.ok(
			adoption.args.includes( 'chore(base): adopt wp-plugin-base v1.0.0' )
		);
		const conflicts = section( adoption.body, 'Conflicts' );
		assert.match( conflicts, /`\.editorconfig`/ );
		assert.match( conflicts, /`\.github\/workflows\/ci\.yml`/ );
		assert.match( conflicts, /scripts\.plugin:zip/ );
		const added = section( adoption.body, 'Added' );
		assert.match( added, /scripts\/base-upgrade\.mjs/ );
		assert.match( added, /scripts\/build-zip\.sh/ );
		assert.match( added, /template-meta\/file-classes\.json/ );
		assert.match( added, /scripts\.test:ci/ );
		assert.match( added, /devDependencies\.github-slugger/ );
		assert.doesNotMatch( added, /\.wp-env\.json/ );
		const unknown = section( adoption.body, 'Not known to the base' );
		assert.match( unknown, /scripts\/zip\.sh/ );
		assert.match( unknown, /includes\/class-legacy\.php/ );
		assert.doesNotMatch( unknown, /src\/|plugin\.config\.json/ );
		const seeded = section( adoption.body, 'Seeded files' );
		assert.match( seeded, /docs\/index\.md/ );
		assert.doesNotMatch( seeded, /README\.md|src\// );
		assert.doesNotMatch( adoption.body, /Changelog of the base/ );

		merge( 'base/adopt-v1.0.0' );
		const validate = new Ajv().compile(
			readJson( root, 'template-meta/base-lock.schema.json' )
		);
		const lock = readJson( root, 'template-meta/base-lock.json' );
		assert.ok( validate( lock ), JSON.stringify( validate.errors ) );
		assert.equal( lock.baseVersion, 'v1.0.0' );
		// The lock records the base's file, not the kept one (ADR 0003).
		const baseEditorconfig = read(
			join( dirname( root ), 'base-v1.0.0' ),
			'.editorconfig'
		);
		assert.equal(
			lock.managedFiles[ '.editorconfig' ],
			sha256( baseEditorconfig )
		);
		const manifest = readJson( root, 'package.json' );
		assert.equal( manifest.scripts[ 'plugin:zip' ], 'sh scripts/zip.sh' );
		assert.equal( manifest.scripts.own, 'my-script' );
		assert.equal(
			manifest.scripts[ 'test:ci' ],
			'node --test scripts/*.test.mjs'
		);
		assert.ok( 'github-slugger' in manifest.devDependencies );
		assert.deepEqual(
			readJson( root, 'package-lock.json' ).packages[ '' ]
				.devDependencies,
			manifest.devDependencies
		);

		// Take the base's .editorconfig, keep the own workflow.
		writeFileSync( join( root, '.editorconfig' ), baseEditorconfig );
		commit( root, 'Take the base .editorconfig' );
		git( root, 'push', '-q', 'origin', 'main' );
		plugin.publish( 'v1.0.0' );
		const audit = plugin.run( 'base-audit.mjs', '--json' );
		assert.equal( audit.status, 0, audit.stderr );
		const report = JSON.parse( audit.stdout );
		assert.equal( report.releaseCheck, 'up-to-date' );
		assert.equal( report.files[ '.editorconfig' ].status, 'unchanged' );
		assert.equal(
			report.files[ '.github/workflows/ci.yml' ].status,
			'locally-modified'
		);

		upgraded( plugin.run( 'base-upgrade.mjs', '--to', 'v1.1.0' ) );
		merge( 'base/upgrade-v1.1.0' );

		const { body } = plugin.pulls()[ 1 ];
		assert.match( section( body, 'Updated' ), /`\.editorconfig`/ );
		assert.match(
			section( body, 'Changed in the plugin' ),
			/\.github\/workflows\/ci\.yml/
		);
		assert.match( read( root, '.editorconfig' ), /# base v1\.1\.0\n$/ );
		assert.match( read( root, '.github/workflows/ci.yml' ), /# legacy\n$/ );
		assert.equal(
			readJson( root, 'package.json' ).scripts[ 'plugin:zip' ],
			'sh scripts/zip.sh'
		);
		for ( const path of own )
			assert.equal( read( root, path ), before[ path ], path );
	} );

	test( 'only reports with --dry-run, even in a dirty tree', ( t ) => {
		const plugin = legacyPlugin( t );
		appendFileSync( join( plugin.root, 'readme.txt' ), 'Local.\n' );
		const before = plugin.state();
		const result = plugin.adopt( 'v1.0.0', '--dry-run' );
		upgraded( result );
		assert.match( result.stdout, /Conflicts[^#]*\.editorconfig/ );
		assert.match( result.stdout, /Added[^#]*base-upgrade\.mjs/ );
		assert.match( result.stdout, /Not known to the base[^#]*zip\.sh/ );
		assert.match( result.stdout, /Dry run/ );
		assert.deepEqual( plugin.state(), before );
		assert.deepEqual( plugin.pulls(), [] );
		assert.ok( ! existsSync( join( plugin.root, 'template-meta' ) ) );
	} );

	for ( const [ reason, args, message, prepare, make = legacyPlugin ] of [
		[
			'a plugin that already has a lock',
			[ '--dry-run' ],
			/already.*base-lock\.json/s,
			undefined,
			createPlugin,
		],
		[
			'a plugin without plugin.config.json',
			[ '--dry-run' ],
			/plugin\.config\.json/,
			( plugin ) => {
				rmSync( join( plugin.root, 'plugin.config.json' ) );
				commit( plugin.root, 'No configuration' );
			},
		],
		[
			'a plugin without package.json',
			[ '--dry-run' ],
			/package\.json/,
			( plugin ) => {
				rmSync( join( plugin.root, 'package.json' ) );
				commit( plugin.root, 'No manifest' );
			},
		],
		[
			'a value the release rejects',
			[ '--dry-run' ],
			/--slug "My Plugin"/,
			( plugin ) => {
				editJson( plugin.root, 'plugin.config.json', ( config ) => {
					config.slug = 'My Plugin';
				} );
				commit( plugin.root, 'Invalid slug' );
			},
		],
		[ 'an unknown option', [ '--to', 'v1.0.0' ], /--to/ ],
		[
			'a dirty working tree',
			[],
			/uncommitted/,
			( { root } ) => writeFileSync( join( root, 'new.txt' ), '' ),
		],
		[
			'an existing branch',
			[],
			/base\/adopt-v1\.0\.0 already exists/,
			( { root } ) => git( root, 'branch', 'base/adopt-v1.0.0' ),
		],
	] )
		test( `stops without a change: ${ reason }`, ( t ) => {
			const plugin = make( t );
			prepare?.( plugin );
			const before = plugin.state();
			const result = plugin.adopt( 'v1.0.0', ...args );
			assert.equal( result.status, 1, result.stdout );
			assert.match( result.stderr, message );
			assert.doesNotMatch( result.stderr, /^\s+at /m );
			assert.deepEqual( plugin.state(), before );
			assert.deepEqual( plugin.pulls(), [] );
		} );
} );

import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
	mkdtempSync,
	mkdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import Ajv from 'ajv/dist/2020.js';
import { classifyChanges, classifyEvent } from './classify-changes.mjs';
import { gateErrors } from './ci-gate.mjs';
import { checkVersions, checkPackage } from './check-delivery.mjs';
import { inspectMarkdown } from './markdown-contract.mjs';
import { loadConfig } from './lib/config.mjs';

const cfg = loadConfig();

for ( const paths of [
	[ 'AGENTS.md' ],
	[ 'README.md' ],
	[ 'SECURITY.md' ],
	[ 'docs/operations/ci.md' ],
	[
		'docs/architecture/decisions/0007-test.md',
		'.github/pull_request_template.md',
	],
	[ '.github/ISSUE_TEMPLATE/bug-report.yml' ],
] )
	test( `Editorial paths: ${ paths }`, () =>
		assert.equal( classifyChanges( paths ), 'docs-only' ) );

for ( const path of [ 'readme.txt', 'LICENSE', 'THIRD_PARTY_NOTICES.md' ] ) {
	test( `Metadata with documentation: ${ path }`, () =>
		assert.equal(
			classifyChanges( [ 'docs/index.md', path ] ),
			'metadata'
		) );
}

for ( const path of [
	'src/index.js',
	'src/block.json',
	cfg.mainFile,
	'includes/test.php',
	'tests/unit/test.php',
	'package.json',
	'package-lock.json',
	'composer.json',
	'composer.lock',
	'.wp-env.json',
	'.github/workflows/ci.yml',
	'.github/dependabot.yml',
	'scripts/check-docs.mjs',
	'docs/mcp/config.toml',
	'docs/executable.js',
	'languages/code.php',
	'languages/test.po',
	'languages/test.pot',
	'languages/test.mo',
	'languages/test.json',
	'.markdownlint.json',
	'unknown',
	'../docs/test.md',
	'docs/../code.md',
	'/README.md',
] ) {
	test( `Full CI for ${ path }`, () =>
		assert.equal(
			classifyChanges( [ 'README.md', 'readme.txt', path ] ),
			'full'
		) );
}

test( 'Empty changes and explicit override select full CI', () => {
	assert.equal( classifyChanges( [] ), 'full' );
	assert.equal( classifyChanges( [ 'README.md' ], true ), 'full' );
} );

test( 'Event policy compares PR revisions; pushes and dispatches always run full', () => {
	const event = {
		pull_request: {
			labels: [],
			base: { sha: 'a'.repeat( 40 ) },
			head: { sha: 'b'.repeat( 40 ) },
		},
	};
	assert.equal(
		classifyEvent( 'pull_request', event, ( base, head ) => {
			assert.equal( base, event.pull_request.base.sha );
			assert.equal( head, event.pull_request.head.sha );
			return [ 'README.md' ];
		} ),
		'docs-only'
	);
	event.pull_request.labels.push( { name: 'ci:full' } );
	assert.equal(
		classifyEvent( 'pull_request', event, () => {
			throw new Error( 'must not diff' );
		} ),
		'full'
	);
	for ( const type of [ 'push', 'workflow_dispatch' ] )
		assert.equal(
			classifyEvent( type, {}, () => [] ),
			'full'
		);
} );

test( 'Git diff accounts for deleted and renamed executable files', ( t ) => {
	const root = mkdtempSync( join( tmpdir(), 'wppb-ci-git-' ) );
	t.after( () => rmSync( root, { recursive: true, force: true } ) );
	const git = ( ...args ) =>
		execFileSync( 'git', args, { cwd: root, encoding: 'utf8' } ).trim();
	git( 'init', '-q' );
	git( 'config', 'user.name', 'CI fixture' );
	git( 'config', 'user.email', 'ci@example.invalid' );
	writeFileSync( join( root, 'code.js' ), 'code\n' );
	git( 'add', '.' );
	git( 'commit', '-qm', 'base' );
	const base = git( 'rev-parse', 'HEAD' );
	git( 'mv', 'code.js', 'README.md' );
	git( 'commit', '-qm', 'rename' );
	const paths = git(
		'diff',
		'--name-only',
		'--no-renames',
		`${ base }...HEAD`
	).split( '\n' );
	assert.deepEqual( paths.sort(), [ 'README.md', 'code.js' ] );
	assert.equal( classifyChanges( paths ), 'full' );
} );

test( 'Classification CLI defaults safely to full on missing comparison data', ( t ) => {
	const root = mkdtempSync( join( tmpdir(), 'wppb-ci-event-' ) );
	t.after( () => rmSync( root, { recursive: true, force: true } ) );
	const eventPath = join( root, 'event.json' );
	const output = join( root, 'output' );
	writeFileSync( eventPath, '{}' );
	execFileSync( process.execPath, [ 'scripts/classify-changes.mjs' ], {
		env: {
			...process.env,
			GITHUB_EVENT_NAME: 'pull_request',
			GITHUB_EVENT_PATH: eventPath,
			GITHUB_OUTPUT: output,
		},
	} );
	assert.equal( readFileSync( output, 'utf8' ), 'classification=full\n' );
} );

test( 'Classification rejects stale base SHAs after retargeting and accepts matching docs diffs', ( t ) => {
	const root = mkdtempSync( join( tmpdir(), 'wppb-ci-retarget-' ) );
	t.after( () => rmSync( root, { recursive: true, force: true } ) );
	const git = ( ...args ) =>
		execFileSync( 'git', args, { cwd: root, encoding: 'utf8' } ).trim();
	git( 'init', '-q' );
	git( 'config', 'user.name', 'CI fixture' );
	git( 'config', 'user.email', 'ci@example.invalid' );
	writeFileSync( join( root, 'code.js' ), 'initial\n' );
	git( 'add', '.' );
	git( 'commit', '-qm', 'main' );
	const main = git( 'rev-parse', 'HEAD' );
	writeFileSync( join( root, 'code.js' ), 'changed\n' );
	git( 'add', '.' );
	git( 'commit', '-qm', 'feature' );
	const previousTarget = git( 'rev-parse', 'HEAD' );
	writeFileSync( join( root, 'README.md' ), '# Docs\n' );
	git( 'add', '.' );
	git( 'commit', '-qm', 'docs' );
	const head = git( 'rev-parse', 'HEAD' );
	git( 'update-ref', 'refs/remotes/origin/main', main );
	const eventPath = join( root, 'event.json' );
	const output = join( root, 'output' );
	writeFileSync(
		eventPath,
		JSON.stringify( {
			pull_request: {
				labels: [],
				base: { ref: 'main', sha: previousTarget },
				head: { sha: head },
			},
		} )
	);
	const run = () =>
		execFileSync(
			process.execPath,
			[ resolve( 'scripts/classify-changes.mjs' ) ],
			{
				cwd: root,
				env: {
					...process.env,
					GITHUB_EVENT_NAME: 'pull_request',
					GITHUB_EVENT_PATH: eventPath,
					GITHUB_OUTPUT: output,
				},
				stdio: [ 'pipe', 'pipe', 'pipe' ],
			}
		);
	run();
	assert.equal( readFileSync( output, 'utf8' ), 'classification=full\n' );
	git( 'update-ref', 'refs/remotes/origin/main', previousTarget );
	run();
	assert.equal(
		readFileSync( output, 'utf8' ),
		'classification=full\nclassification=docs-only\n'
	);
} );

const jobs = [
	'changes',
	'docs',
	'metadata',
	'build-and-version',
	'php',
	'javascript',
	'wordpress',
	'wordpress-minimum',
	'ci-artifact',
];
for ( const [ classification, selected ] of Object.entries( {
	'docs-only': [ 'changes', 'docs' ],
	metadata: [ 'changes', 'docs', 'metadata' ],
	full: jobs.filter( ( job ) => job !== 'metadata' ),
} ) ) {
	test( `Gate accepts intentional skips and rejects missing, failed or cancelled required jobs: ${ classification }`, () => {
		const needs = Object.fromEntries(
			jobs.map( ( job ) => [
				job,
				{ result: selected.includes( job ) ? 'success' : 'skipped' },
			] )
		);
		needs.changes.outputs = { classification };
		assert.deepEqual( gateErrors( needs ), [] );
		for ( const job of selected ) {
			for ( const result of [
				'failure',
				'cancelled',
				'skipped',
				undefined,
			] ) {
				const invalid = structuredClone( needs );
				invalid[ job ].result = result;
				assert.ok(
					gateErrors( invalid ).length,
					`${ job }: ${ result }`
				);
			}
		}
	} );
}
test( 'Gate rejects unknown classification', () =>
	assert.ok(
		gateErrors( { changes: { outputs: { classification: 'unknown' } } } )
			.length
	) );

test( 'Markdown links include reference links and images, excluding fenced examples', () => {
	const doc = inspectMarkdown(
		'# A *heading*\n\n# A *heading*\n\n[reference][r]\n\n[r]: target.md#anchor\n\n![image](img.png)\n\n```md\n# Fake\n[broken](missing.md)\n```\n'
	);
	assert.deepEqual( [ ...doc.anchors ], [ 'a-heading', 'a-heading-1' ] );
	assert.deepEqual( doc.links, [ 'target.md#anchor', 'img.png' ] );
} );

test( 'Versions reject invalid tags and inconsistent project metadata', ( t ) => {
	const root = mkdtempSync( join( tmpdir(), 'wppb-ci-version-' ) );
	t.after( () => rmSync( root, { recursive: true, force: true } ) );
	for ( const name of [
		'package.json',
		'composer.json',
		'src/block.json',
		cfg.mainFile,
		'plugin.config.json',
		'readme.txt',
	] ) {
		mkdirSync( dirname( join( root, name ) ), { recursive: true } );
		writeFileSync( join( root, name ), readFileSync( name ) );
	}
	// The plugin's own version, which changes with every release.
	const { version } = JSON.parse( readFileSync( 'package.json', 'utf8' ) );
	const [ major, minor, patch ] = version.split( /[.-]/ ).map( Number );
	const other = `${ major }.${ minor }.${ patch + 1 }`;
	assert.doesNotThrow( () => checkVersions( root, `v${ version }` ) );
	for ( const tag of [ `v${ other }`, `v${ major }.${ minor }`, '' ] )
		assert.throws( () => checkVersions( root, tag ), tag );
	const readme = readFileSync( 'readme.txt', 'utf8' );
	assert.ok( readme.includes( `Stable tag: ${ version }\n` ) );
	writeFileSync(
		join( root, 'readme.txt' ),
		readme.replace( `Stable tag: ${ version }`, `Stable tag: ${ other }` )
	);
	assert.throws( () => checkVersions( root ), /Version mismatch/ );
} );

test( 'The unit-test toolchain is declared, exactly pinned and installable', () => {
	const { devDependencies } = JSON.parse(
		readFileSync( 'package.json', 'utf8' )
	);
	for ( const name of [
		'@vitest/browser-playwright',
		'@vitest/eslint-plugin',
		'jsdom',
		'vite',
		'vitest',
	] )
		assert.match( devDependencies[ name ] ?? '', /^\d+\.\d+\.\d+$/, name );
	// Vitest lists jsdom only as an optional peer, which npm 11 does not install.
	const { packages } = JSON.parse(
		readFileSync( 'package-lock.json', 'utf8' )
	);
	const jsdom = packages[ 'node_modules/jsdom' ];
	assert.equal( jsdom?.version, devDependencies.jsdom );
	assert.ok( ! jsdom.optional && ! jsdom.peer );
} );

for ( const [ path, schema ] of [
	[ 'plugin.config.json', 'plugin.config.schema.json' ],
	[ 'template-meta/base-lock.json', 'base-lock.schema.json' ],
] )
	test( `${ path } matches its schema`, () => {
		const readJson = ( file ) => JSON.parse( readFileSync( file, 'utf8' ) );
		const validate = new Ajv().compile(
			readJson( `template-meta/${ schema }` )
		);
		assert.ok(
			validate( readJson( path ) ),
			JSON.stringify( validate.errors )
		);
	} );

test( 'The translation template reports bugs to the configured repository', () => {
	const pot = readFileSync( `languages/${ cfg.textDomain }.pot`, 'utf8' );
	assert.equal(
		pot.match( /^"Report-Msgid-Bugs-To: (.*)\\n"$/m )?.[ 1 ],
		`https://github.com/${ cfg.repo }/issues`
	);
} );

test( 'Workflows upload and publish the ZIP that plugin:zip builds', () => {
	// print-github-env.mjs appends to GITHUB_ENV if it is set.
	const { GITHUB_ENV, ...env } = process.env;
	const { PACKAGE_ZIP } = Object.fromEntries(
		execFileSync(
			process.execPath,
			[ 'scripts/lib/print-github-env.mjs' ],
			{ encoding: 'utf8', env }
		)
			.trim()
			.split( '\n' )
			.map( ( line ) => [
				line.slice( 0, line.indexOf( '=' ) ),
				line.slice( line.indexOf( '=' ) + 1 ),
			] )
	);
	const { scripts } = JSON.parse( readFileSync( 'package.json', 'utf8' ) );
	assert.equal( PACKAGE_ZIP, `dist/${ cfg.slug }.zip` );
	assert.equal(
		scripts[ 'check:package' ].split( ' ' ).at( -1 ),
		PACKAGE_ZIP
	);
	const users = [];
	for ( const workflow of [ 'ci.yml', 'release.yml' ] ) {
		const jobs = readFileSync( `.github/workflows/${ workflow }`, 'utf8' )
			.split( /^jobs:$/m )[ 1 ]
			.split( /^ {4}(?=[\w-]+:\s*$)/m );
		for ( const job of jobs ) {
			const use = job.search( /\$\{\{\s*env\.PACKAGE_ZIP|\$PACKAGE_ZIP/ );
			if ( use === -1 ) continue;
			const name = `${ workflow } ${ job.split( ':' )[ 0 ] }`;
			users.push( name );
			const load = job.indexOf( 'scripts/lib/print-github-env.mjs' );
			assert.ok(
				load !== -1 && load < use,
				`${ name } loads PACKAGE_ZIP`
			);
			assert.doesNotMatch(
				job,
				/dist\/(?:\$\{\{\s*env\.PACKAGE_ZIP|\$PACKAGE_ZIP)/,
				`${ name } prefixes dist/ twice`
			);
			if ( job.includes( 'actions/upload-artifact' ) )
				assert.match(
					job,
					/if-no-files-found: error/,
					`${ name } fails without files`
				);
		}
	}
	assert.deepEqual( users, [ 'ci.yml ci-artifact', 'release.yml release' ] );
} );

test( 'CI cancels only outdated pull-request runs and verifies every main commit', () => {
	const workflow = readFileSync( '.github/workflows/ci.yml', 'utf8' );
	const block = workflow.match( /^concurrency:\n((?:[ \t]+.*\n)+)/m )?.[ 1 ];
	assert.ok( block, 'ci.yml declares a top-level concurrency block' );
	assert.match(
		block,
		/group:.*github\.event_name == 'pull_request' && github\.ref \|\| github\.sha/
	);
	assert.match(
		block,
		/cancel-in-progress: \$\{\{ github\.event_name == 'pull_request' \}\}/
	);
} );

test( 'CI and release run the WordPress minimum lane', () => {
	const ci = readFileSync( '.github/workflows/ci.yml', 'utf8' );
	const job = ci.match(
		/^ {4}wordpress-minimum:\n((?: {8}.*\n|\n)+)/m
	)?.[ 1 ];
	assert.ok( job, 'ci.yml has a wordpress-minimum job' );
	assert.match( job, /run: npm run test:minimum/ );
	assert.match( job, /run: npm run init:example/ );
	assert.match(
		ci,
		/ci-artifact:[\s\S]*?needs:[\s\S]*?wordpress-minimum[\s\S]*?steps:/
	);
	const release = readFileSync( '.github/workflows/release.yml', 'utf8' );
	assert.ok(
		release.indexOf( 'run: npm run test:minimum' ) >
			release.indexOf( 'run: npm run test:local' ),
		'release.yml runs test:minimum after test:local'
	);
	const { scripts } = JSON.parse( readFileSync( 'package.json', 'utf8' ) );
	assert.equal( scripts[ 'test:minimum' ], 'sh scripts/minimum-tests.sh' );
} );

test( 'Raw HTML destinations are checked while HTML comments are ignored', () => {
	const doc = inspectMarkdown(
		'<a href="missing.md#anchor">Broken</a>\n\n<img src=missing.png alt="Image">\n\n<!-- <a href="example.md"> -->'
	);
	assert.deepEqual( doc.links, [ 'missing.md#anchor', 'missing.png' ] );
} );

// The fixture of a plugin with other package entries, such as a changelog
// that ships and classes of its own in `includes/`.
const otherPackageConfig = {
	...cfg,
	packageFiles: [ ...new Set( [ ...cfg.packageFiles, 'CHANGELOG.md' ] ) ],
	requiredPackageEntries: [
		'build/block.json',
		'build/index.js',
		'includes/class-fixture-other.php',
	],
};

for ( const [ label, config ] of [
	[ 'plugin.config.json', cfg ],
	[ 'other package entries', otherPackageConfig ],
] )
	test( `Package checks reject corruption, unexpected content and missing required files: ${ label }`, ( t ) => {
		const root = mkdtempSync( join( tmpdir(), 'wppb-ci-package-' ) );
		t.after( () => rmSync( root, { recursive: true, force: true } ) );
		const zip = join( root, 'fixture.zip' );
		// Every entry that the configuration requires, and one that it allows
		// without requiring it in each package directory.
		const required = [
			...config.packageFiles,
			...config.requiredPackageEntries,
		];
		const files = [
			...required,
			...config.packageDirs.map( ( dir ) => `${ dir }/fixture-optional` ),
		];
		const build = ( names ) => {
			rmSync( zip, { force: true } );
			for ( const name of names ) {
				const path = join( root, config.slug, name );
				mkdirSync( dirname( path ), { recursive: true } );
				writeFileSync( path, 'fixture' );
			}
			execFileSync(
				'python3',
				[
					'-c',
					'import sys, zipfile\nwith zipfile.ZipFile(sys.argv[1], "w") as z:\n for name in sys.argv[2:]: z.write(name, name)',
					zip,
					...names.map( ( name ) => `${ config.slug }/${ name }` ),
				],
				{ cwd: root }
			);
			writeFileSync(
				`${ zip }.sha256`,
				createHash( 'sha256' )
					.update( readFileSync( zip ) )
					.digest( 'hex' ) + '  fixture.zip\n'
			);
		};
		build( files );
		assert.doesNotThrow( () => checkPackage( zip, config ) );
		writeFileSync( `${ zip }.sha256`, '0'.repeat( 64 ) );
		assert.throws( () => checkPackage( zip, config ), /checksum/ );
		build( [ ...files, 'src/code.js' ] );
		assert.throws(
			() => checkPackage( zip, config ),
			/Unexpected package entry/
		);
		for ( const missing of required ) {
			build( files.filter( ( name ) => name !== missing ) );
			assert.throws(
				() => checkPackage( zip, config ),
				/Missing package entry/
			);
		}
	} );

test( 'wp-env.sh runs the minimum environment on the plugin minimum', ( t ) => {
	// A stub wp-env prints the overrides that wp-env reads from the
	// environment. The plugin requires more than the base minimum.
	const root = mkdtempSync( join( tmpdir(), 'wppb-wp-env-' ) );
	t.after( () => rmSync( root, { recursive: true, force: true } ) );
	for ( const path of [
		'plugin.config.json',
		'composer.json',
		'.wp-env.minimum.json',
		'scripts/wp-env.sh',
		'scripts/lib/config.mjs',
		'scripts/lib/platform-minimum.mjs',
	] ) {
		mkdirSync( dirname( join( root, path ) ), { recursive: true } );
		writeFileSync( join( root, path ), readFileSync( path ) );
	}
	writeFileSync(
		join( root, cfg.mainFile ),
		readFileSync( cfg.mainFile, 'utf8' ).replace(
			/(Requires at least:\s*)[\d.]+/,
			'$16.7'
		)
	);
	const composer = JSON.parse( readFileSync( 'composer.json', 'utf8' ) );
	composer.require.php = '>=8.1';
	writeFileSync(
		join( root, 'composer.json' ),
		JSON.stringify( composer, null, '\t' )
	);
	mkdirSync( join( root, 'node_modules/.bin' ), { recursive: true } );
	writeFileSync(
		join( root, 'node_modules/.bin/wp-env' ),
		'#!/bin/sh\nprintf "%s %s\\n" "${WP_ENV_CORE:-none}" "${WP_ENV_PHP_VERSION:-none}"\n',
		{ mode: 0o755 }
	);
	const run = ( ...args ) => {
		const env = { ...process.env };
		delete env.WP_ENV_CORE;
		delete env.WP_ENV_PHP_VERSION;
		const result = spawnSync( 'sh', [ 'scripts/wp-env.sh', ...args ], {
			cwd: root,
			encoding: 'utf8',
			env,
		} );
		assert.equal( result.status, 0, result.stderr );
		return result.stdout.trim();
	};
	for ( const args of [
		[ 'start', '--config=.wp-env.minimum.json' ],
		[
			'run',
			'--config=.wp-env.minimum.json',
			'cli',
			'wp',
			'core',
			'version',
		],
	] )
		assert.equal( run( ...args ), 'WordPress/WordPress#6.7-branch 8.1' );
	assert.equal( run( 'start', '--config=.wp-env.test.json' ), 'none none' );
	assert.equal( run( 'start' ), 'none none' );
} );

test( 'Plugin Check fails the gate on every error and warning', ( t ) => {
	// `wp plugin check` exits 0 even when it reports errors, so the script
	// must read the output. A stub wp-env prints canned Plugin Check output.
	const root = mkdtempSync( join( tmpdir(), 'wppb-plugin-check-' ) );
	t.after( () => rmSync( root, { recursive: true, force: true } ) );
	for ( const path of [
		'plugin.config.json',
		'scripts/plugin-check.sh',
		'scripts/wp-env.sh',
		'scripts/lib/config.mjs',
		'scripts/lib/print-config.mjs',
	] ) {
		mkdirSync( dirname( join( root, path ) ), { recursive: true } );
		writeFileSync( join( root, path ), readFileSync( path ) );
	}
	for ( const path of cfg.packageFiles )
		writeFileSync( join( root, path ), 'fixture' );
	mkdirSync( join( root, 'node_modules/.bin' ), { recursive: true } );
	writeFileSync(
		join( root, 'node_modules/.bin/wp-env' ),
		'#!/bin/sh\nprintf "%b" "$STUB_OUTPUT"\nexit "${STUB_STATUS:-0}"\n',
		{ mode: 0o755 }
	);
	const run = ( output, status = 0 ) =>
		spawnSync( 'sh', [ 'scripts/plugin-check.sh' ], {
			cwd: root,
			encoding: 'utf8',
			env: {
				...process.env,
				STUB_OUTPUT: output,
				STUB_STATUS: String( status ),
			},
		} );
	const header = 'line\\tcolumn\\ttype\\tcode\\tmessage\\tdocs\\n';
	const table = ( type ) =>
		`${ header }12\\t1\\t${ type }\\tsome_code\\tA finding.\\t\\n`;

	assert.equal(
		run( 'Success: Checks complete. No errors found.\\n' ).status,
		0
	);
	// Plugin Check drops ignored codes after it decided against the success
	// line, so a run whose findings are all ignored prints an empty table.
	assert.equal( run( header ).status, 0 );
	for ( const [ label, output, status ] of [
		[ 'an error', table( 'ERROR' ) ],
		[ 'a warning', table( 'WARNING' ) ],
		[ 'no result', '' ],
		[ 'a failed run', 'Error: no plugin\\n', 1 ],
	] ) {
		const result = run( output, status );
		assert.equal( result.status, 1, `${ label }: ${ result.stderr }` );
		assert.match( result.stderr, /Plugin Check/, label );
	}
	assert.match( run( table( 'WARNING' ) ).stdout, /some_code/ );
} );

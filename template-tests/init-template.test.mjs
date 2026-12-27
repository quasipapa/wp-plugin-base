/**
 * Tests of the raw template: file ownership and scripts/init-template.mjs.
 *
 * They need the uninitialized tree, so they live outside scripts/ and are
 * removed from derived plugins. Every test works on its own copy.
 *
 * Usage: node --test template-tests/*.test.mjs
 */
import assert from 'node:assert/strict';
import { execFile, execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
	readdirSync,
	readFileSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from 'node:fs';
import { join, posix } from 'node:path';
import { describe, test } from 'node:test';
import { promisify } from 'node:util';
import Ajv from 'ajv/dist/2020.js';
import { composerContentHash } from '../scripts/lib/composer-hash.mjs';
import { classesOf, readFileClasses } from '../scripts/lib/file-classes.mjs';
import { inspectMarkdown } from '../scripts/markdown-contract.mjs';
import {
	copyTemplate,
	init,
	read,
	readJson,
	template,
	trackedFiles,
} from './helpers.mjs';

const LONG_SLUG = 'a-remarkably-long-plugin-slug-for-the-test-suite';

function initialized( t, options ) {
	const root = copyTemplate( t );
	const result = init( root, options );
	assert.equal( result.status, 0, result.stderr );
	return root;
}

const listFiles = ( root ) =>
	readdirSync( root, { recursive: true, withFileTypes: true } )
		.filter( ( entry ) => entry.isFile() )
		.map( ( entry ) =>
			join( entry.parentPath, entry.name ).slice( root.length + 1 )
		)
		.sort();

const snapshot = ( root ) =>
	Object.fromEntries(
		listFiles( root ).map( ( path ) => [
			path,
			createHash( 'sha256' )
				.update( readFileSync( join( root, path ) ) )
				.digest( 'hex' ),
		] )
	);

describe( 'file classes', () => {
	const classes = readFileClasses( template );

	test( 'every tracked file belongs to exactly one class', () => {
		const wrong = trackedFiles
			.map( ( path ) => [ path, classesOf( classes, path ) ] )
			.filter( ( [ , found ] ) => found.length !== 1 );
		assert.deepEqual( wrong, [] );
	} );

	test( 'every entry matches a tracked file', () => {
		const stale = Object.values( classes )
			.flat()
			.filter(
				( entry ) =>
					! trackedFiles.some( ( path ) =>
						entry.endsWith( '/' )
							? path.startsWith( entry )
							: path === entry
					)
			);
		assert.deepEqual( stale, [] );
	} );

	test( 'files that every plugin edits are seeded', () => {
		for ( const path of [
			'plugin.config.json',
			'package.json',
			'package-lock.json',
			'composer.json',
			'template-meta/project/README.md',
			'template-meta/project/AGENTS.md',
			'template-meta/project/CHANGELOG.md',
			'docs/requirements/product.md',
			'docs/requirements/quality.md',
			'docs/architecture/overview.md',
		] )
			assert.deepEqual( classesOf( classes, path ), [ 'seeded' ], path );
	} );
} );

// Upgrades never change the seeded docs/index.md and AGENTS.md. New managed
// documents and corrected agent rules reach existing plugins only through the
// managed documents that these two link to.
describe( 'managed entry points', () => {
	const guide = 'docs/reading-guide.md';
	const rules = 'docs/development/agent-rules.md';
	const linkedFrom = ( path, directory = posix.dirname( path ) ) =>
		new Set(
			inspectMarkdown( read( template, path ) )
				.links.filter( ( link ) => ! /^(?:[a-z]+:|#)/i.test( link ) )
				.map( ( link ) =>
					posix.join( directory, link.split( '#' )[ 0 ] )
				)
		);

	// A chain of links is not enough: adopt.md was reachable through build.md
	// and still missing from the index.
	test( 'the reading guide links every managed document directly', () => {
		const linked = linkedFrom( guide );
		const missing = readFileClasses( template ).managed.filter(
			( path ) =>
				/^docs\/.*\.md$/.test( path ) &&
				path !== guide &&
				! linked.has( path )
		);
		assert.deepEqual( missing, [] );
	} );

	test( 'the seeded entry points link to them', () => {
		assert.ok( linkedFrom( 'docs/index.md' ).has( guide ) );
		// The file moves to the project root, so its links start there.
		const agents = linkedFrom( 'template-meta/project/AGENTS.md', '.' );
		assert.ok( agents.has( guide ) );
		assert.ok( agents.has( rules ) );
	} );
} );

describe( 'base lock', () => {
	test( 'records the base version without an option', ( t ) => {
		const lock = readJson(
			initialized( t ),
			'template-meta/base-lock.json'
		);
		const base = readJson( template, 'template-meta/base.json' );
		assert.equal( lock.baseRepo, base.repo );
		assert.equal( lock.baseVersion, base.version );
	} );

	test( 'records exactly the managed files with their hashes', ( t ) => {
		const root = initialized( t );
		const { managedFiles } = readJson(
			root,
			'template-meta/base-lock.json'
		);
		const hashes = snapshot( root );
		assert.deepEqual(
			Object.keys( managedFiles ).sort(),
			[ ...readFileClasses( template ).managed ].sort()
		);
		for ( const [ path, hash ] of Object.entries( managedFiles ) )
			assert.equal( hash, hashes[ path ], path );
	} );

	test( 'records the base values of the managed package.json keys', ( t ) => {
		const root = initialized( t );
		const { packageJson } = readJson(
			root,
			'template-meta/base-lock.json'
		);
		const { scripts, devDependencies, overrides, engines } = readJson(
			root,
			'package.json'
		);
		assert.deepEqual( packageJson, {
			scripts,
			devDependencies,
			overrides,
			engines,
		} );
	} );

	test( 'matches its schema', ( t ) => {
		const root = initialized( t );
		const validate = new Ajv().compile(
			readJson( root, 'template-meta/base-lock.schema.json' )
		);
		const lock = readJson( root, 'template-meta/base-lock.json' );
		assert.ok( validate( lock ), JSON.stringify( validate.errors ) );
		delete lock.packageJson;
		assert.equal( validate( lock ), false );
	} );
} );

describe( 'initialized project', () => {
	test( 'contains no base-only file', ( t ) => {
		const files = listFiles( initialized( t ) );
		for ( const path of [
			'template-docs/README.md',
			'template-meta/base.json',
			'template-meta/project/README.md',
			'template-tests/init-template.test.mjs',
		] )
			assert.ok( ! files.includes( path ), path );
	} );

	test( 'starts with its own README, AGENTS.md and changelog', ( t ) => {
		const root = initialized( t );
		for ( const path of [ 'README.md', 'AGENTS.md', 'CHANGELOG.md' ] ) {
			assert.match( read( root, path ), /^---\nscope: project\n---\n/ );
			assert.match( read( root, path ), /My Plugin/ );
		}
	} );

	test( 'names the plugin in all manifests', ( t ) => {
		const root = initialized( t, {
			repo: 'OctoCat/Some-Repo',
			license: 'GPL-3.0-or-later',
		} );
		for ( const [ path, name ] of [
			[ 'package.json', 'my-plugin' ],
			[ 'composer.json', 'octocat/my-plugin' ],
		] ) {
			const manifest = readJson( root, path );
			assert.equal( manifest.name, name );
			assert.equal(
				manifest.description,
				'My Plugin — built on wp-plugin-base.'
			);
			assert.equal( manifest.license, 'GPL-3.0-or-later' );
		}
		assert.equal(
			readJson( root, 'composer.lock' )[ 'content-hash' ],
			composerContentHash( readJson( root, 'composer.json' ) ),
			'composer.lock matches the renamed composer.json'
		);
		const lockfile = readJson( root, 'package-lock.json' );
		assert.equal( lockfile.name, 'my-plugin' );
		assert.equal( lockfile.packages[ '' ].name, 'my-plugin' );
		assert.equal( lockfile.packages[ '' ].license, 'GPL-3.0-or-later' );
	} );

	test( 'names the catalogs after the text domain and repository', ( t ) => {
		const root = initialized( t, {
			'text-domain': 'other-domain',
			repo: 'octocat/some-repo',
		} );
		const names = readdirSync( join( root, 'languages' ) );
		assert.equal( names.length, 4 );
		for ( const name of names ) assert.match( name, /^other-domain[-.]/ );
		assert.match(
			read( root, 'languages/other-domain.pot' ),
			/Report-Msgid-Bugs-To: https:\/\/github\.com\/octocat\/some-repo\/issues/
		);
	} );

	test( 'names the plugin in the catalog header', ( t ) => {
		// i18n:generate keeps this header of an existing PO file.
		const root = initialized( t, { name: 'My "Best" Plugin' } );
		assert.match(
			read( root, 'languages/my-plugin-de_DE.po' ),
			/^"Project-Id-Version: My \\"Best\\" Plugin\\n"$/m
		);
	} );

	test( 'contains placeholders only where they are documented', ( t ) => {
		const root = initialized( t );
		const found = listFiles( root ).filter( ( path ) =>
			/(?<!\$)\{\{[A-Z_]+\}\}/.test( read( root, path ) )
		);
		assert.deepEqual( found, [
			'docs/using-the-base/build.md',
			'scripts/init-template.mjs',
		] );
	} );

	test( 'is not changed by a second run', ( t ) => {
		const root = initialized( t );
		const before = snapshot( root );
		const result = init( root, { name: 'Other', slug: 'other' } );
		assert.equal( result.status, 0, result.stderr );
		assert.deepEqual( snapshot( root ), before );
	} );

	// The state of a plugin after an upgrade that raised the WordPress versions
	// in managed files but not in its own seeded files.
	test( 'names both files when declared versions disagree', ( t ) => {
		const root = initialized( t );
		symlinkSync(
			join( template, 'node_modules' ),
			join( root, 'node_modules' )
		);
		for ( const path of [ 'my-plugin.php', 'readme.txt' ] )
			writeFileSync(
				join( root, path ),
				read( root, path )
					.replace(
						/Requires at least:(\s*)6\.6/,
						'Requires at least:$16.1'
					)
					.replace( 'Tested up to: 7.2', 'Tested up to: 6.6' )
			);
		const result = spawnSync(
			process.execPath,
			[ 'scripts/check-docs.mjs' ],
			{ cwd: root, encoding: 'utf8' }
		);
		assert.equal( result.status, 1 );
		assert.deepEqual( result.stderr.trim().split( '\n' ).sort(), [
			'docs/requirements/quality.md (NFR-001): 6.6, but the plugin header (Requires at least): 6.1',
			'readme.txt (Tested up to): 6.6, but .wp-env.test.json (core): 7.2',
			'the plugin header (Requires at least): 6.1 is below the base minimum, .wp-env.minimum.json (core): 6.6',
		] );
	} );

	// A plugin may require more than the base. It says so in its own files;
	// the managed files keep the base's minimum. A platform ADR of the plugin
	// is not read, so a superseded one does not fail the check.
	test( 'accepts a plugin minimum above the base minimum', ( t ) => {
		const root = initialized( t );
		symlinkSync(
			join( template, 'node_modules' ),
			join( root, 'node_modules' )
		);
		const edit = ( path, ...replacements ) =>
			writeFileSync(
				join( root, path ),
				replacements.reduce(
					( source, [ from, to ] ) => source.replace( from, to ),
					read( root, path )
				)
			);
		for ( const path of [ 'my-plugin.php', 'readme.txt' ] )
			edit(
				path,
				[ /(Requires at least:\s*)6\.6/, '$16.7' ],
				[ /(Requires PHP:\s*)8\.0/, '$18.1' ]
			);
		edit( 'docs/requirements/quality.md', [
			'WordPress 6.6 and PHP 8.0',
			'WordPress 6.7 and PHP 8.1',
		] );
		edit(
			'composer.json',
			[ '"php": ">=8.0"', '"php": ">=8.1"' ],
			[ '"php": "8.0.0"', '"php": "8.1.0"' ]
		);
		const adr =
			'docs/architecture/decisions/0002-minimum-wordpress-and-dynamic-rendering.md';
		writeFileSync(
			join( root, adr ),
			'---\nscope: project\n---\n\n# ADR 0002: Old minimum\n\n- Status: Superseded\n\nRequire WordPress 6.1 and PHP 7.4.\n'
		);
		edit( 'docs/architecture/overview.md', [
			/$/,
			`\n- [ADR 0002](${ adr.replace( 'docs/architecture/', '' ) })\n`,
		] );
		const result = spawnSync(
			process.execPath,
			[ 'scripts/check-docs.mjs' ],
			{ cwd: root, encoding: 'utf8' }
		);
		assert.equal( result.stderr, '' );
		assert.equal( result.status, 0 );
	} );
} );

describe( 'documentation check', () => {
	const checkedPlugin = ( t ) => {
		const root = initialized( t );
		symlinkSync(
			join( template, 'node_modules' ),
			join( root, 'node_modules' )
		);
		return {
			root,
			check: () =>
				spawnSync( process.execPath, [ 'scripts/check-docs.mjs' ], {
					cwd: root,
					encoding: 'utf8',
				} ),
		};
	};

	// CHANGELOG.md is read for its scope marker and for readme.txt as well,
	// THIRD_PARTY_NOTICES.md only by markdownlint and the link check.
	test( 'reports each missing root file and checks the others', ( t ) => {
		const { root, check } = checkedPlugin( t );
		for ( const path of [ 'CHANGELOG.md', 'THIRD_PARTY_NOTICES.md' ] )
			rmSync( join( root, path ) );
		writeFileSync(
			join( root, 'SECURITY.md' ),
			read( root, 'SECURITY.md' ) + '\n[Gone](docs/gone.md)\n'
		);
		const result = check();
		assert.equal( result.status, 1 );
		assert.deepEqual( result.stderr.trim().split( '\n' ), [
			'plugin.config.json docsRootFiles: CHANGELOG.md does not exist',
			'plugin.config.json docsRootFiles: THIRD_PARTY_NOTICES.md does not exist',
			'README.md: missing CHANGELOG.md',
			'SECURITY.md: missing docs/gone.md',
		] );
	} );

	test( 'reports a missing file of the default list', ( t ) => {
		const { root, check } = checkedPlugin( t );
		const config = readJson( root, 'plugin.config.json' );
		delete config.docsRootFiles;
		writeFileSync(
			join( root, 'plugin.config.json' ),
			JSON.stringify( config )
		);
		rmSync( join( root, 'THIRD_PARTY_NOTICES.md' ) );
		const result = check();
		assert.equal( result.status, 1 );
		assert.equal(
			result.stderr.trim(),
			'plugin.config.json docsRootFiles (not set, default list): THIRD_PARTY_NOTICES.md does not exist'
		);
	} );

	test( 'rejects README links to one release of the plugin', ( t ) => {
		const { root, check } = checkedPlugin( t );
		const readme = read( root, 'README.md' );
		const own = 'https://github.com/octocat/my-plugin/releases';
		const withLinks = ( ...lines ) => {
			writeFileSync(
				join( root, 'README.md' ),
				`${ readme }\n${ lines.join( '\n' ) }\n`
			);
			return check();
		};
		const accepted = withLinks(
			`[All](${ own }), [newest](${ own }/latest)`,
			`[ZIP](${ own }/latest/download/my-plugin.zip)`,
			'[Base](https://github.com/quasipapa/wp-plugin-base/releases/tag/v0.5.1)',
			'[Longer name](https://github.com/octocat/my-plugin-pro/releases/tag/v1.0.0)',
			'',
			'```bash',
			`curl -LO ${ own }/download/v1.0.0/my-plugin.zip`,
			'```'
		);
		assert.equal( accepted.stderr, '' );
		assert.equal( accepted.status, 0 );

		const line = readme.split( '\n' ).length + 1;
		const rejected = withLinks(
			`[v1.0.0](${ own }/tag/v1.0.0)`,
			`<${ own.replace( 'octocat', 'Octocat' ) }/download/v1.0.0/my-plugin.zip>`
		);
		assert.equal( rejected.status, 1 );
		assert.deepEqual( rejected.stderr.trim().split( '\n' ), [
			`README.md:${ line }: links to release v1.0.0; link to ${ own } instead, which does not go stale`,
			`README.md:${ line + 1 }: links to release v1.0.0; link to ${ own } instead, which does not go stale`,
		] );
	} );
} );

describe( 'changelog', () => {
	// CHANGELOG.md is the only source; readme.txt shows its current release.
	test( 'ships CHANGELOG.md and keeps readme.txt in step with it', ( t ) => {
		const root = initialized( t );
		symlinkSync(
			join( template, 'node_modules' ),
			join( root, 'node_modules' )
		);
		const config = JSON.parse( read( root, 'plugin.config.json' ) );
		assert.ok( config.packageFiles.includes( 'CHANGELOG.md' ) );
		const checkDocs = () =>
			spawnSync( process.execPath, [ 'scripts/check-docs.mjs' ], {
				cwd: root,
				encoding: 'utf8',
			} );
		assert.equal( checkDocs().stderr, '' );
		assert.match(
			read( root, 'readme.txt' ),
			/== Changelog ==\n\n= 0\.1\.0 =/
		);

		writeFileSync(
			join( root, 'CHANGELOG.md' ),
			read( root, 'CHANGELOG.md' ).replace(
				/(## 0\.1\.0\n\n)/,
				'$1- A new entry for users.\n'
			)
		);
		const failed = checkDocs();
		assert.equal( failed.status, 1 );
		assert.match(
			failed.stderr,
			/readme\.txt \(== Changelog ==\) differs from CHANGELOG\.md \(## 0\.1\.0\)/
		);
		execFileSync( process.execPath, [ 'scripts/readme-changelog.mjs' ], {
			cwd: root,
		} );
		assert.match(
			read( root, 'readme.txt' ),
			/\* A new entry for users\./
		);
		assert.equal( checkDocs().stderr, '' );
	} );
} );

describe( 'input', () => {
	test( 'accepts a long slug', ( t ) => {
		const root = initialized( t, { slug: LONG_SLUG } );
		assert.match(
			read( root, `${ LONG_SLUG }.php` ),
			/function a_remarkably_long_plugin_slug_for_the_test_suite_register_block\(\)/
		);
	} );

	// Plugin Check does not read the configured prefix: it guesses one from
	// the declared names and drops a prefix it sees only once. Constants,
	// functions and variables must therefore share one prefix.
	for ( const [ label, options, prefix ] of [
		[
			'derived from the slug',
			{ slug: 'wppb-acceptance' },
			'wppb_acceptance',
		],
		[ 'set with --prefix', { prefix: 'acme_tools' }, 'acme_tools' ],
	] ) {
		test( `gives all global names one prefix ${ label }`, ( t ) => {
			const root = initialized( t, options );
			const slug = options.slug ?? 'my-plugin';
			const names = [
				...read( root, `${ slug }.php` ).matchAll(
					/^\s*'([A-Za-z_]\w*)',$|^function (\w+)\(/gm
				),
				...read( root, 'src/render.php' ).matchAll( /^\$(\w+) =/gm ),
			].map( ( match ) => match.slice( 1 ).find( Boolean ) );
			assert.ok( names.length >= 4, names.join( ', ' ) );
			for ( const name of names )
				assert.ok(
					name.toLowerCase().startsWith( `${ prefix }_` ),
					`${ name } does not start with ${ prefix }_`
				);
			assert.equal(
				readJson( root, 'plugin.config.json' ).namespace,
				prefix.toUpperCase()
			);
		} );
	}

	for ( const [ reason, options, message ] of [
		[ 'a slug with a leading digit', { slug: '3d-viewer' }, /--slug/ ],
		[ 'a slug with a trailing dash', { slug: 'viewer-' }, /--slug/ ],
		[ 'a slug with uppercase letters', { slug: 'Viewer' }, /--slug/ ],
		[ 'a prefix that is no identifier', { prefix: '3d' }, /--prefix/ ],
		[ 'a prefix WPCS rejects as too short', { slug: 'ab' }, /--prefix/ ],
		[ 'a namespace with a dash', { namespace: 'MY-NS' }, /--namespace/ ],
		[
			'a text domain with a space',
			{ 'text-domain': 'a b' },
			/--text-domain/,
		],
		[ 'a name that ends a PHP comment', { name: 'A */ B' }, /--name/ ],
		[ 'a name with a line break', { name: 'A\nB' }, /--name/ ],
		[ 'a name with a tag', { name: 'A <b>B</b>' }, /--name/ ],
		[ 'a name with a placeholder', { name: '{{SLUG}}' }, /--name/ ],
		[ 'an empty author', { author: '' }, /--author/ ],
		[ 'a repository without owner', { repo: 'my-plugin' }, /--repo/ ],
		[ 'an unknown option', { 'base-version': 'v9.9.9' }, /base-version/ ],
	] ) {
		test( `rejects ${ reason } before any change`, ( t ) => {
			const root = copyTemplate( t );
			const before = snapshot( root );
			const result = init( root, options );
			assert.equal( result.status, 1 );
			assert.match( result.stderr, message );
			assert.deepEqual( snapshot( root ), before );
		} );
	}

	test( 'escapes special characters in the name', ( t ) => {
		const name = `My "Best" & O'Neil $& Plugin`;
		const root = initialized( t, { name } );
		const block = readJson( root, 'src/block.json' );
		assert.equal( block.title, `${ name } Example` );
		assert.equal(
			block.attributes.message.default,
			`Hello from ${ name }`
		);
		assert.equal( readJson( root, 'plugin.config.json' ).name, name );
		assert.ok(
			read( root, 'my-plugin.php' ).includes(
				`Plugin Name:       ${ name }\n`
			)
		);
		const xmlName = ( path, tag ) =>
			execFileSync(
				'python3',
				[
					'-c',
					'import sys\nfrom xml.dom import minidom\nprint(minidom.parse(sys.argv[1]).getElementsByTagName(sys.argv[2])[0].getAttribute("name"))',
					join( root, path ),
					tag,
				],
				{ encoding: 'utf8' }
			).trim();
		assert.equal( xmlName( 'phpcs.xml.dist', 'ruleset' ), name );
		assert.equal(
			xmlName( 'phpunit.xml.dist', 'testsuite' ),
			`${ name } unit tests`
		);
	} );
} );

describe( 'documented steps', { concurrency: true }, () => {
	const steps = ( path, heading ) =>
		read( template, path )
			.split( `\n## ${ heading }\n` )[ 1 ]
			?.match( /```bash\n([\s\S]*?)```/ )?.[ 1 ];
	const readme = steps( 'README.md', 'Create it by hand' );

	test( 'are identical in the README and the build guide', () => {
		assert.ok( readme );
		assert.equal(
			steps( 'docs/using-the-base/build.md', '2. Create it by hand' ),
			readme
		);
	} );

	for ( const slug of [ 'my-plugin', LONG_SLUG ] ) {
		test( `lead to a formatted project without drift: ${ slug }`, async ( t ) => {
			const root = copyTemplate( t );
			// Rejects with the command, its output and its exit code.
			const run = ( command ) =>
				promisify( execFile )( 'sh', [ '-c', `${ command } 2>&1` ], {
					cwd: root,
				} ).then( ( { stdout } ) => stdout );
			const commands = readme
				.replaceAll( '\\\n', ' ' )
				.replaceAll( '<you>', 'octocat' )
				.replaceAll( '<tag>', 'v0.2.0' )
				.replaceAll( 'my-plugin', slug )
				.split( '\n' )
				.map( ( line ) => line.replace( /\s+#.*/, '' ).trim() )
				.filter( Boolean );
			const executed = [];
			for ( const command of commands ) {
				if ( command === 'npm ci' ) {
					symlinkSync(
						join( template, 'node_modules' ),
						join( root, 'node_modules' )
					);
					continue;
				}
				// Needs GitHub, Docker or the clone.
				if (
					/^(?:gh|cd|git) |:generate$|composer:install$/.test(
						command
					)
				)
					continue;
				await run( command );
				executed.push( command.split( ' ' ).slice( 0, 3 ).join( ' ' ) );
			}
			assert.deepEqual( executed, [
				'rm -rf .git',
				'node scripts/init-template.mjs --name',
				'npm run format',
			] );
			const [ audit ] = await Promise.all(
				[
					'node scripts/base-audit.mjs --json',
					'npm run format:check',
					'npm run lint:js',
					'npm run check:docs',
				].map( run )
			);
			const { files } = JSON.parse( audit );
			assert.deepEqual(
				Object.entries( files ).filter(
					( [ , { status } ] ) => status !== 'unchanged'
				),
				[]
			);
		} );
	}
} );

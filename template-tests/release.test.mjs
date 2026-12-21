/**
 * Tests of the two release processes: the base release
 * (template-meta/release.mjs, .github/workflows/base-release.yml) and the
 * release of a plugin made from the base (.github/workflows/release.yml).
 *
 * Usage: node --test template-tests/*.test.mjs
 */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { promisify } from 'node:util';
import { changelogSection, checkRelease } from '../template-meta/release.mjs';
import { copyTemplate, init, read, readJson, template } from './helpers.mjs';

const changelog = `---
scope: base
---

# Changelog — wp-plugin-base

## Unreleased

## v0.2.0

### Added

- Releases.

## v0.1.1

- Scopes.
`;

describe( 'base release', () => {
	const base = { repo: 'quasipapa/wp-plugin-base', version: 'v0.2.0' };

	test( 'takes the notes from the changelog section of the tag', () => {
		assert.deepEqual( checkRelease( { tag: 'v0.2.0', base, changelog } ), {
			prerelease: true,
			title: 'v0.2.0 Alpha',
			notes: '### Added\n\n- Releases.\n',
		} );
	} );

	test( 'points relative links in the notes to the tag', () => {
		const { notes } = checkRelease( {
			tag: 'v0.2.0',
			base,
			changelog: changelog.replace(
				'- Releases.',
				'- [Releases](template-docs/releases.md#steps), [#6](https://github.com/o/r/issues/6), [top](#top).'
			),
		} );
		assert.match(
			notes,
			/\[Releases\]\(https:\/\/github\.com\/quasipapa\/wp-plugin-base\/blob\/v0\.2\.0\/template-docs\/releases\.md#steps\), \[#6\]\(https:\/\/github\.com\/o\/r\/issues\/6\), \[top\]\(#top\)/
		);
	} );

	test( 'joins wrapped lines, which GitHub would show as breaks', () => {
		const { notes } = checkRelease( {
			tag: 'v0.2.0',
			base,
			changelog: changelog.replace(
				'- Releases.',
				'- Releases with\n  wrapped lines.\n- Next.'
			),
		} );
		assert.equal(
			notes,
			'### Added\n\n- Releases with wrapped lines.\n- Next.\n'
		);
	} );

	test( 'publishes 1.0.0 and later as regular releases', () => {
		const result = checkRelease( {
			tag: 'v1.0.0',
			base: { ...base, version: 'v1.0.0' },
			changelog: changelog.replace( '## v0.2.0', '## v1.0.0' ),
		} );
		assert.equal( result.prerelease, false );
		assert.equal( result.title, 'v1.0.0' );
	} );

	for ( const [ reason, input, message ] of [
		[ 'tag without patch', { tag: 'v0.2' }, /not a version tag/ ],
		[ 'empty tag', { tag: '' }, /not a version tag/ ],
		[
			'tag differs from base.json',
			{ tag: 'v0.2.0', base: { ...base, version: 'v0.1.1' } },
			/base\.json names v0\.1\.1/,
		],
		[
			'no changelog section',
			{
				tag: 'v0.2.0',
				changelog: changelog.replace( '## v0.2.0', '## v0.2.1' ),
			},
			/no "## v0\.2\.0" section/,
		],
		[
			'empty changelog section',
			{
				tag: 'v0.2.0',
				changelog: changelog.replace(
					/### Added\n\n- Releases\.\n/,
					''
				),
			},
			/no "## v0\.2\.0" section/,
		],
		[
			'entries left under Unreleased',
			{
				tag: 'v0.2.0',
				changelog: changelog.replace(
					'## Unreleased\n',
					'## Unreleased\n\n- Forgotten.\n'
				),
			},
			/Unreleased/,
		],
	] )
		test( `stops on ${ reason }`, () =>
			assert.throws(
				() => checkRelease( { base, changelog, ...input } ),
				message
			) );

	test( 'the changelog describes the version that base.json names', () => {
		const { version } = readJson( template, 'template-meta/base.json' );
		assert.ok(
			changelogSection( read( template, 'CHANGELOG.md' ), version ),
			`CHANGELOG.md has no "## ${ version }" section`
		);
	} );

	// scripts/ci.test.mjs checks release.yml too, but it runs in plugins, which
	// have no base-release.yml.
	test( 'runs the minimum lane right after test:local, as release.yml does', () => {
		for ( const workflow of [ 'base-release.yml', 'release.yml' ] ) {
			const commands = [
				...read( template, `.github/workflows/${ workflow }` ).matchAll(
					/^ {14}run: (.+)$/gm
				),
			].map( ( match ) => match[ 1 ] );
			const local = commands.indexOf( 'npm run test:local' );
			assert.notEqual( local, -1, `${ workflow } runs test:local` );
			assert.equal(
				commands[ local + 1 ],
				'npm run test:minimum',
				`${ workflow } runs test:minimum after test:local`
			);
		}
	} );

	test( 'init removes the base release workflow and its script', ( t ) => {
		const root = copyTemplate( t );
		assert.equal( init( root ).status, 0 );
		for ( const path of [
			'.github/workflows/base-release.yml',
			'template-meta/release.mjs',
		] ) {
			assert.ok( existsSync( join( template, path ) ), path );
			assert.ok( ! existsSync( join( root, path ) ), path );
		}
	} );
} );

describe( 'plugin release', () => {
	test( 'test:ci passes after the plugin raises its version', async ( t ) => {
		const root = copyTemplate( t );
		assert.equal( init( root ).status, 0 );
		symlinkSync(
			join( template, 'node_modules' ),
			join( root, 'node_modules' )
		);
		const replace = ( path, from, to ) => {
			const before = read( root, path );
			const after = before.replaceAll( from, to );
			assert.notEqual( after, before, path );
			writeFileSync( join( root, path ), after );
		};
		replace( 'package.json', '"version": "0.1.0"', '"version": "1.4.2"' );
		for ( const path of [
			'src/block.json',
			'my-plugin.php',
			'readme.txt',
		] )
			replace( path, '0.1.0', '1.4.2' );
		// A nested test runner reports to its parent unless NODE_TEST_CONTEXT is
		// removed; print-github-env.mjs writes to GITHUB_ENV if it is set.
		const { NODE_TEST_CONTEXT, GITHUB_ENV, ...env } = process.env;
		await promisify( execFile )(
			process.execPath,
			[ '--test', 'scripts/ci.test.mjs' ],
			{ cwd: root, env }
		).catch( ( error ) =>
			assert.fail( error.stdout.split( '\n' ).slice( -40 ).join( '\n' ) )
		);
		assert.match(
			readFileSync( join( root, 'readme.txt' ), 'utf8' ),
			/Stable tag: 1\.4\.2/
		);
	} );
} );

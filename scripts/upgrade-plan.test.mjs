import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
	applyPackageJson,
	changelogBetween,
	compareVersions,
	formatReport,
	formatReview,
	linkingDocuments,
	newestVersion,
	planUpgrade,
	seededChanges,
	unwrapMarkdown,
} from './lib/upgrade-plan.mjs';

/**
 * Plans an upgrade for the single file `f`; undefined means absent.
 *
 * @param {Object} hashes Hash of the file per side.
 * @return {string|undefined} Status of the file.
 */
function fileStatus( { lock, local, target, unmanaged = [] } ) {
	const side = ( hash ) => ( hash ? { f: hash } : {} );
	return planUpgrade( {
		lock: { managedFiles: side( lock ), packageJson: {} },
		local: { files: side( local ), packageJson: {} },
		target: { managedFiles: side( target ), packageJson: {}, unmanaged },
	} ).files.f;
}

describe( 'upgrade plan for a file', () => {
	for ( const [ name, hashes, expected ] of [
		[
			'updates an unchanged file that the base changed',
			{ lock: 'a', local: 'a', target: 'b' },
			'update',
		],
		[
			'keeps a local change when the base did not change the file',
			{ lock: 'a', local: 'x', target: 'a' },
			'locally-modified',
		],
		[
			'reports a conflict when both sides changed the file',
			{ lock: 'a', local: 'x', target: 'b' },
			'conflict',
		],
		[
			'has nothing to do when nobody changed the file',
			{ lock: 'a', local: 'a', target: 'a' },
			'unchanged',
		],
		[
			'has nothing to do when the local change equals the target',
			{ lock: 'a', local: 'b', target: 'b' },
			'unchanged',
		],
		[ 'adds a file that is new in the base', { target: 'b' }, 'add' ],
		[
			'reports a conflict when a new base file already exists locally',
			{ local: 'x', target: 'b' },
			'conflict',
		],
		[
			'has nothing to do when a new base file already exists identically',
			{ local: 'b', target: 'b' },
			'unchanged',
		],
		[
			'keeps a file deleted that the plugin deleted',
			{ lock: 'a', target: 'a' },
			'missing',
		],
		[
			'keeps a file deleted even if the base changed it',
			{ lock: 'a', target: 'b' },
			'missing',
		],
		[
			'removes an unchanged file that the base removed',
			{ lock: 'a', local: 'a' },
			'remove',
		],
		[
			'keeps a changed file that the base removed',
			{ lock: 'a', local: 'x' },
			'removed-upstream',
		],
		[ 'ignores a file that both sides removed', { lock: 'a' }, undefined ],
		[
			'keeps a file that the base still ships but no longer manages',
			{ lock: 'a', local: 'a', unmanaged: [ 'f' ] },
			'handed-over',
		],
	] )
		test( name, () => assert.equal( fileStatus( hashes ), expected ) );
} );

describe( 'upgrade plan for package.json', () => {
	const base = {
		scripts: { build: 'b1', start: 's1', old: 'o1' },
		devDependencies: { vite: '1.0.0', dropped: '1.0.0' },
		overrides: { qs: '1.0.0', nested: { a: '1', b: '1' } },
	};
	const local = {
		name: 'my-plugin',
		version: '2.0.0',
		scripts: { build: 'b1', start: 'mine', old: 'o1', own: 'x' },
		devDependencies: { vite: '1.0.0', mine: '1.0.0' },
		overrides: { qs: '1.0.0', nested: { b: '1', a: '1' } },
	};
	const target = {
		scripts: { build: 'b2', start: 's2', fresh: 'f1' },
		devDependencies: { vite: '2.0.0', dropped: '1.0.0' },
		overrides: { qs: '1.0.0', nested: { a: '1', b: '1' } },
		engines: { node: '>=24' },
	};
	const { packageJson } = planUpgrade( {
		lock: { managedFiles: {}, packageJson: base },
		local: { files: {}, packageJson: local },
		target: { managedFiles: {}, packageJson: target, unmanaged: [] },
	} );

	test( 'decides about each key and never lists the keys of the plugin', () => {
		assert.deepEqual(
			Object.fromEntries(
				packageJson.map( ( { section, key, status } ) => [
					`${ section }.${ key }`,
					status,
				] )
			),
			{
				'scripts.build': 'update',
				'scripts.start': 'conflict',
				'scripts.old': 'remove',
				'scripts.fresh': 'add',
				'devDependencies.vite': 'update',
				'devDependencies.dropped': 'missing',
				'overrides.qs': 'unchanged',
				'overrides.nested': 'unchanged',
				'engines.node': 'add',
			}
		);
	} );

	test( 'changes only the planned keys', () => {
		const before = structuredClone( local );
		assert.deepEqual( applyPackageJson( local, packageJson ), {
			name: 'my-plugin',
			version: '2.0.0',
			scripts: { build: 'b2', start: 'mine', own: 'x', fresh: 'f1' },
			devDependencies: { vite: '2.0.0', mine: '1.0.0' },
			overrides: { qs: '1.0.0', nested: { b: '1', a: '1' } },
			engines: { node: '>=24' },
		} );
		assert.deepEqual( local, before );
	} );
} );

describe( 'seeded files', () => {
	const classes = {
		managed: [ 'scripts/tool.mjs' ],
		seeded: [
			'docs/index.md',
			'languages/',
			'package.json',
			'package-lock.json',
			'composer.lock',
			'plugin-main.php',
			'src/',
			'template-meta/project/',
		],
		baseOnly: [ 'README.md' ],
	};
	const config = {
		slug: 'my-plugin',
		textDomain: 'my-domain',
		mainFile: 'main.php',
	};
	const seeded = ( changes, options = {} ) =>
		seededChanges( {
			changes: changes.map( ( [ status, path ] ) => ( {
				status,
				path,
			} ) ),
			classes,
			previousClasses: classes,
			config,
			...options,
		} );

	test( 'are listed with the path they have in the plugin', () =>
		assert.deepEqual(
			seeded( [
				[ 'M', 'docs/index.md' ],
				[ 'M', 'plugin-main.php' ],
				[ 'M', 'template-meta/project/AGENTS.md' ],
				[ 'A', 'languages/example-plugin-de_DE.po' ],
				[ 'D', 'src/old.js' ],
			] ),
			[
				{ path: 'docs/index.md', change: 'changed' },
				{ path: 'main.php', change: 'changed' },
				{ path: 'AGENTS.md', change: 'changed' },
				{ path: 'languages/my-domain-de_DE.po', change: 'added' },
				{ path: 'src/old.js', change: 'removed' },
			]
		) );

	test( 'use <slug>.php without a configured main file', () =>
		assert.deepEqual(
			seeded( [ [ 'M', 'plugin-main.php' ] ], {
				config: { slug: 'my-plugin', textDomain: 'my-plugin' },
			} ),
			[ { path: 'my-plugin.php', change: 'changed' } ]
		) );

	test( 'leave out the manifest, lockfiles and other classes', () =>
		assert.deepEqual(
			seeded( [
				[ 'M', 'package.json' ],
				[ 'M', 'package-lock.json' ],
				[ 'M', 'composer.lock' ],
				[ 'M', 'scripts/tool.mjs' ],
				[ 'M', 'README.md' ],
			] ),
			[]
		) );

	test( 'follow the classes of the release that contains the file', () => {
		const previousClasses = {
			managed: [ 'was-managed.md' ],
			seeded: [ 'was-seeded.md' ],
			baseOnly: [],
		};
		assert.deepEqual(
			seeded(
				[
					[ 'D', 'was-managed.md' ],
					[ 'D', 'was-seeded.md' ],
				],
				{ previousClasses }
			),
			[ { path: 'was-seeded.md', change: 'removed' } ]
		);
	} );
} );

describe( 'documents that link to changed documents', () => {
	const linking = ( files, documents ) =>
		linkingDocuments( { files }, documents );

	test( 'are found through every kind of relative link', () => {
		const files = { 'docs/operations/ci.md': 'update' };
		for ( const [ path, source ] of [
			[ 'AGENTS.md', '[CI](docs/operations/ci.md)' ],
			[ 'docs/index.md', '[`CI`](operations/ci.md#jobs "Title")' ],
			[ 'docs/a/b.md', '[CI](<../operations/ci.md>)' ],
			[ 'docs/operations/x.md', 'See [CI].\n\n[CI]: ./ci.md#jobs' ],
			[ 'docs/html.md', '<a class="x" href="operations/ci.md">CI</a>' ],
			[ 'docs/encoded.md', '[CI](operations/c%69.md)' ],
		] )
			assert.deepEqual(
				linking( files, { [ path ]: source } ),
				[
					{
						path: 'docs/operations/ci.md',
						status: 'update',
						linkedFrom: [ path ],
					},
				],
				path
			);
	} );

	test( 'are not found through other links', () =>
		assert.deepEqual(
			linking(
				{ 'docs/ci.md': 'update' },
				{
					'a.md': '[CI](https://example.org/docs/ci.md) docs/ci.md',
					'docs/b.md': '[Broken](%E0%A4%A) [Own](#ci) [X](a/ci.md)',
				}
			),
			[]
		) );

	test( 'count only for documents that the upgrade updates or removes', () => {
		const statuses = [
			'update',
			'remove',
			'add',
			'conflict',
			'locally-modified',
			'missing',
			'unchanged',
		];
		const files = Object.fromEntries( [
			...statuses.map( ( status ) => [ `${ status }.md`, status ] ),
			[ 'tool.mjs', 'update' ],
		] );
		const source = Object.keys( files )
			.map( ( path ) => `[x](${ path })` )
			.join( ' ' );
		assert.deepEqual(
			linking( files, { 'b.md': source, 'a.md': source } ),
			[
				{
					path: 'update.md',
					status: 'update',
					linkedFrom: [ 'a.md', 'b.md' ],
				},
				{
					path: 'remove.md',
					status: 'remove',
					linkedFrom: [ 'a.md', 'b.md' ],
				},
			]
		);
	} );

	test( 'do not include dated records', () =>
		assert.deepEqual(
			linking(
				{ 'docs/ci.md': 'update' },
				{ 'docs/audits/2026-12-27.md': '[CI](../ci.md)' }
			),
			[]
		) );
} );

describe( 'review sections', () => {
	const review = ( seededFiles, documents ) =>
		formatReview( {
			seededFiles,
			linkingDocuments: documents,
			repo: 'octocat/base',
			from: 'v1.0.0',
			to: 'v1.1.0',
		} );

	test( 'list the files and link to the comparison', () => {
		const text = review(
			{
				entries: [
					{ path: 'AGENTS.md', change: 'changed' },
					{ path: 'new.md', change: 'added' },
					{ path: 'old.md', change: 'removed' },
				],
			},
			{
				entries: [
					{
						path: 'docs/ci.md',
						status: 'update',
						linkedFrom: [ 'AGENTS.md', 'docs/index.md' ],
					},
					{
						path: 'docs/old.md',
						status: 'remove',
						linkedFrom: [ 'AGENTS.md' ],
					},
				],
			}
		);
		assert.match( text, /^## Seeded files whose template changed$/m );
		assert.match(
			text,
			/https:\/\/github\.com\/octocat\/base\/compare\/v1\.0\.0\.\.\.v1\.1\.0/
		);
		assert.match(
			text,
			/^- `AGENTS\.md`\n- `new\.md` \(new\)\n- `old\.md` \(removed by the base\)$/m
		);
		assert.match(
			text,
			/^## Your documents that link to changed documents$/m
		);
		assert.match(
			text,
			/^- `docs\/ci\.md`: `AGENTS\.md`, `docs\/index\.md`\n- `docs\/old\.md` \(removed by the base\): `AGENTS\.md`$/m
		);
	} );

	test( 'are left out when there is nothing to review', () =>
		assert.equal( review( { entries: [] }, { entries: [] } ), '' ) );

	test( 'say so when a comparison failed', () => {
		const text = review( { error: 'git fetch: no tag' }, { entries: [] } );
		assert.match(
			text,
			/^## Seeded files whose template changed\n\nCould not compare: git fetch: no tag$/
		);
	} );
} );

describe( 'base versions', () => {
	test( 'are ordered by number, not by text', () => {
		assert.ok( compareVersions( 'v0.10.0', 'v0.9.9' ) > 0 );
		assert.ok( compareVersions( 'v1.0.0', 'v0.10.0' ) > 0 );
		assert.equal( compareVersions( 'v1.2.3', 'v1.2.3' ), 0 );
	} );

	test( 'the newest one is found in any order, ignoring other tags', () => {
		assert.equal(
			newestVersion( [ 'v0.9.0', 'nightly', 'v0.10.0', 'v0.2.0' ] ),
			'v0.10.0'
		);
		assert.equal( newestVersion( [ 'nightly' ] ), null );
	} );
} );

test( 'The changelog excerpt covers the versions after the current one', () => {
	const changelog = [
		'# Changelog',
		'## Unreleased\n\n- not yet',
		'## v1.3.0\n\n- too new',
		'## v1.2.0 (2026-12-20)\n\n### Added\n\n- two',
		'## v1.1.0\n\n- one',
		'## v1.0.0\n\n- current',
	].join( '\n\n' );
	assert.equal(
		changelogBetween( changelog, 'v1.0.0', 'v1.2.0' ),
		'## v1.2.0 (2026-12-20)\n\n### Added\n\n- two\n\n## v1.1.0\n\n- one'
	);
} );

test( 'Wrapped Markdown lines are joined, other line breaks stay', () => {
	const markdown = [
		'### Changed',
		'',
		'- A wrapped',
		'  list item.',
		'  - A nested',
		'    item.',
		'1. A numbered',
		'   item.',
		'',
		'A wrapped',
		'paragraph [with a',
		'link](a.md).',
		'',
		'A hard break  ',
		'and a backslash\\',
		'break.',
		'',
		'```bash',
		'git tag -a v1.0.0',
		'git push',
		'```',
		'',
		'| Tag | Reason |',
		'| --- | --- |',
		'> A wrapped',
		'> quote.',
	].join( '\n' );
	assert.equal(
		unwrapMarkdown( markdown ),
		[
			'### Changed',
			'',
			'- A wrapped list item.',
			'  - A nested item.',
			'1. A numbered item.',
			'',
			'A wrapped paragraph [with a link](a.md).',
			'',
			'A hard break  ',
			'and a backslash\\',
			'break.',
			'',
			'```bash',
			'git tag -a v1.0.0',
			'git push',
			'```',
			'',
			'| Tag | Reason |',
			'| --- | --- |',
			'> A wrapped',
			'> quote.',
		].join( '\n' )
	);
} );

describe( 'report', () => {
	const report = ( files, packageJson = [], changelog = '' ) =>
		formatReport( {
			plan: { files, packageJson },
			repo: 'octocat/base',
			from: 'v1.0.0',
			to: 'v1.1.0',
			changelog,
		} );

	test( 'lists every kind of change, conflicts first', () => {
		const text = report(
			{
				'a.yml': 'update',
				'b.yml': 'conflict',
				'c.yml': 'add',
				'd.yml': 'remove',
				'e.yml': 'locally-modified',
				'f.yml': 'missing',
				'g.yml': 'removed-upstream',
				'h.yml': 'handed-over',
				'i.yml': 'unchanged',
			},
			[
				{
					section: 'scripts',
					key: 'build',
					status: 'conflict',
					local: 'mine',
					target: 'theirs',
				},
			]
		);
		for ( const name of 'abcdefgh' )
			assert.match( text, new RegExp( `^- \`${ name }\\.yml\``, 'm' ) );
		assert.doesNotMatch( text, /i\.yml/ );
		assert.ok( text.indexOf( 'b.yml' ) < text.indexOf( 'a.yml' ) );
		assert.match( text, /scripts\.build.*mine.*theirs/ );
	} );

	test( 'says so when nothing conflicts', () =>
		assert.match( report( { 'a.yml': 'update' } ), /No conflicts/ ) );

	test( 'joins wrapped changelog lines, which GitHub would show as breaks', () =>
		assert.match(
			report( {}, [], '## v1.1.0\n\n- A wrapped\n  list item.\n- Next.' ),
			/^- A wrapped list item\.\n- Next\.$/m
		) );

	test( 'points relative changelog links to the base at the target version', () =>
		assert.match(
			report(
				{},
				[],
				'## v1.1.0\n\n[a](docs/a.md#b) [c](https://example.org)'
			),
			/\[a\]\(https:\/\/github\.com\/octocat\/base\/blob\/v1\.1\.0\/docs\/a\.md#b\) \[c\]\(https:\/\/example\.org\)/
		) );
} );

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inspectMarkdown } from './markdown-contract.mjs';
import { loadConfig } from './lib/config.mjs';
import {
	baseMinimum,
	compareVersions,
	pluginMinimum,
} from './lib/platform-minimum.mjs';
import { expectedReadme } from './readme-changelog.mjs';
import { lint } from 'markdownlint/sync';

const root = resolve( dirname( fileURLToPath( import.meta.url ) ), '..' );
const config = loadConfig( root );
const readIfExists = ( path ) =>
	existsSync( join( root, path ) )
		? readFileSync( join( root, path ), 'utf8' )
		: null;
const roots = [ 'docs', '.github' ].map( ( path ) => join( root, path ) );
if ( existsSync( join( root, 'template-docs' ) ) )
	roots.push( join( root, 'template-docs' ) );
// The agent skill exists only in the base repository.
if ( existsSync( join( root, 'skills' ) ) )
	roots.push( join( root, 'skills' ) );
if ( existsSync( join( root, 'template-meta/project' ) ) )
	roots.push( join( root, 'template-meta/project' ) );
const errors = [];
const rootFiles = (
	config.docsRootFiles ?? [
		'AGENTS.md',
		'CHANGELOG.md',
		'README.md',
		'SECURITY.md',
		'THIRD_PARTY_NOTICES.md',
	]
).map( ( path ) => join( root, path ) );
const missingRootFiles = rootFiles.filter( ( path ) => ! existsSync( path ) );
const rootFilesSource = config.docsRootFiles
	? 'plugin.config.json docsRootFiles'
	: 'plugin.config.json docsRootFiles (not set, default list)';
for ( const path of missingRootFiles )
	errors.push(
		`${ rootFilesSource }: ${ relative( root, path ) } does not exist`
	);
const files = rootFiles.filter( ( path ) => existsSync( path ) );

function collectMarkdown( path ) {
	if ( ! existsSync( path ) ) {
		return;
	}
	if ( statSync( path ).isDirectory() ) {
		for ( const entry of readdirSync( path ) ) {
			collectMarkdown( join( path, entry ) );
		}
		return;
	}
	if ( extname( path ) === '.md' ) {
		files.push( path );
	}
}

for ( const path of roots ) {
	collectMarkdown( path );
}

// Documentation scope markers: base-scope files describe wp-plugin-base itself
// (template-docs/, root README/AGENTS/CHANGELOG in the base repo), project-scope files
// are the skeleton derived plugins inherit.
const isBaseRepo = existsSync( join( root, 'template-docs' ) );
const expectedScope = ( file ) => {
	const rel = relative( root, file );
	if ( rel.startsWith( `template-docs${ sep }` ) ) return 'base';
	if (
		rel.startsWith( `docs${ sep }` ) ||
		rel.startsWith( `template-meta${ sep }project${ sep }` )
	)
		return 'project';
	if ( [ 'AGENTS.md', 'CHANGELOG.md', 'README.md' ].includes( rel ) )
		return isBaseRepo ? 'base' : 'project';
	return null;
};

for ( const file of files ) {
	const scope = expectedScope( file );
	if ( ! scope ) continue;
	const head = readFileSync( file, 'utf8' ).slice( 0, 200 );
	const marker = head.match( /^---\n[\s\S]*?scope:\s*(\w+)/ )?.[ 1 ];
	if ( marker !== scope )
		errors.push(
			`${ relative( root, file ) }: expected frontmatter scope: ${ scope }, found ${ marker ?? 'none' }`
		);
}

const markdownErrors = lint( {
	files,
	config: JSON.parse(
		readFileSync( join( root, '.markdownlint.json' ), 'utf8' )
	),
} );
for ( const [ file, violations ] of Object.entries( markdownErrors ) ) {
	for ( const violation of violations ) {
		errors.push(
			`${ relative( root, file ) }:${ violation.lineNumber }: ${ violation.ruleNames.join( '/' ) } ${ violation.errorDetail ?? '' }`
		);
	}
}
const anchorsByFile = new Map();
const stableIds = new Map();

const linksByFile = new Map();

// Skeleton files under template-meta/project/ land at the project root after
// init, so their relative links resolve from the root, not their template path.
const linkBaseDir = ( file ) => {
	const rel = relative( root, file );
	if ( rel.startsWith( `template-meta${ sep }project${ sep }` ) ) return root;
	return dirname( file );
};

for ( const file of files ) {
	const source = readFileSync( file, 'utf8' );
	const { anchors, explicitIds, links } = inspectMarkdown( source );
	if ( explicitIds.length !== new Set( explicitIds ).size )
		errors.push( `${ relative( root, file ) }: duplicate explicit ID` );
	anchorsByFile.set( file, anchors );
	linksByFile.set( file, links );

	for ( const anchor of anchors ) {
		if (
			! /^(?:rm|idea|fr|man|nfr(?:-priv|-a11y)?)-\d{3}$/.test( anchor )
		) {
			continue;
		}
		if ( stableIds.has( anchor ) ) {
			errors.push(
				`Duplicate stable ID ${ anchor }: ${ relative( root, stableIds.get( anchor ) ) } and ${ relative( root, file ) }`
			);
		} else {
			stableIds.set( anchor, file );
		}
	}
}

for ( const file of files ) {
	for ( const rawTarget of linksByFile.get( file ) ) {
		if ( /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test( rawTarget ) ) {
			continue;
		}
		const [ rawPath, rawFragment = '' ] = rawTarget.split( '#', 2 );
		const target = rawPath
			? resolve( linkBaseDir( file ), decodeURI( rawPath ) )
			: file;
		if ( ! existsSync( target ) ) {
			errors.push(
				`${ relative( root, file ) }: missing ${ rawTarget }`
			);
			continue;
		}
		if (
			! rawFragment ||
			statSync( target ).isDirectory() ||
			extname( target ) !== '.md'
		) {
			continue;
		}
		const anchor = decodeURIComponent( rawFragment );
		if ( ! anchorsByFile.get( target )?.has( anchor ) ) {
			errors.push(
				`${ relative( root, file ) }: missing anchor ${ rawTarget }`
			);
		}
	}
}

// A link to one release goes stale with the next one. The rule is in
// docs/operations/releases.md#links-to-releases.
const releasesUrl = `https://github.com/${ config.repo }/releases`;
const releaseLink = new RegExp(
	`${ releasesUrl.replaceAll( '.', '\\.' ) }/(?:tag|download)/(v\\d[^\\s/)>"'\\]]*)`,
	'gi'
);
let fenced = false;
for ( const [ index, line ] of ( readIfExists( 'README.md' ) ?? '' )
	.split( '\n' )
	.entries() ) {
	if ( /^\s*(?:```|~~~)/.test( line ) ) fenced = ! fenced;
	if ( fenced ) continue;
	for ( const [ , version ] of line.matchAll( releaseLink ) )
		errors.push(
			`README.md:${ index + 1 }: links to release ${ version }; link to ${ releasesUrl } instead, which does not go stale`
		);
}

const traceabilitySource = readIfExists( 'docs/traceability.md' );
if ( traceabilitySource ) {
	for ( const stableId of stableIds.keys() ) {
		if (
			/^(?:rm|idea)-\d{3}$/.test( stableId ) &&
			! traceabilitySource.includes( `#${ stableId })` )
		) {
			errors.push(
				`Traceability index does not reference ${ stableId }`
			);
		}
	}
}
const adrNumbers = new Set();
const overviewSource = readIfExists( 'docs/architecture/overview.md' ) ?? '';
const decisionsDir = join( root, 'docs/architecture/decisions' );
for ( const name of existsSync( decisionsDir )
	? readdirSync( decisionsDir )
	: [] ) {
	const number = name.match( /^(\d{4})-.+\.md$/ )?.[ 1 ];
	if ( ! number ) continue;
	if ( adrNumbers.has( number ) )
		errors.push( `Invalid or duplicate ADR number: ${ name }` );
	adrNumbers.add( number );
	if ( ! overviewSource.includes( `decisions/${ name })` ) )
		errors.push( `Architecture overview does not reference ${ name }` );
}

const coverageSource = readIfExists( 'docs/testing/coverage.md' );
if ( coverageSource ) {
	for ( const stableId of stableIds.keys() ) {
		if ( /^(?:fr|nfr(?:-priv|-a11y)?)-\d{3}$/.test( stableId ) ) {
			if ( ! coverageSource.includes( `#${ stableId })` ) ) {
				errors.push(
					`Coverage matrix does not reference ${ stableId }`
				);
			}
		}
		if ( /^man-\d{3}$/.test( stableId ) ) {
			if (
				! coverageSource.includes(
					`manual-acceptance.md#${ stableId }`
				)
			) {
				errors.push(
					`Coverage matrix does not reference ${ stableId }`
				);
			}
		}
	}
}

const versionMatrix = readFileSync(
	join( root, 'docs/development/versions.md' ),
	'utf8'
);

function matrixValue( label ) {
	const escapedLabel = label.replace( /[.*+?^${}()|[\]\\]/g, '\\$&' );
	return versionMatrix.match(
		new RegExp( '^\\| ' + escapedLabel + ' \\| `([^`]+)` \\|', 'm' )
	)?.[ 1 ];
}

// Compares the version matrix row `label`, if given, and each reference with
// the value of `source`. A message names both places and does not say which
// one is right: after a base upgrade the plugin's own files are usually the
// stale ones.
function checkVersion( label, source, expected, references ) {
	const disagrees = ( name, value ) =>
		`${ name }: ${ value ?? 'no value' }, but ${ source }: ${
			expected ?? 'no value'
		}`;
	const documented = label && matrixValue( label );
	if ( label && documented !== expected ) {
		errors.push(
			disagrees( `docs/development/versions.md, ${ label }`, documented )
		);
	}
	for ( const [ name, value ] of references ) {
		if ( value !== expected ) errors.push( disagrees( name, value ) );
	}
}

function capture( source, pattern ) {
	return source.match( pattern )?.[ 1 ];
}

function minimum( versionRange ) {
	return versionRange?.replace( /^[<>=~^\s]+/, '' );
}

const packageJson = JSON.parse(
	readFileSync( join( root, 'package.json' ), 'utf8' )
);
const composerJson = JSON.parse(
	readFileSync( join( root, 'composer.json' ), 'utf8' )
);
const wpEnv = JSON.parse(
	readFileSync( join( root, '.wp-env.json' ), 'utf8' )
);
const wpEnvTest = JSON.parse(
	readFileSync( join( root, '.wp-env.test.json' ), 'utf8' )
);
const ciWorkflow = readFileSync(
	join( root, '.github/workflows/ci.yml' ),
	'utf8'
);
const releaseWorkflow = readFileSync(
	join( root, '.github/workflows/release.yml' ),
	'utf8'
);
// Only in wp-plugin-base itself; init removes it.
const baseReleaseWorkflow = readIfExists(
	'.github/workflows/base-release.yml'
);
const composerScript = readFileSync(
	join( root, 'scripts/composer.sh' ),
	'utf8'
);
const i18nScript = readFileSync( join( root, 'scripts/i18n.sh' ), 'utf8' );
const declared = pluginMinimum( root );
const base = baseMinimum( root );
const pluginHeader = readFileSync(
	join( root, config.mainFile ?? `${ config.slug }.php` ),
	'utf8'
);
const pluginReadme = readFileSync( join( root, 'readme.txt' ), 'utf8' );

// CHANGELOG.md is the only source of the changelog; readme.txt shows the
// release of its Stable tag (scripts/readme-changelog.mjs).
try {
	const changelog = expectedReadme( root );
	if ( changelog.readme !== changelog.expected ) {
		errors.push(
			`readme.txt (== Changelog ==) differs from CHANGELOG.md (## ${ changelog.version }); run npm run changelog:readme`
		);
	}
} catch ( error ) {
	if ( ! missingRootFiles.includes( error.path ) )
		errors.push( error.message );
}
const qualityRequirements = readIfExists( 'docs/requirements/quality.md' );

// A plugin declares its own minimum, at or above the base's minimum in the
// managed .wp-env.minimum.json; the minimum lane runs the plugin's.
function checkAtLeast( source, value, baseSource, baseValue ) {
	if ( ! value || ! baseValue || compareVersions( value, baseValue ) < 0 ) {
		errors.push(
			`${ source }: ${ value ?? 'no value' } is below the base minimum, ${ baseSource }: ${ baseValue ?? 'no value' }`
		);
	}
}

const wordpressMinimum = declared.wordpress;
const wordpressChecks = [
	[
		'readme.txt (Requires at least)',
		capture( pluginReadme, /Requires at least:\s*(\S+)/ ),
	],
];
if ( qualityRequirements ) {
	wordpressChecks.push( [
		'docs/requirements/quality.md (NFR-001)',
		capture(
			qualityRequirements,
			/minimum platform is WordPress ([\d.]+)/
		),
	] );
}
checkVersion(
	null,
	'the plugin header (Requires at least)',
	wordpressMinimum,
	wordpressChecks
);
checkVersion(
	'Base WordPress minimum',
	'.wp-env.minimum.json (core)',
	base.wordpress,
	[]
);
checkAtLeast(
	'the plugin header (Requires at least)',
	wordpressMinimum,
	'.wp-env.minimum.json (core)',
	base.wordpress
);

const phpMinimum = declared.php;
const phpChecks = [
	[
		'composer.json (config.platform.php)',
		minimum( composerJson.config.platform.php )
			.split( '.' )
			.slice( 0, 2 )
			.join( '.' ),
	],
	[
		'the plugin header (Requires PHP)',
		capture( pluginHeader, /Requires PHP:\s*([^\s*]+)/ ),
	],
	[
		'readme.txt (Requires PHP)',
		capture( pluginReadme, /Requires PHP:\s*(\S+)/ ),
	],
];
if ( qualityRequirements ) {
	phpChecks.push( [
		'docs/requirements/quality.md (NFR-001)',
		capture(
			qualityRequirements,
			/minimum platform is WordPress [\d.]+ and PHP (\d+\.\d+)/
		),
	] );
}
checkVersion( null, 'composer.json (require.php)', phpMinimum, phpChecks );
checkVersion(
	'Base PHP minimum',
	'.wp-env.minimum.json (phpVersion)',
	base.php,
	[]
);
checkAtLeast(
	'composer.json (require.php)',
	phpMinimum,
	'.wp-env.minimum.json (phpVersion)',
	base.php
);

const nodeMinimum = minimum( packageJson.engines.node );
checkVersion(
	'Node.js minimum and CI selection',
	'package.json (engines.node)',
	nodeMinimum,
	[
		[
			'.github/workflows/ci.yml (NODE_VERSION)',
			capture( ciWorkflow, /NODE_VERSION:\s*'([^']+)'/ ),
		],
		[
			'.github/workflows/release.yml (NODE_VERSION)',
			capture( releaseWorkflow, /NODE_VERSION:\s*'([^']+)'/ ),
		],
		...( baseReleaseWorkflow
			? [
					[
						'.github/workflows/base-release.yml (NODE_VERSION)',
						capture(
							baseReleaseWorkflow,
							/NODE_VERSION:\s*'([^']+)'/
						),
					],
				]
			: [] ),
	]
);

checkVersion(
	'npm minimum',
	'package.json (engines.npm)',
	minimum( packageJson.engines.npm ),
	[]
);

const composerVersion = capture(
	composerScript,
	/COMPOSER_IMAGE='composer:([^']+)'/
);
const composerFixtureReferences = [
	'tests/accessibility/player.pw.js',
	'tests/responsive/layout.pw.js',
]
	.filter( ( path ) => existsSync( join( root, path ) ) )
	.flatMap( ( path ) =>
		[
			...readFileSync( join( root, path ), 'utf8' ).matchAll(
				/composer:([\d.]+)/g
			),
		].map( ( match, index ) => [
			`${ path }, Composer reference ${ index + 1 }`,
			match[ 1 ],
		] )
	);
checkVersion(
	'Composer',
	'scripts/composer.sh (COMPOSER_IMAGE)',
	composerVersion,
	[
		[
			'.github/workflows/ci.yml (tools)',
			capture( ciWorkflow, /tools:\s*composer:(\S+)/ ),
		],
		...composerFixtureReferences,
	]
);

checkVersion(
	'WP-CLI for translation catalogs',
	'scripts/i18n.sh (WP_CLI_IMAGE)',
	capture( i18nScript, /WP_CLI_IMAGE='wordpress:cli-([\d.]+)-php/ ),
	[]
);

checkVersion( 'Daily PHP', '.wp-env.json (phpVersion)', wpEnv.phpVersion, [] );
// The complete gate must test the release that readme.txt declares as tested.
checkVersion(
	'Integration WordPress',
	'.wp-env.test.json (core)',
	capture( wpEnvTest.core, /#([\d.]+)-branch$/ ),
	[
		[
			'readme.txt (Tested up to)',
			capture( pluginReadme, /Tested up to:\s*([\d.]+)/ ),
		],
	]
);
checkVersion(
	'Integration PHP',
	'.wp-env.test.json (phpVersion)',
	wpEnvTest.phpVersion,
	[]
);
const phpMatrix = capture( ciWorkflow, /php:\s*\[([^\]]+)\]/ )
	?.match( /['"]([^'"]+)['"]/g )
	?.map( ( value ) => value.slice( 1, -1 ) )
	.join( ', ' );
checkVersion(
	'CI PHP matrix',
	'.github/workflows/ci.yml (php)',
	phpMatrix,
	[]
);

const ciRunners = [
	...ciWorkflow.matchAll( /^\s*runs-on:\s*(\S+)/gm ),
	...releaseWorkflow.matchAll( /^\s*runs-on:\s*(\S+)/gm ),
	...( baseReleaseWorkflow ?? '' ).matchAll( /^\s*runs-on:\s*(\S+)/gm ),
].map( ( match ) => match[ 1 ] );
const githubRunner = ciRunners[ 0 ];
checkVersion(
	'GitHub runner',
	'the first runs-on of .github/workflows/ci.yml',
	githubRunner,
	ciRunners.map( ( runner, index ) => [
		`workflow runner ${ index + 1 }`,
		runner,
	] )
);

if ( wpEnv.core !== null ) {
	errors.push(
		'.wp-env.json: Daily WordPress must select the current release'
	);
}

if ( errors.length > 0 ) {
	console.error( errors.join( '\n' ) );
	process.exitCode = 1;
} else {
	console.log(
		`Documentation check passed (${ files.length } Markdown files, ${ stableIds.size } stable IDs).`
	);
}

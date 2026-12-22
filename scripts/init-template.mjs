#!/usr/bin/env node
/**
 * Turns a fresh copy of wp-plugin-base into a plugin:
 * 1. checks all values against template-meta/plugin.config.schema.json,
 * 2. writes plugin.config.json and the package manifests,
 * 3. replaces {{PLACEHOLDER}} tokens in all text files,
 * 4. renames the bootstrap file and the translation catalogs,
 * 5. moves template-meta/project/ to the project root,
 * 6. writes template-meta/base-lock.json for audit and upgrade,
 * 7. removes the base-only files listed in template-meta/file-classes.json.
 *
 * Nothing is written when a value is invalid.
 *
 * Usage:
 *   node scripts/init-template.mjs --name "My Plugin" --slug my-plugin \
 *     --author octocat --repo octocat/my-plugin [--license GPL-2.0-or-later] \
 *     [--text-domain my-plugin] [--namespace MY_PLUGIN] [--prefix my_plugin]
 */
import { createHash } from 'node:crypto';
import {
	existsSync,
	readdirSync,
	readFileSync,
	renameSync,
	rmSync,
	writeFileSync,
} from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { composerContentHash } from './lib/composer-hash.mjs';
import { initOptions } from './lib/config.mjs';
import { readFileClasses } from './lib/file-classes.mjs';

const root = resolve( dirname( fileURLToPath( import.meta.url ) ), '..' );
const at = ( path ) => join( root, path );
const readText = ( path ) => readFileSync( at( path ), 'utf8' );
const readJson = ( path ) => JSON.parse( readText( path ) );
const writeJson = ( path, value ) =>
	writeFileSync( at( path ), JSON.stringify( value, null, '\t' ) + '\n' );

// Idempotency guard: derived projects have no template-docs directory, so a
// repeated run (e.g. from CI or a local gate) must not touch anything.
if ( ! existsSync( at( 'template-docs' ) ) ) {
	console.log( 'Already initialized — nothing to do.' );
	process.exit( 0 );
}

function fail( messages ) {
	console.error( messages.join( '\n' ) );
	process.exit( 1 );
}

function readValues() {
	let options;
	try {
		options = parseArgs( {
			options: Object.fromEntries(
				Object.values( initOptions ).map( ( name ) => [
					name,
					{ type: 'string' },
				] )
			),
		} ).values;
	} catch ( error ) {
		fail( [ error.message ] );
	}
	const slug = options.slug ?? '';
	const prefix = options.prefix ?? slug.replaceAll( '-', '_' );
	const values = {
		name: options.name ?? slug,
		slug,
		textDomain: options[ 'text-domain' ] ?? slug,
		// One prefix for constants and functions: Plugin Check guesses the
		// prefix from the declared names and ignores one that occurs once.
		namespace: options.namespace ?? prefix.toUpperCase(),
		prefix,
		author: options.author ?? '',
		repo: options.repo ?? '',
		license: options.license ?? 'GPL-2.0-or-later',
	};
	const { properties } = readJson(
		'template-meta/plugin.config.schema.json'
	);
	const errors = Object.entries( values )
		.filter(
			( [ key, value ] ) =>
				! new RegExp( properties[ key ].pattern, 'u' ).test( value )
		)
		.map(
			( [ key, value ] ) =>
				`Missing or invalid --${ initOptions[ key ] } ${ JSON.stringify( value ) }: ${ properties[ key ].description }`
		);
	if ( errors.length ) fail( errors );
	return values;
}

const values = readValues();
const { name, slug, textDomain, repo, license } = values;
const base = readJson( 'template-meta/base.json' );
const fileClasses = readFileClasses( root );

// Like Prettier, which keeps a list on one line if it fits into 80 columns. The
// project must be formatted before its dependencies are installed.
function formatConfig( config ) {
	const lines = Object.entries( config ).map( ( [ key, value ] ) => {
		const start = `\t${ JSON.stringify( key ) }: `;
		if ( Array.isArray( value ) ) {
			const list = `[ ${ value.map( ( item ) => JSON.stringify( item ) ).join( ', ' ) } ]`;
			// A tab is four columns wide; the last column is for the comma.
			if ( start.length + 3 + list.length + 1 <= 80 ) return start + list;
		}
		return (
			start +
			JSON.stringify( value, null, '\t' ).replaceAll( '\n', '\n\t' )
		);
	} );
	return `{\n${ lines.join( ',\n' ) }\n}\n`;
}

// Write the concrete plugin configuration (the template ships example values).
writeFileSync(
	at( 'plugin.config.json' ),
	formatConfig( {
		$schema: './template-meta/plugin.config.schema.json',
		...values,
		mainFile: `${ slug }.php`,
		readme: 'readme.txt',
		blockName: `${ slug }/example`,
		i18nUseMap: {
			'src/edit.jsx': 'build/index.js',
			'src/index.js': 'build/index.js',
			'src/view.js': 'build/view.js',
		},
		packageFiles: [
			`${ slug }.php`,
			'readme.txt',
			'LICENSE',
			'THIRD_PARTY_NOTICES.md',
			'CHANGELOG.md',
		],
		packageDirs: [ 'build', 'includes', 'languages' ],
		requiredPackageEntries: [
			'build/block.json',
			'build/render.php',
			'build/index.js',
			'build/index.asset.php',
			'build/index.css',
			'build/view.js',
			'build/view.asset.php',
			'build/style-index.css',
		],
		docsRootFiles: [
			'AGENTS.md',
			'CHANGELOG.md',
			'README.md',
			'SECURITY.md',
			'THIRD_PARTY_NOTICES.md',
		],
	} )
);

// Name the plugin in the package manifests.
const description = `${ name } — built on ${ base.repo.split( '/' )[ 1 ] }.`;
writeJson( 'package.json', {
	...readJson( 'package.json' ),
	name: slug,
	description,
	license,
} );
writeJson( 'composer.json', {
	...readJson( 'composer.json' ),
	name: `${ repo.split( '/' )[ 0 ].toLowerCase() }/${ slug }`,
	description,
	license,
} );
// The renamed package invalidates the content-hash of composer.lock. Replace
// only that line, so the file keeps Composer's formatting.
if ( existsSync( at( 'composer.lock' ) ) ) {
	writeFileSync(
		at( 'composer.lock' ),
		readText( 'composer.lock' ).replace(
			/("content-hash": ")[0-9a-f]+"/,
			`$1${ composerContentHash( readJson( 'composer.json' ) ) }"`
		)
	);
}
const lockfile = readJson( 'package-lock.json' );
lockfile.name = slug;
Object.assign( lockfile.packages[ '' ], { name: slug, license } );
writeJson( 'package-lock.json', lockfile );

const escapeJson = ( value ) => JSON.stringify( value ).slice( 1, -1 );

// Rename the shipped language catalogs to the new text domain. Their strings
// still name the example plugin until `npm run i18n:generate`.
for ( const entry of readdirSync( at( 'languages' ) ) ) {
	const path = join( 'languages', entry );
	// Binary catalogs (.mo) must stay byte-identical; only rename them.
	if ( extname( entry ) !== '.mo' )
		writeFileSync(
			at( path ),
			readText( path )
				.replace(
					'Project-Id-Version: Example Plugin',
					// PO strings use the same escapes as JSON.
					() => `Project-Id-Version: ${ escapeJson( name ) }`
				)
				.replaceAll( 'quasipapa/example-plugin', () => repo )
				.replaceAll( 'example-plugin', textDomain )
		);
	renameSync(
		at( path ),
		at( path.replace( 'example-plugin', textDomain ) )
	);
}

const tokens = {
	NAME: name,
	SLUG: slug,
	TEXT_DOMAIN: textDomain,
	NAMESPACE: values.namespace,
	PREFIX: values.prefix,
	AUTHOR: values.author,
	REPO: repo,
	LICENSE: license,
};
const tokenPattern = new RegExp(
	`\\{\\{(${ Object.keys( tokens ).join( '|' ) })\\}\\}`,
	'g'
);
const xmlEntities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escapeXml = ( value ) =>
	value.replace( /[&<>"]/g, ( character ) => xmlEntities[ character ] );

function escapeFor( path ) {
	if ( path.endsWith( '.json' ) ) return escapeJson;
	if ( path.endsWith( '.xml.dist' ) ) return escapeXml;
	return ( value ) => value;
}

const skipDirs = new Set( [
	'.git',
	'node_modules',
	'vendor',
	'build',
	'dist',
	'languages',
] );
const binaryExtensions = new Set( [
	'.png',
	'.jpg',
	'.jpeg',
	'.gif',
	'.webp',
	'.zip',
	'.ico',
] );

function* walk( dir ) {
	for ( const entry of readdirSync( at( dir ), { withFileTypes: true } ) ) {
		const path = join( dir, entry.name );
		if ( entry.isDirectory() ) {
			if ( ! skipDirs.has( entry.name ) ) yield* walk( path );
		} else if (
			entry.isFile() &&
			! binaryExtensions.has( extname( path ) )
		) {
			yield path;
		}
	}
}

let replaced = 0;
for ( const path of walk( '.' ) ) {
	const content = readText( path );
	const escape = escapeFor( path );
	const next = content.replace( tokenPattern, ( _, key ) =>
		escape( tokens[ key ] )
	);
	if ( next === content ) continue;
	writeFileSync( at( path ), next );
	replaced++;
}

renameSync( at( 'plugin-main.php' ), at( `${ slug }.php` ) );

// Project-scope root files replace the base-scope ones.
const projectFiles = readdirSync( at( 'template-meta/project' ) );
for ( const file of projectFiles )
	renameSync( at( join( 'template-meta/project', file ) ), at( file ) );
rmSync( at( 'template-meta/project' ), { recursive: true } );

// Write the base lock for audit/upgrade. Managed files keep their path.
const { scripts, devDependencies, overrides, engines } =
	readJson( 'package.json' );
writeJson( 'template-meta/base-lock.json', {
	baseRepo: base.repo,
	baseVersion: base.version,
	managedFiles: Object.fromEntries(
		fileClasses.managed.map( ( path ) => [
			path,
			createHash( 'sha256' )
				.update( readFileSync( at( path ) ) )
				.digest( 'hex' ),
		] )
	),
	packageJson: { scripts, devDependencies, overrides, engines },
} );

// Last, because the guard at the top relies on template-docs/.
for ( const path of fileClasses.baseOnly )
	if ( ! projectFiles.includes( path ) )
		rmSync( at( path ), { recursive: true } );

console.log(
	`Initialized ${ name } (${ slug }) from ${ base.repo } ${ base.version }: ` +
		`${ replaced } files templated, ${ fileClasses.managed.length } managed files locked.`
);

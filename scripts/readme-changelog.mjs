#!/usr/bin/env node
/**
 * Writes the release of readme.txt's Stable tag from CHANGELOG.md into the
 * `== Changelog ==` section of readme.txt, in the WordPress readme format.
 * CHANGELOG.md is the only source; its format is described in
 * docs/operations/releases.md#changelog. Entries under `### For developers`
 * stay out of readme.txt. check-docs.mjs fails when the section differs.
 *
 *   node scripts/readme-changelog.mjs   (npm run changelog:readme)
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadConfig, moduleRoot } from './lib/config.mjs';

const DEVELOPERS = '### For developers';

/**
 * The entries of one release for users, as lines of a Markdown list.
 *
 * @param {string} changelog Content of CHANGELOG.md.
 * @param {string} version   Version of the release.
 */
export function releaseNotes( changelog, version ) {
	const lines = changelog.split( '\n' );
	const start = lines.findIndex(
		( line ) =>
			line === `## ${ version }` || line.startsWith( `## ${ version } ` )
	);
	if ( start < 0 ) {
		throw new Error(
			`CHANGELOG.md has no section "## ${ version }" for the Stable tag of readme.txt`
		);
	}
	let end = lines.findIndex(
		( line, index ) => index > start && line.startsWith( '## ' )
	);
	if ( end < 0 ) end = lines.length;
	const entries = [];
	let developers = false;
	for ( const line of lines.slice( start + 1, end ) ) {
		if ( line.startsWith( '#' ) ) {
			if ( line.trim() !== DEVELOPERS ) {
				throw new Error(
					`CHANGELOG.md, ## ${ version }: "${ line }" is not allowed; a release has list items and only "${ DEVELOPERS }"`
				);
			}
			developers = true;
		} else if ( ! developers ) {
			if (
				line &&
				! line.startsWith( '- ' ) &&
				! line.startsWith( '  ' )
			) {
				throw new Error(
					`CHANGELOG.md, ## ${ version }: "${ line }" is not a list item`
				);
			}
			entries.push( line );
		}
	}
	return {
		entries: entries.join( '\n' ).trim().split( '\n' ).filter( Boolean ),
		older: lines.slice( end ).some( ( line ) => /^## \d/.test( line ) ),
	};
}

/**
 * The `== Changelog ==` section of readme.txt for one release.
 *
 * @param {string} changelog Content of CHANGELOG.md.
 * @param {string} version   Version of the release.
 */
export function readmeChangelog( changelog, version ) {
	const { entries, older } = releaseNotes( changelog, version );
	const items = entries.length
		? entries.map( ( line ) => line.replace( /^- /, '* ' ) )
		: [ '* No changes for users.' ];
	return [
		'== Changelog ==',
		'',
		`= ${ version } =`,
		'',
		...items,
		...( older
			? [ '', 'Older releases are listed in CHANGELOG.md.' ]
			: [] ),
		'',
	].join( '\n' );
}

/**
 * readme.txt with `section` in place of its `== Changelog ==` section. A
 * missing section goes before `== Upgrade Notice ==`, or to the end.
 *
 * @param {string} readme  Content of readme.txt.
 * @param {string} section The new section, ending with a newline.
 */
export function replaceChangelogSection( readme, section ) {
	const lines = readme.replace( /\n+$/, '' ).split( '\n' );
	const heading = ( name ) => lines.indexOf( `== ${ name } ==` );
	let start = heading( 'Changelog' );
	let end;
	if ( start >= 0 ) {
		end = lines.findIndex(
			( line, index ) => index > start && /^== .+ ==$/.test( line )
		);
	} else {
		start = heading( 'Upgrade Notice' );
		end = start;
	}
	if ( start < 0 ) return `${ lines.join( '\n' ) }\n\n${ section }`;
	const before = lines.slice( 0, start ).join( '\n' ).replace( /\n+$/, '' );
	if ( end < 0 ) return `${ before }\n\n${ section }`;
	return `${ before }\n\n${ section }\n${ lines.slice( end ).join( '\n' ) }\n`;
}

/**
 * Paths of CHANGELOG.md and readme.txt. In wp-plugin-base itself, the root
 * CHANGELOG.md is the base's own; the plugin's is in template-meta/project/.
 *
 * @param {string} root Project root.
 */
export function changelogPaths( root = moduleRoot ) {
	const seeded = resolve( root, 'template-meta/project/CHANGELOG.md' );
	return {
		changelog: existsSync( seeded )
			? seeded
			: resolve( root, 'CHANGELOG.md' ),
		readme: resolve( root, loadConfig( root ).readme ?? 'readme.txt' ),
	};
}

/**
 * readme.txt as it must be: with the changelog of its Stable tag.
 *
 * @param {string} root Project root.
 */
export function expectedReadme( root = moduleRoot ) {
	const paths = changelogPaths( root );
	const readme = readFileSync( paths.readme, 'utf8' );
	const version = readme.match( /^Stable tag:\s*(\S+)/m )?.[ 1 ];
	if ( ! version ) throw new Error( 'readme.txt has no Stable tag' );
	return {
		readme,
		version,
		expected: replaceChangelogSection(
			readme,
			readmeChangelog( readFileSync( paths.changelog, 'utf8' ), version )
		),
	};
}

if (
	process.argv[ 1 ] &&
	import.meta.url === pathToFileURL( process.argv[ 1 ] ).href
) {
	try {
		const { readme, expected } = expectedReadme();
		const path = changelogPaths().readme;
		if ( readme === expected ) {
			console.log( `${ path } is up to date.` );
		} else {
			writeFileSync( path, expected );
			console.log( `Wrote the changelog into ${ path }.` );
		}
	} catch ( error ) {
		console.error( error.message );
		process.exitCode = 1;
	}
}

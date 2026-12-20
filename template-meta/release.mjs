#!/usr/bin/env node
/**
 * Checks a release tag of wp-plugin-base and prepares its GitHub release.
 * Used by .github/workflows/base-release.yml; init removes it with the other
 * base-only files.
 *
 * Usage: node template-meta/release.mjs <tag> <notes-file>
 *
 * Writes the changelog section of the tag to <notes-file>, and `prerelease`
 * and `title` to GITHUB_OUTPUT if that is set. Ends with exit code 1 if the tag
 * does not match template-meta/base.json and CHANGELOG.md.
 */
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { unwrapMarkdown } from '../scripts/lib/upgrade-plan.mjs';

/**
 * Returns the body of a `## <heading>` section of the changelog.
 *
 * @param {string} changelog Content of CHANGELOG.md.
 * @param {string} heading   Heading text, for example `v0.2.0`.
 * @return {string} Section without heading and surrounding blank lines; empty
 *                  if the section is missing or empty.
 */
export function changelogSection( changelog, heading ) {
	const sections = changelog.split( /^## /m ).slice( 1 );
	const section = sections.find(
		( text ) => text.split( '\n' )[ 0 ].trim() === heading
	);
	const body = section?.slice( section.indexOf( '\n' ) + 1 ).trim() ?? '';
	return body ? body + '\n' : '';
}

/**
 * Checks a release tag of the base.
 *
 * @param {Object} release
 * @param {string} release.tag       Tag to publish, `vMAJOR.MINOR.PATCH`.
 * @param {Object} release.base      Content of template-meta/base.json.
 * @param {string} release.changelog Content of CHANGELOG.md.
 * @return {{prerelease: boolean, title: string, notes: string}} The release;
 *                                                            links in the notes
 *                                                            point to the tag.
 * @throws {Error} If the tag does not match the base version or the changelog.
 */
export function checkRelease( { tag, base, changelog } ) {
	if ( ! /^v\d+\.\d+\.\d+$/.test( tag ) )
		throw new Error( `"${ tag }" is not a version tag like v1.2.3.` );
	if ( base.version !== tag )
		throw new Error(
			`template-meta/base.json names ${ base.version }, not ${ tag }. ` +
				'The release pull request raises it.'
		);
	const notes = changelogSection( changelog, tag );
	if ( ! notes )
		throw new Error(
			`CHANGELOG.md has no "## ${ tag }" section with entries.`
		);
	if ( changelogSection( changelog, 'Unreleased' ) )
		throw new Error(
			`CHANGELOG.md has entries under "## Unreleased". Move them to "## ${ tag }".`
		);
	// 0.x releases are alpha versions (ADR 0006).
	const prerelease = tag.startsWith( 'v0.' );
	return {
		prerelease,
		title: prerelease ? `${ tag } Alpha` : tag,
		// GitHub shows every line break, and links relative to the repository root
		// would break on the release page.
		notes: unwrapMarkdown( notes ).replace(
			/\]\((?![a-z][a-z0-9+.-]*:|#|\/)([^)\s]+)\)/gi,
			( _, path ) =>
				`](https://github.com/${ base.repo }/blob/${ tag }/${ path })`
		),
	};
}

if (
	process.argv[ 1 ] &&
	import.meta.url === pathToFileURL( process.argv[ 1 ] ).href
) {
	const root = resolve( dirname( fileURLToPath( import.meta.url ) ), '..' );
	const read = ( path ) => readFileSync( join( root, path ), 'utf8' );
	const [ tag = '', notesFile ] = process.argv.slice( 2 );
	try {
		if ( ! notesFile )
			throw new Error( 'Usage: release.mjs <tag> <notes-file>' );
		const { prerelease, title, notes } = checkRelease( {
			tag,
			base: JSON.parse( read( 'template-meta/base.json' ) ),
			changelog: read( 'CHANGELOG.md' ),
		} );
		writeFileSync( notesFile, notes );
		if ( process.env.GITHUB_OUTPUT )
			appendFileSync(
				process.env.GITHUB_OUTPUT,
				`prerelease=${ prerelease }\ntitle=${ title }\n`
			);
		console.log(
			`Release ${ tag }: prerelease=${ prerelease }, title="${ title }"`
		);
	} catch ( error ) {
		console.error( error.message );
		process.exitCode = 1;
	}
}

/**
 * Decides what a base release changes in a plugin. Everything here works on
 * values only: no files, no network. Audit and upgrade share it.
 */
import { posix } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { classesOf } from './file-classes.mjs';

/**
 * Compares the three states of one entry; undefined means absent.
 *
 * @param {*} lock   State the base delivered at the current version.
 * @param {*} local  State in the plugin.
 * @param {*} target State the base delivers at the target version.
 * @return {string|undefined} Status; undefined if the entry is gone everywhere.
 */
function compare( lock, local, target ) {
	if ( local === undefined && target === undefined ) return undefined;
	if ( isDeepStrictEqual( local, target ) ) return 'unchanged';
	const localChanged = ! isDeepStrictEqual( local, lock );
	if ( target === undefined )
		return localChanged ? 'removed-upstream' : 'remove';
	if ( local === undefined ) return lock === undefined ? 'add' : 'missing';
	if ( ! localChanged ) return 'update';
	return isDeepStrictEqual( target, lock ) ? 'locally-modified' : 'conflict';
}

const unionOfKeys = ( ...objects ) => [
	...new Set( objects.flatMap( ( object ) => Object.keys( object ?? {} ) ) ),
];

/**
 * Plans an upgrade. With the lock itself as target, the plan describes only the
 * local changes.
 *
 * @param {Object}   input
 * @param {Object}   input.lock               Content of base-lock.json.
 * @param {Object}   input.local
 * @param {Object}   input.local.files        Hash of each existing file.
 * @param {Object}   input.local.packageJson  package.json of the plugin.
 * @param {Object}   input.target
 * @param {Object}   input.target.managedFiles Hash of each managed file.
 * @param {Object}   input.target.packageJson Base values of the managed keys.
 * @param {string[]} [input.target.unmanaged] Files of the lock that the target
 *                                            still contains but does not manage.
 * @return {{files: Object<string, string>, packageJson: Object[]}} Status per
 * file, and one entry with section, key, status, local and target per key.
 */
export function planUpgrade( { lock, local, target } ) {
	const files = {};
	for ( const path of unionOfKeys(
		lock.managedFiles,
		target.managedFiles
	) ) {
		const status =
			local.files[ path ] && target.unmanaged?.includes( path )
				? 'handed-over'
				: compare(
						lock.managedFiles[ path ],
						local.files[ path ],
						target.managedFiles[ path ]
					);
		if ( status ) files[ path ] = status;
	}
	const packageJson = [];
	for ( const section of unionOfKeys( lock.packageJson, target.packageJson ) )
		for ( const key of unionOfKeys(
			lock.packageJson[ section ],
			target.packageJson[ section ]
		) ) {
			const entry = {
				local: local.packageJson[ section ]?.[ key ],
				target: target.packageJson[ section ]?.[ key ],
			};
			const status = compare(
				lock.packageJson[ section ]?.[ key ],
				entry.local,
				entry.target
			);
			if ( status )
				packageJson.push( { section, key, status, ...entry } );
		}
	return { files, packageJson };
}

// Upgrades maintain the manifest, and the lockfiles change with every release.
const ignoredSeeded = [ 'package.json', 'package-lock.json', 'composer.lock' ];

// Where init-template.mjs puts a seeded file of the raw template.
function pluginPath( path, { slug, textDomain, mainFile } ) {
	if ( path === 'plugin-main.php' ) return mainFile ?? `${ slug }.php`;
	if ( path.startsWith( 'languages/' ) )
		return path.replace( 'example-plugin', textDomain );
	return path.replace( /^template-meta\/project\//, '' );
}

/**
 * Selects the seeded files among the differences between two releases of the
 * raw template.
 *
 * @param {Object}   input
 * @param {Object[]} input.changes         Status letter of Git and path of each
 *                                         file that differs.
 * @param {Object}   input.classes         File classes of the target release.
 * @param {Object}   input.previousClasses File classes of the current release.
 * @param {Object}   input.config          plugin.config.json of the plugin.
 * @return {Object[]} Path in the plugin and change (changed, added, removed).
 */
export function seededChanges( { changes, classes, previousClasses, config } ) {
	return changes
		.filter(
			( { status, path } ) =>
				! ignoredSeeded.includes( path ) &&
				classesOf(
					status === 'D' ? previousClasses : classes,
					path
				).includes( 'seeded' )
		)
		.map( ( { status, path } ) => ( {
			path: pluginPath( path, config ),
			change: { A: 'added', D: 'removed' }[ status ] ?? 'changed',
		} ) );
}

/**
 * Lists the paths that a Markdown file links to. A plain search, because audit
 * and upgrade run without installed dependencies and so without a parser. It
 * also finds links in code blocks, which is harmless in a list for review.
 *
 * @param {string} path   Path of the file in the project.
 * @param {string} source Its content.
 * @return {Set<string>} Paths in the project.
 */
function linkedPaths( path, source ) {
	const targets = [
		/\]\(\s*<?([^\s)>]+)/g,
		/^ {0,3}\[[^\]]+\]:\s*<?([^\s>]+)/gm,
		/\shref\s*=\s*["']?([^\s"'>]+)/gi,
	].flatMap( ( pattern ) =>
		[ ...source.matchAll( pattern ) ].map( ( match ) => match[ 1 ] )
	);
	const paths = new Set();
	for ( const target of targets ) {
		const file = target.split( /[?#]/ )[ 0 ];
		if ( ! file || /^(?:[a-z][a-z0-9+.-]*:|\/)/i.test( file ) ) continue;
		try {
			paths.add(
				posix.join( posix.dirname( path ), decodeURIComponent( file ) )
			);
		} catch {
			// Malformed percent-encoding: no such file.
		}
	}
	return paths;
}

/**
 * Finds the plugin's documents that link to a managed document which the
 * upgrade updates or removes. Dated records in docs/audits/ are not updated, so
 * they do not count.
 *
 * @param {Object}                 plan      Result of planUpgrade().
 * @param {Object<string, string>} documents Content of the plugin's own
 *                                           Markdown files by path.
 * @return {Object[]} Path and status of each such managed document, and
 * linkedFrom, the paths of the documents that link to it.
 */
export function linkingDocuments( plan, documents ) {
	const links = Object.keys( documents )
		.filter( ( path ) => ! path.startsWith( 'docs/audits/' ) )
		.sort()
		.map( ( path ) => [ path, linkedPaths( path, documents[ path ] ) ] );
	return Object.entries( plan.files )
		.filter(
			( [ path, status ] ) =>
				path.endsWith( '.md' ) &&
				[ 'update', 'remove' ].includes( status )
		)
		.map( ( [ path, status ] ) => ( {
			path,
			status,
			linkedFrom: links
				.filter( ( [ , targets ] ) => targets.has( path ) )
				.map( ( [ from ] ) => from ),
		} ) )
		.filter( ( { linkedFrom } ) => linkedFrom.length );
}

/**
 * Applies the planned keys to a package.json.
 *
 * @param {Object}   packageJson Parsed package.json of the plugin.
 * @param {Object[]} entries     packageJson part of the plan.
 * @return {Object} Changed copy.
 */
export function applyPackageJson( packageJson, entries ) {
	const result = structuredClone( packageJson );
	for ( const { section, key, status, target } of entries ) {
		if ( status === 'remove' ) delete result[ section ][ key ];
		if ( status === 'update' || status === 'add' )
			( result[ section ] ??= {} )[ key ] = target;
	}
	return result;
}

const versionPattern = /^v(\d+)\.(\d+)\.(\d+)$/;

export const isVersion = ( tag ) => versionPattern.test( tag );

/**
 * Orders two base versions.
 *
 * @param {string} a Version such as v1.2.3.
 * @param {string} b Version such as v1.2.3.
 * @return {number} Negative, zero or positive, as Array.prototype.sort expects.
 */
export function compareVersions( a, b ) {
	const [ left, right ] = [ a, b ].map( ( version ) =>
		version.match( versionPattern ).slice( 1 ).map( Number )
	);
	const index = left.findIndex( ( part, i ) => part !== right[ i ] );
	return index === -1 ? 0 : left[ index ] - right[ index ];
}

export const newestVersion = ( tags ) =>
	tags.filter( isVersion ).sort( compareVersions ).at( -1 ) ?? null;

/**
 * Extracts the changelog sections of the versions an upgrade passes.
 *
 * @param {string} changelog Markdown with one `## vX.Y.Z` section per version.
 * @param {string} from      Current version, excluded.
 * @param {string} to        Target version, included.
 * @return {string} The sections, or an empty string.
 */
export function changelogBetween( changelog, from, to ) {
	return changelog
		.split( /^(?=## )/m )
		.filter( ( section ) => {
			const version = section.match(
				/^## (v\d+\.\d+\.\d+)(?=\s|$)/
			)?.[ 1 ];
			return (
				version &&
				compareVersions( version, from ) > 0 &&
				compareVersions( version, to ) <= 0
			);
		} )
		.map( ( section ) => section.trim() )
		.join( '\n\n' );
}

/**
 * Joins the lines of wrapped paragraphs and list items. GitHub shows every line
 * break in release notes and pull request bodies, so a changelog wrapped at 80
 * columns would break mid-sentence there.
 *
 * Headings, list items, tables, quotes, code blocks and hard breaks (two spaces
 * or a backslash at the end of a line) keep their line breaks.
 *
 * @param {string} markdown Markdown text.
 * @return {string} The text with one line per paragraph and list item.
 */
export function unwrapMarkdown( markdown ) {
	const startsBlock = /^\s*(?:[-*+]\s|\d+[.)]\s|#{1,6}\s|>|\||```|~~~|<)/;
	const endsLine = ( line ) =>
		/^\s*(?:#{1,6}\s|>|\||```|~~~)/.test( line ) ||
		/(?: {2}|\\)$/.test( line );
	const lines = [];
	let fenced = false;
	for ( const line of markdown.split( '\n' ) ) {
		const previous = lines.at( -1 );
		if (
			! fenced &&
			previous?.trim() &&
			line.trim() &&
			! startsBlock.test( line ) &&
			! endsLine( previous )
		)
			lines[ lines.length - 1 ] = `${ previous } ${ line.trim() }`;
		else lines.push( line );
		if ( /^\s*(?:```|~~~)/.test( line ) ) fenced = ! fenced;
	}
	return lines.join( '\n' );
}

/** Heading per status, in the order of the report. */
const groups = {
	conflict: 'Conflicts: changed in the plugin and in the base, not updated',
	'removed-upstream': 'Removed by the base, kept because you changed them',
	missing: 'Deleted in the plugin, not restored',
	update: 'Updated',
	add: 'Added',
	remove: 'Removed',
	'handed-over': 'No longer managed by the base, now yours',
	'locally-modified': 'Changed in the plugin, unchanged in the base',
};

const code = ( value ) =>
	`\`${ typeof value === 'string' ? value : JSON.stringify( value ) }\``;

function describeKey( { section, key, status, local, target } ) {
	const name = `\`package.json\`: ${ code( `${ section }.${ key }` ) }`;
	if ( status === 'update' )
		return `${ name } from ${ code( local ) } to ${ code( target ) }`;
	const values = [
		local !== undefined && `plugin ${ code( local ) }`,
		target !== undefined && `base ${ code( target ) }`,
	].filter( Boolean );
	return `${ name } (${ values.join( ', ' ) })`;
}

/**
 * Lists everything in a plan that is not simply unchanged.
 *
 * @param {Object} plan Result of planUpgrade().
 * @return {string} Markdown with one section per status.
 */
export function formatPlan( { files, packageJson } ) {
	return Object.entries( groups )
		.map( ( [ status, heading ] ) => {
			const lines = [
				...Object.keys( files )
					.filter( ( path ) => files[ path ] === status )
					.map( code ),
				...packageJson
					.filter( ( entry ) => entry.status === status )
					.map( describeKey ),
			];
			return (
				lines.length &&
				`## ${ heading }\n\n${ lines.map( ( line ) => `- ${ line }` ).join( '\n' ) }`
			);
		} )
		.filter( Boolean )
		.join( '\n\n' );
}

/**
 * Lists what the plugin's maintainer has to review by hand, because the upgrade
 * never writes it. Each part holds either entries or the error that prevented
 * the comparison.
 *
 * @param {Object} input
 * @param {Object} input.seededFiles      Entries of seededChanges(), or error.
 * @param {Object} input.linkingDocuments Entries of linkingDocuments(), or
 *                                        error.
 * @param {string} input.repo             Base repository, owner/name.
 * @param {string} input.from             Current version.
 * @param {string} input.to               Target version.
 * @return {string} Markdown with up to two sections.
 */
export function formatReview( {
	seededFiles,
	linkingDocuments: documents,
	repo,
	from,
	to,
} ) {
	const section = ( heading, { entries, error }, intro, describe ) => {
		if ( error ) return `## ${ heading }\n\nCould not compare: ${ error }`;
		if ( ! entries.length ) return '';
		const lines = entries.map( ( entry ) => `- ${ describe( entry ) }` );
		return `## ${ heading }\n\n${ intro }\n\n${ lines.join( '\n' ) }`;
	};
	const notes = {
		added: ' (new)',
		removed: ' (removed by the base)',
		remove: ' (removed by the base)',
	};
	return [
		section(
			'Seeded files whose template changed',
			seededFiles,
			`These files are yours, so the upgrade does not change them. Take over what you need from the [comparison](https://github.com/${ repo }/compare/${ from }...${ to }).`,
			( { path, change } ) =>
				`${ code( path ) }${ notes[ change ] ?? '' }`
		),
		section(
			'Your documents that link to changed documents',
			documents,
			'Check whether your documents still agree with those of the base.',
			( { path, status, linkedFrom } ) =>
				`${ code( path ) }${ notes[ status ] ?? '' }: ${ linkedFrom
					.map( code )
					.join( ', ' ) }`
		),
	]
		.filter( Boolean )
		.join( '\n\n' );
}

/**
 * Writes the body of the upgrade pull request.
 *
 * @param {Object} input
 * @param {Object} input.plan      Result of planUpgrade().
 * @param {Object} [input.review]  Result of reviewPlugin().
 * @param {string} input.repo      Base repository, owner/name.
 * @param {string} input.from      Current version.
 * @param {string} input.to        Target version.
 * @param {string} input.changelog Result of changelogBetween().
 * @return {string} Markdown.
 */
export function formatReport( { plan, review, repo, from, to, changelog } ) {
	const url = `https://github.com/${ repo }`;
	const hasConflict = [
		...Object.values( plan.files ),
		...plan.packageJson.map( ( { status } ) => status ),
	].includes( 'conflict' );
	return [
		`Upgrades the files of [${ repo }](${ url }) from ${ from } to ${ to } ([all changes of the base](${ url }/compare/${ from }...${ to })).`,
		hasConflict
			? 'The upgrade kept your version of every conflict. Compare it with the base and take over what you need before you merge.'
			: 'No conflicts.',
		formatPlan( plan ),
		review && formatReview( { ...review, repo, from, to } ),
		changelog &&
			`## Changelog of the base\n\n${ unwrapMarkdown( changelog )
				.replace( /^##/gm, '###' )
				.replace(
					/\]\((?![a-z][a-z0-9+.-]*:|#)([^)]+)\)/gi,
					`](${ url }/blob/${ to }/$1)`
				) }`,
	]
		.filter( Boolean )
		.join( '\n\n' );
}

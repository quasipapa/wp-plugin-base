import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Reads the owner of every template file:
 * - managed: owned by the base, replaced by upgrades,
 * - seeded: copied once, then owned by the plugin,
 * - baseOnly: removed by init.
 *
 * Paths are those of the raw template. An entry with a trailing slash covers
 * the whole directory.
 *
 * @param {string} root Project root.
 * @return {{managed: string[], seeded: string[], baseOnly: string[]}} Entries per class.
 */
export function readFileClasses( root ) {
	const { managed, seeded, baseOnly } = JSON.parse(
		readFileSync( join( root, 'template-meta/file-classes.json' ), 'utf8' )
	);
	return { managed, seeded, baseOnly };
}

/**
 * Lists the classes a path is assigned to, once per matching entry.
 *
 * @param {Object} classes Result of readFileClasses().
 * @param {string} path    Path relative to the project root.
 * @return {string[]} Class names; exactly one for a correctly assigned file.
 */
export function classesOf( classes, path ) {
	return Object.entries( classes ).flatMap( ( [ name, entries ] ) =>
		entries
			.filter( ( entry ) =>
				entry.endsWith( '/' )
					? path.startsWith( entry )
					: path === entry
			)
			.map( () => name )
	);
}

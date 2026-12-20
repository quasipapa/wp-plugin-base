import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const template = resolve(
	dirname( fileURLToPath( import.meta.url ) ),
	'..'
);

export const trackedFiles = execFileSync(
	'git',
	[ 'ls-files', '-z', '--cached', '--others', '--exclude-standard' ],
	{ cwd: template, encoding: 'utf8' }
)
	.split( '\0' )
	.filter( ( path ) => path && existsSync( join( template, path ) ) );

/**
 * Copies the template to a temporary directory that is removed after the test.
 *
 * @param {Object} t Test context.
 * @return {string} Directory of the copy.
 */
export function copyTemplate( t ) {
	const root = mkdtempSync( join( tmpdir(), 'wppb-init-' ) );
	t.after( () => rmSync( root, { recursive: true, force: true } ) );
	for ( const path of trackedFiles )
		cpSync( join( template, path ), join( root, path ) );
	return root;
}

/**
 * Runs init-template.mjs with default values.
 *
 * @param {string} root      Copy of the template.
 * @param {Object} [options] Command line options that differ.
 * @return {Object} Result of spawnSync().
 */
export function init( root, options = {} ) {
	const args = {
		name: 'My Plugin',
		slug: 'my-plugin',
		author: 'octocat',
		repo: 'octocat/my-plugin',
		...options,
	};
	return spawnSync(
		process.execPath,
		[
			'scripts/init-template.mjs',
			...Object.entries( args ).flatMap( ( [ key, value ] ) => [
				`--${ key }`,
				value,
			] ),
		],
		{ cwd: root, encoding: 'utf8' }
	);
}

export const read = ( root, path ) =>
	readFileSync( join( root, path ), 'utf8' );
export const readJson = ( root, path ) => JSON.parse( read( root, path ) );

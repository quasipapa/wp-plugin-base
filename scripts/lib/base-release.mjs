/** Fetches base releases and compares the plugin with them. */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { initOptions, loadBaseLock, loadConfig } from './config.mjs';
import { planUpgrade } from './upgrade-plan.mjs';

/**
 * Runs a command and returns its output.
 *
 * @param {string}   command   Executable.
 * @param {string[]} args      Arguments.
 * @param {Object}   [options] Options of execFileSync().
 * @return {string} Trimmed standard output.
 * @throws {Error} With the error output of the command as message.
 */
export function run( command, args, options = {} ) {
	try {
		return execFileSync( command, args, {
			encoding: 'utf8',
			stdio: 'pipe',
			...options,
		} ).trim();
	} catch ( error ) {
		throw new Error(
			`${ command } ${ args[ 0 ] }: ${ error.stderr?.trim() || error.message }`
		);
	}
}

/**
 * Lists the published releases of the base, including pre-releases, which the
 * GitHub endpoint `releases/latest` omits.
 *
 * @param {string} repo Base repository, owner/name.
 * @return {string[]} Tag names in no particular order.
 */
export function listReleases( repo ) {
	return run( 'gh', [
		'api',
		'--paginate',
		`repos/${ repo }/releases?per_page=100`,
		'--jq',
		'.[] | select( .draft | not ) | .tag_name',
	] )
		.split( '\n' )
		.filter( Boolean );
}

/**
 * Fetches a base release and initializes it with the values of the plugin. The
 * result contains exactly the files a plugin created from that release gets.
 *
 * @param {string} root Project root of the plugin.
 * @param {string} tag  Release tag.
 * @param {string} dir  Directory to create.
 * @return {{lock: Object, changelog: string}} Lock and changelog of the release.
 */
export function fetchRelease( root, tag, dir ) {
	const config = loadConfig( root );
	run( 'git', [
		'clone',
		'--config=advice.detachedHead=false',
		'--quiet',
		'--depth=1',
		`--branch=${ tag }`,
		`https://github.com/${ loadBaseLock( root ).baseRepo }.git`,
		dir,
	] );
	// init replaces the changelog of the base with that of the plugin.
	const changelog = readFileSync( join( dir, 'CHANGELOG.md' ), 'utf8' );
	run(
		process.execPath,
		[
			'scripts/init-template.mjs',
			...Object.entries( initOptions ).map(
				( [ key, option ] ) => `--${ option }=${ config[ key ] }`
			),
		],
		{ cwd: dir }
	);
	return { lock: { ...loadBaseLock( dir ), baseVersion: tag }, changelog };
}

const hash = ( path ) =>
	createHash( 'sha256' ).update( readFileSync( path ) ).digest( 'hex' );

/**
 * Compares the files of the plugin with a release.
 *
 * @param {string} root         Project root of the plugin.
 * @param {Object} [targetLock] Lock of the release; the own lock by default.
 * @param {string} [targetDir]  Directory of the release.
 * @return {Object} Result of planUpgrade().
 */
export function comparePlugin( root, targetLock, targetDir ) {
	const lock = loadBaseLock( root );
	const target = targetLock ?? lock;
	const paths = Object.keys( {
		...lock.managedFiles,
		...target.managedFiles,
	} );
	return planUpgrade( {
		lock,
		local: {
			files: Object.fromEntries(
				paths
					.filter( ( path ) => existsSync( join( root, path ) ) )
					.map( ( path ) => [ path, hash( join( root, path ) ) ] )
			),
			packageJson: JSON.parse(
				readFileSync( join( root, 'package.json' ), 'utf8' )
			),
		},
		target: {
			...target,
			unmanaged: paths.filter(
				( path ) =>
					! ( path in target.managedFiles ) &&
					existsSync( join( targetDir, path ) )
			),
		},
	} );
}

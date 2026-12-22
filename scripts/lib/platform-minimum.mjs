#!/usr/bin/env node
/**
 * The WordPress and PHP minimum. The base's minimum is in the managed
 * .wp-env.minimum.json. A plugin declares its own in its header (Requires at
 * least) and in composer.json (require.php), at or above the base's; the
 * minimum lane runs the plugin's.
 *
 * As a command it prints the plugin's minimum as shell assignments for eval:
 *   eval "$(node scripts/lib/platform-minimum.mjs)"
 * Keys: MINIMUM_WORDPRESS, MINIMUM_PHP (major.minor).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadConfig, moduleRoot } from './config.mjs';

const readJson = ( root, path ) =>
	JSON.parse( readFileSync( resolve( root, path ), 'utf8' ) );

/** The plugin's minimum; a value is undefined when its source lacks it. */
export function pluginMinimum( root = moduleRoot ) {
	const cfg = loadConfig( root );
	const header = readFileSync(
		resolve( root, cfg.mainFile ?? `${ cfg.slug }.php` ),
		'utf8'
	);
	return {
		wordpress: header.match( /Requires at least:\s*([^\s*]+)/ )?.[ 1 ],
		php: readJson( root, 'composer.json' ).require?.php?.replace(
			/^[<>=~^\s]+/,
			''
		),
	};
}

/** The base's minimum, from .wp-env.minimum.json. */
export function baseMinimum( root = moduleRoot ) {
	const wpEnv = readJson( root, '.wp-env.minimum.json' );
	return {
		wordpress: wpEnv.core?.match( /#([\d.]+)-branch$/ )?.[ 1 ],
		php: wpEnv.phpVersion,
	};
}

/** Compares dotted version numbers: negative, zero or positive. */
export function compareVersions( a, b ) {
	const left = a.split( '.' ).map( Number );
	const right = b.split( '.' ).map( Number );
	for ( let i = 0; i < Math.max( left.length, right.length ); i++ ) {
		const difference = ( left[ i ] ?? 0 ) - ( right[ i ] ?? 0 );
		if ( difference !== 0 ) return difference;
	}
	return 0;
}

if (
	process.argv[ 1 ] &&
	import.meta.url === pathToFileURL( process.argv[ 1 ] ).href
) {
	const minimum = pluginMinimum();
	const version = /^\d+(?:\.\d+)*$/;
	if (
		! version.test( minimum.wordpress ) ||
		! version.test( minimum.php )
	) {
		console.error(
			`No version minimum: the plugin header (Requires at least) says ${ minimum.wordpress }, composer.json (require.php) says ${ minimum.php }.`
		);
		process.exit( 1 );
	}
	console.log( `MINIMUM_WORDPRESS='${ minimum.wordpress }'` );
	console.log(
		`MINIMUM_PHP='${ minimum.php.split( '.' ).slice( 0, 2 ).join( '.' ) }'`
	);
}

import { createHash } from 'node:crypto';

// The keys of composer.json that Composer includes in the content-hash of
// composer.lock (Composer\Package\Locker::getContentHash). Changing any other
// key, such as the description, leaves the lock valid.
const relevantKeys = [
	'name',
	'version',
	'require',
	'require-dev',
	'conflict',
	'replace',
	'provide',
	'minimum-stability',
	'prefer-stable',
	'repositories',
	'extra',
];

// PHP decodes JSON objects into arrays, so an empty object is written as [].
const normalize = ( value ) => {
	if ( Array.isArray( value ) ) return value.map( normalize );
	if ( value && typeof value === 'object' ) {
		const entries = Object.entries( value );
		return entries.length
			? Object.fromEntries(
					entries.map( ( [ key, item ] ) => [
						key,
						normalize( item ),
					] )
				)
			: [];
	}
	return value;
};

// json_encode() without flags escapes slashes and every non-ASCII character.
const phpJsonEncode = ( value ) =>
	JSON.stringify( normalize( value ) )
		.replace( /\//g, '\\/' )
		.replace(
			/[\u0080-\uffff]/g,
			( char ) =>
				`\\u${ char.charCodeAt( 0 ).toString( 16 ).padStart( 4, '0' ) }`
		);

/**
 * Compute the content-hash that Composer stores in composer.lock.
 *
 * @param {Object} manifest Parsed composer.json.
 * @return {string} MD5 hex digest.
 */
export function composerContentHash( manifest ) {
	const relevant = {};
	for ( const key of relevantKeys ) {
		if ( key in manifest ) relevant[ key ] = manifest[ key ];
	}
	if ( manifest.config?.platform !== undefined )
		relevant.config = { platform: manifest.config.platform };
	const sorted = Object.fromEntries(
		Object.keys( relevant )
			.sort()
			.map( ( key ) => [ key, relevant[ key ] ] )
	);
	return createHash( 'md5' )
		.update( phpJsonEncode( sorted ) )
		.digest( 'hex' );
}

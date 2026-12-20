import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { composerContentHash } from './lib/composer-hash.mjs';

const readJson = ( path ) => JSON.parse( readFileSync( path, 'utf8' ) );

test( 'Content hash equals the one Composer computes', () => {
	// composer.json of quasipapa/youtube-player and the content-hash that
	// Composer 2.9.5 wrote for it. Covers slashes, nested objects and keys
	// that do not count.
	const manifest = {
		name: 'quasipapa/yt-playlist-player',
		description:
			'A privacy-aware Gutenberg block for navigating a YouTube playlist.',
		type: 'wordpress-plugin',
		license: 'GPL-2.0-or-later',
		require: { php: '>=8.0' },
		'require-dev': {
			'dealerdirect/phpcodesniffer-composer-installer': '^1.2.1',
			'php-parallel-lint/php-parallel-lint': '^1.4.0',
			'phpcompatibility/phpcompatibility-wp': '^2.1.8',
			'phpunit/phpunit': '^9.6.29',
			'wp-coding-standards/wpcs': '^3.4.1',
		},
		scripts: {
			lint: [ 'parallel-lint --exclude vendor --exclude node_modules .' ],
		},
		config: {
			'allow-plugins': {
				'dealerdirect/phpcodesniffer-composer-installer': true,
			},
			platform: { php: '8.0.0' },
			'sort-packages': true,
		},
	};
	assert.equal(
		composerContentHash( manifest ),
		'55103cf2172c1e395e9b6504cf5ea64f'
	);
	assert.equal(
		composerContentHash( { ...manifest, description: 'Other' } ),
		'55103cf2172c1e395e9b6504cf5ea64f'
	);
	assert.notEqual(
		composerContentHash( { ...manifest, name: 'other/name' } ),
		'55103cf2172c1e395e9b6504cf5ea64f'
	);
	assert.equal(
		composerContentHash( { name: 'a/b', extra: { text: 'ä €' } } ),
		composerContentHash( {
			extra: { text: 'ä €' },
			name: 'a/b',
		} )
	);
} );

test( 'composer.lock matches composer.json', ( t ) => {
	if ( ! existsSync( 'composer.lock' ) ) return t.skip( 'no composer.lock' );
	assert.equal(
		readJson( 'composer.lock' )[ 'content-hash' ],
		composerContentHash( readJson( 'composer.json' ) ),
		'Run: npm run composer:update -- --lock'
	);
} );

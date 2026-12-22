#!/usr/bin/env node
/**
 * Takes an existing plugin onto the base: adds the managed files and the base's
 * package.json entries, writes the lock and opens a pull request. Files that
 * the plugin already has in another version stay as they are and are reported
 * as conflicts.
 *
 * The plugin has no base scripts yet, so this runs from a checkout of the
 * release tag, in the plugin's directory. It adopts the release of that
 * checkout. It uses only Node.js built-ins, so the checkout needs no npm ci.
 * Init removes it: a plugin on the base upgrades with base-upgrade.mjs.
 *
 * Usage: node <base checkout>/scripts/base-adopt.mjs [--dry-run]
 */
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import {
	applyPlan,
	checkRepository,
	commitToBranch,
	comparePlugin,
	fetchRelease,
	publish,
	run,
} from './lib/base-release.mjs';
import { moduleRoot } from './lib/config.mjs';
import { readFileClasses } from './lib/file-classes.mjs';
import { formatPlan } from './lib/upgrade-plan.mjs';

const USAGE = 'Usage: node <base checkout>/scripts/base-adopt.mjs [--dry-run]';
const GUIDE = 'docs/using-the-base/adopt.md';

function readOptions() {
	try {
		const { values } = parseArgs( {
			options: { 'dry-run': { type: 'boolean', default: false } },
		} );
		return { dryRun: values[ 'dry-run' ] };
	} catch ( error ) {
		throw new Error( `${ error.message }\n${ USAGE }` );
	}
}

/**
 * Finds the plugin and stops if it cannot be adopted.
 *
 * @return {string} Project root of the plugin.
 */
function findPlugin() {
	let root;
	try {
		root = run( 'git', [ 'rev-parse', '--show-toplevel' ] );
	} catch {
		throw new Error(
			`Run this in the plugin's Git repository, not in ${ process.cwd() }.\n${ USAGE }`
		);
	}
	const has = ( path ) => existsSync( join( root, path ) );
	if ( has( 'template-docs' ) )
		throw new Error(
			`${ root } is wp-plugin-base itself. Run this in the plugin's directory.`
		);
	if ( has( 'template-meta/base-lock.json' ) )
		throw new Error(
			'The plugin already uses the base: template-meta/base-lock.json exists. ' +
				'Use scripts/base-audit.mjs and scripts/base-upgrade.mjs.'
		);
	for ( const path of [ 'plugin.config.json', 'package.json' ] )
		if ( ! has( path ) )
			throw new Error(
				`${ path } is missing. Write it first, as ${ GUIDE } in the base describes.`
			);
	return root;
}

/**
 * Lists the files of a directory that Git tracks or would track.
 *
 * @param {string}  dir       Directory in a Git work tree.
 * @param {boolean} untracked Include files that are not tracked yet.
 * @return {string[]} Existing paths.
 */
function listFiles( dir, untracked ) {
	return run(
		'git',
		[
			'ls-files',
			'-z',
			'--cached',
			...( untracked ? [ '--others', '--exclude-standard' ] : [] ),
		],
		{ cwd: dir }
	)
		.split( '\0' )
		.filter( ( path ) => path && existsSync( join( dir, path ) ) );
}

/**
 * Compares the files of the plugin with those of the initialized release
 * beyond the managed ones.
 *
 * @param {string} root    Project root of the plugin.
 * @param {string} release Directory of the initialized release.
 * @param {Object} lock    Lock of the release.
 * @return {{unknown: string[], missingSeeded: string[]}} Files of the plugin
 * that the base neither manages nor seeds, and seeded files of the base that
 * the plugin does not have.
 */
function compareOtherFiles( root, release, lock ) {
	// Directories such as src/ belong to the plugin as a whole.
	const seededDirs = readFileClasses( release ).seeded.filter(
		( entry ) => entry.endsWith( '/' ) && entry !== 'template-meta/project/'
	);
	const inSeededDir = ( path ) =>
		seededDirs.some( ( dir ) => path.startsWith( dir ) );
	return {
		unknown: listFiles( root, false ).filter(
			( path ) =>
				! existsSync( join( release, path ) ) && ! inSeededDir( path )
		),
		missingSeeded: listFiles( release, true ).filter(
			( path ) =>
				! ( path in lock.managedFiles ) &&
				path !== 'template-meta/base-lock.json' &&
				! inSeededDir( path ) &&
				! existsSync( join( root, path ) )
		),
	};
}

/**
 * Writes the body of the adoption pull request.
 *
 * @param {Object}   input
 * @param {Object}   input.plan          Result of planUpgrade().
 * @param {string}   input.repo          Base repository, owner/name.
 * @param {string}   input.version       Adopted release.
 * @param {string[]} input.unknown       Files the base does not know.
 * @param {string[]} input.missingSeeded Seeded files the plugin does not have.
 * @return {string} Markdown.
 */
function formatAdoption( { plan, repo, version, unknown, missingSeeded } ) {
	const url = `https://github.com/${ repo }`;
	const list = ( paths ) =>
		paths.map( ( path ) => `- \`${ path }\`` ).join( '\n' );
	const hasConflict = [
		...Object.values( plan.files ),
		...plan.packageJson.map( ( { status } ) => status ),
	].includes( 'conflict' );
	return [
		`Takes the plugin onto [${ repo }](${ url }) [${ version }](${ url }/releases/tag/${ version }): adds the files and \`package.json\` entries that the base manages and writes \`template-meta/base-lock.json\`. Identical files are not listed.`,
		hasConflict
			? 'The plugin already has its own version of some of them. The adoption kept each one; compare it with the base and take over what you need before you merge.'
			: 'No conflicts.',
		formatPlan( plan ),
		unknown.length &&
			`## Not known to the base\n\nThese files stay yours. Remove those that the base now provides under another name.\n\n${ list( unknown ) }`,
		missingSeeded.length &&
			`## Seeded files that the plugin does not have\n\nNot added: seeded files belong to the plugin. Take those you need from the release.\n\n${ list( missingSeeded ) }`,
	]
		.filter( Boolean )
		.join( '\n\n' );
}

function adopt( temporary ) {
	const { dryRun } = readOptions();
	const root = findPlugin();
	const { repo, version } = JSON.parse(
		readFileSync( join( moduleRoot, 'template-meta/base.json' ), 'utf8' )
	);
	const branch = `base/adopt-${ version }`;
	if ( ! dryRun ) checkRepository( root, branch );

	const release = join( temporary, 'release' );
	const { lock } = fetchRelease( root, version, release, repo );
	// Nothing came from the base yet: every managed file is new or a conflict.
	const empty = {
		baseRepo: repo,
		baseVersion: version,
		managedFiles: {},
		packageJson: Object.fromEntries(
			Object.keys( lock.packageJson ).map( ( section ) => [
				section,
				{},
			] )
		),
	};
	const plan = comparePlugin( root, lock, release, empty );
	const report = formatAdoption( {
		plan,
		repo,
		version,
		...compareOtherFiles( root, release, lock ),
	} );
	console.log( report );
	if ( dryRun ) {
		console.log( '\nDry run: nothing was changed.' );
		return;
	}

	const title = `chore(base): adopt wp-plugin-base ${ version }`;
	const worktree = join( temporary, 'worktree' );
	commitToBranch( root, branch, worktree, title, () =>
		applyPlan( plan, lock, release, worktree )
	);
	const url = publish( root, branch, title, report );
	console.log( `\nPull request for ${ branch }: ${ url }` );
}

const temporary = mkdtempSync( join( tmpdir(), 'wppb-adopt-' ) );
try {
	adopt( temporary );
} catch ( error ) {
	console.error( error.message );
	process.exitCode = 1;
} finally {
	rmSync( temporary, { recursive: true, force: true } );
}

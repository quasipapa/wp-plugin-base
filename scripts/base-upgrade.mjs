#!/usr/bin/env node
/**
 * Upgrades the base-owned files of a plugin to a base release and opens a pull
 * request. Files that the plugin changed stay as they are and are reported.
 *
 * Everything is prepared in temporary directories. The checkout does not change,
 * and a failure before the commit leaves nothing behind.
 *
 * Usage: node scripts/base-upgrade.mjs --to vX.Y.Z [--dry-run]
 */
import {
	copyFileSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { comparePlugin, fetchRelease, run } from './lib/base-release.mjs';
import { loadBaseLock, moduleRoot } from './lib/config.mjs';
import {
	applyPackageJson,
	changelogBetween,
	compareVersions,
	formatReport,
	isVersion,
} from './lib/upgrade-plan.mjs';

const git = ( ...args ) => run( 'git', args, { cwd: moduleRoot } );

function readOptions() {
	const { values } = parseArgs( {
		options: {
			to: { type: 'string' },
			'dry-run': { type: 'boolean', default: false },
		},
	} );
	if ( ! isVersion( values.to ?? '' ) )
		throw new Error(
			'Usage: node scripts/base-upgrade.mjs --to vX.Y.Z [--dry-run]'
		);
	return { to: values.to, dryRun: values[ 'dry-run' ] };
}

function checkRepository( branch ) {
	if ( git( 'status', '--porcelain' ) )
		throw new Error(
			'The working tree has uncommitted changes. Commit or stash them first.'
		);
	if (
		git( 'branch', '--list', branch ) ||
		git( 'ls-remote', 'origin', `refs/heads/${ branch }` )
	)
		throw new Error(
			`The branch ${ branch } already exists locally or on origin. Finish or delete it first.`
		);
}

/**
 * Writes the planned changes.
 *
 * @param {Object} plan    Result of planUpgrade().
 * @param {Object} lock    New base lock.
 * @param {string} release Directory of the initialized release.
 * @param {string} project Directory to change.
 */
function applyPlan( plan, lock, release, project ) {
	const writeJson = ( path, value ) =>
		writeFileSync(
			join( project, path ),
			JSON.stringify( value, null, '\t' ) + '\n'
		);
	for ( const [ path, status ] of Object.entries( plan.files ) ) {
		if ( status === 'remove' ) rmSync( join( project, path ) );
		if ( status === 'update' || status === 'add' ) {
			mkdirSync( dirname( join( project, path ) ), { recursive: true } );
			copyFileSync( join( release, path ), join( project, path ) );
		}
	}
	const changedKeys = plan.packageJson.filter( ( { status } ) =>
		[ 'update', 'add', 'remove' ].includes( status )
	);
	if ( changedKeys.length )
		writeJson(
			'package.json',
			applyPackageJson(
				JSON.parse(
					readFileSync( join( project, 'package.json' ), 'utf8' )
				),
				changedKeys
			)
		);
	if ( changedKeys.some( ( { section } ) => section !== 'scripts' ) )
		run(
			'npm',
			[
				'install',
				'--package-lock-only',
				'--ignore-scripts',
				'--no-audit',
				'--no-fund',
			],
			{ cwd: project }
		);
	// The lock describes the base, also for files the plugin has changed.
	writeJson( 'template-meta/base-lock.json', lock );
}

/**
 * Commits the upgrade to a new branch, using a temporary worktree.
 *
 * @param {string}   branch   Name of the new branch.
 * @param {string}   worktree Directory to create.
 * @param {string}   message  Commit message.
 * @param {Function} apply    Changes the files in the worktree.
 */
function commitUpgrade( branch, worktree, message, apply ) {
	let committed = false;
	try {
		git( 'worktree', 'add', '--quiet', '-b', branch, worktree );
		apply();
		run( 'git', [ 'add', '--all' ], { cwd: worktree } );
		run( 'git', [ 'commit', '--quiet', '-m', message ], {
			cwd: worktree,
		} );
		committed = true;
	} finally {
		// Creating the worktree can fail halfway, with or without the branch.
		if ( existsSync( worktree ) )
			git( 'worktree', 'remove', '--force', worktree );
		if ( ! committed && git( 'branch', '--list', branch ) )
			git( 'branch', '--quiet', '-D', branch );
	}
}

function publish( branch, title, body ) {
	try {
		git( 'push', '--quiet', '-u', 'origin', branch );
		return run(
			'gh',
			[
				'pr',
				'create',
				'--head',
				branch,
				'--title',
				title,
				'--body-file',
				'-',
			],
			{ cwd: moduleRoot, input: body }
		);
	} catch ( error ) {
		throw new Error(
			`${ error.message }\n\nThe upgrade is committed on the local branch ${ branch }. Publish it with:\n` +
				`  git push -u origin ${ branch }\n` +
				`  gh pr create --head ${ branch }`
		);
	}
}

function upgrade( temporary ) {
	const { to, dryRun } = readOptions();
	const { baseRepo, baseVersion } = loadBaseLock( moduleRoot );
	if ( compareVersions( to, baseVersion ) <= 0 )
		throw new Error(
			`${ to } is not newer than the current base version ${ baseVersion }.`
		);
	const branch = `base/upgrade-${ to }`;
	if ( ! dryRun ) checkRepository( branch );

	const release = join( temporary, 'release' );
	const { lock, changelog } = fetchRelease( moduleRoot, to, release );
	const plan = comparePlugin( moduleRoot, lock, release );
	const report = formatReport( {
		plan,
		repo: baseRepo,
		from: baseVersion,
		to,
		changelog: changelogBetween( changelog, baseVersion, to ),
	} );
	console.log( report );
	if ( dryRun ) {
		console.log( '\nDry run: nothing was changed.' );
		return;
	}

	const title = `chore(base): upgrade wp-plugin-base to ${ to }`;
	const worktree = join( temporary, 'worktree' );
	commitUpgrade( branch, worktree, title, () =>
		applyPlan( plan, lock, release, worktree )
	);
	const url = publish( branch, title, report );
	console.log( `\nPull request for ${ branch }: ${ url }` );
}

const temporary = mkdtempSync( join( tmpdir(), 'wppb-upgrade-' ) );
try {
	upgrade( temporary );
} catch ( error ) {
	console.error( error.message );
	process.exitCode = 1;
} finally {
	rmSync( temporary, { recursive: true, force: true } );
}

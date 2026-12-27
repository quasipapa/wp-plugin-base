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
import { mkdtempSync, rmSync } from 'node:fs';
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
	reviewPlugin,
} from './lib/base-release.mjs';
import { loadBaseLock, moduleRoot } from './lib/config.mjs';
import {
	changelogBetween,
	compareVersions,
	formatReport,
	isVersion,
} from './lib/upgrade-plan.mjs';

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

function upgrade( temporary ) {
	const { to, dryRun } = readOptions();
	const { baseRepo, baseVersion } = loadBaseLock( moduleRoot );
	if ( compareVersions( to, baseVersion ) <= 0 )
		throw new Error(
			`${ to } is not newer than the current base version ${ baseVersion }.`
		);
	const branch = `base/upgrade-${ to }`;
	if ( ! dryRun ) checkRepository( moduleRoot, branch );

	const release = join( temporary, 'release' );
	const { lock, changelog } = fetchRelease( moduleRoot, to, release );
	const plan = comparePlugin( moduleRoot, lock, release );
	const report = formatReport( {
		plan,
		review: reviewPlugin( moduleRoot, release, baseVersion, plan ),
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
	commitToBranch( moduleRoot, branch, worktree, title, () =>
		applyPlan( plan, lock, release, worktree )
	);
	const url = publish( moduleRoot, branch, title, report );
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

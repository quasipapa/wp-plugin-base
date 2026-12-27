#!/usr/bin/env node
/**
 * Reports how a plugin differs from its base and what the newest base release
 * would change. Changes nothing in the project.
 *
 * Usage: node scripts/base-audit.mjs [--json]
 *
 * Exit code 0 means that the report was written, whatever it contains.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import {
	comparePlugin,
	fetchRelease,
	listReleases,
	reviewPlugin,
} from './lib/base-release.mjs';
import { loadBaseLock, moduleRoot } from './lib/config.mjs';
import {
	compareVersions,
	formatPlan,
	formatReview,
	newestVersion,
} from './lib/upgrade-plan.mjs';

function checkReleases( { baseRepo, baseVersion } ) {
	try {
		const latestBase = newestVersion( listReleases( baseRepo ) );
		const isNewer =
			latestBase && compareVersions( latestBase, baseVersion ) > 0;
		return {
			releaseCheck: isNewer ? 'upgrade-available' : 'up-to-date',
			latestBase,
			upgradeAvailable: isNewer ? latestBase : null,
		};
	} catch ( error ) {
		return {
			releaseCheck: 'failed',
			releaseCheckError: error.message,
			latestBase: null,
			upgradeAvailable: null,
		};
	}
}

function compareWith( version, baseVersion ) {
	if ( ! version ) return comparePlugin( moduleRoot );
	const temporary = mkdtempSync( join( tmpdir(), 'wppb-audit-' ) );
	try {
		const release = join( temporary, 'release' );
		const { lock } = fetchRelease( moduleRoot, version, release );
		const plan = comparePlugin( moduleRoot, lock, release );
		return {
			...plan,
			...reviewPlugin( moduleRoot, release, baseVersion, plan ),
		};
	} catch ( error ) {
		return {
			compareError: `Could not compare with ${ version }: ${ error.message }`,
			...comparePlugin( moduleRoot ),
		};
	} finally {
		rmSync( temporary, { recursive: true, force: true } );
	}
}

function formatAudit( report ) {
	const summary = {
		'up-to-date': `Up to date: there is no base release newer than ${ report.baseVersion }.`,
		'upgrade-available':
			`Upgrade available: ${ report.baseVersion } -> ${ report.upgradeAvailable }\n` +
			`Run: node scripts/base-upgrade.mjs --to ${ report.upgradeAvailable }`,
		failed: `Could not check for base releases: ${ report.releaseCheckError }`,
	}[ report.releaseCheck ];
	const statuses = [
		...Object.values( report.files ),
		...report.packageJson,
	].map( ( { status } ) => status );
	const unchanged = statuses.filter( ( status ) => status === 'unchanged' );
	return [
		`Base: ${ report.baseRepo } ${ report.baseVersion }`,
		summary,
		report.compareError,
		`${ unchanged.length } of ${ statuses.length } files and package.json entries are identical to the base.`,
		formatPlan( {
			files: Object.fromEntries(
				Object.entries( report.files ).map( ( [ path, entry ] ) => [
					path,
					entry.status,
				] )
			),
			packageJson: report.packageJson,
		} ),
		report.seededFiles &&
			formatReview( {
				...report,
				repo: report.baseRepo,
				from: report.baseVersion,
				to: report.upgradeAvailable,
			} ),
	]
		.filter( Boolean )
		.join( '\n\n' );
}

const { values: options } = parseArgs( {
	options: { json: { type: 'boolean', default: false } },
} );
const { baseRepo, baseVersion } = loadBaseLock( moduleRoot );
const releases = checkReleases( { baseRepo, baseVersion } );
const { files, ...comparison } = compareWith(
	releases.upgradeAvailable,
	baseVersion
);
const report = {
	baseRepo,
	baseVersion,
	...releases,
	// Stay null unless the plugin was compared with a newer release.
	seededFiles: null,
	linkingDocuments: null,
	...comparison,
	files: Object.fromEntries(
		Object.entries( files ).map( ( [ path, status ] ) => [
			path,
			{ status },
		] )
	),
};
console.log(
	options.json ? JSON.stringify( report, null, 2 ) : formatAudit( report )
);

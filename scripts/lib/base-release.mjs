/**
 * Fetches base releases, compares the plugin with them and commits a release
 * to a new branch. Upgrade and adoption share it.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
	copyFileSync,
	existsSync,
	mkdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { initOptions, loadBaseLock, loadConfig } from './config.mjs';
import { readFileClasses } from './file-classes.mjs';
import {
	applyPackageJson,
	linkingDocuments,
	planUpgrade,
	seededChanges,
} from './upgrade-plan.mjs';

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
 * @param {string} root   Project root of the plugin.
 * @param {string} tag    Release tag.
 * @param {string} dir    Directory to create.
 * @param {string} [repo] Base repository, owner/name; that of the lock by
 *                        default.
 * @return {{lock: Object, changelog: string}} Lock and changelog of the release.
 */
export function fetchRelease(
	root,
	tag,
	dir,
	repo = loadBaseLock( root ).baseRepo
) {
	const config = loadConfig( root );
	run( 'git', [
		'clone',
		'--config=advice.detachedHead=false',
		'--quiet',
		'--depth=1',
		`--branch=${ tag }`,
		`https://github.com/${ repo }.git`,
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
 * @param {Object} [lock]       Lock to compare from; the own lock by default.
 * @return {Object} Result of planUpgrade().
 */
export function comparePlugin(
	root,
	targetLock,
	targetDir,
	lock = loadBaseLock( root )
) {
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

/**
 * Lists the files of a directory that Git tracks or would track.
 *
 * @param {string}  dir       Directory in a Git work tree.
 * @param {boolean} untracked Include files that are not tracked yet.
 * @return {string[]} Existing paths.
 */
export function listFiles( dir, untracked ) {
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

// Compares commits, because init has changed the files of the release.
function compareSeeded( root, release, from ) {
	const git = ( ...args ) => run( 'git', args, { cwd: release } );
	const tag = `refs/tags/${ from }`;
	git( 'fetch', '--quiet', '--depth=1', 'origin', `${ tag }:${ tag }` );
	const fields = git(
		'diff-tree',
		'-r',
		'-z',
		'--name-status',
		'--no-renames',
		tag,
		'HEAD'
	).split( '\0' );
	const changes = [];
	for ( let i = 0; i + 1 < fields.length; i += 2 )
		changes.push( { status: fields[ i ], path: fields[ i + 1 ] } );
	return seededChanges( {
		changes,
		classes: readFileClasses( release ),
		previousClasses: JSON.parse(
			git( 'show', `${ tag }:template-meta/file-classes.json` )
		),
		config: loadConfig( root ),
		// A file the plugin does not have needs no review, unless it is new.
	} ).filter(
		( { path, change } ) =>
			change === 'added' || existsSync( join( root, path ) )
	);
}

function findLinkingDocuments( root, plan ) {
	const own = listFiles( root, true ).filter(
		( path ) => path.endsWith( '.md' ) && ! ( path in plan.files )
	);
	return linkingDocuments(
		plan,
		Object.fromEntries(
			own.map( ( path ) => [
				path,
				readFileSync( join( root, path ), 'utf8' ),
			] )
		)
	);
}

/**
 * Collects what the plugin has to review by hand after an upgrade. A part that
 * fails holds the error instead of entries and stops nothing.
 *
 * @param {string} root    Project root of the plugin.
 * @param {string} release Directory of the target release from fetchRelease().
 * @param {string} from    Current base version of the plugin.
 * @param {Object} plan    Result of planUpgrade().
 * @return {{seededFiles: Object, linkingDocuments: Object}} Entries or error of
 * each part, as formatReview() expects them.
 */
export function reviewPlugin( root, release, from, plan ) {
	const attempt = ( collect ) => {
		try {
			return { entries: collect() };
		} catch ( error ) {
			return { error: error.message };
		}
	};
	return {
		seededFiles: attempt( () => compareSeeded( root, release, from ) ),
		linkingDocuments: attempt( () => findLinkingDocuments( root, plan ) ),
	};
}

/**
 * Stops unless a release can be committed to a new branch: the working tree is
 * clean, and the branch exists neither locally nor on origin.
 *
 * @param {string} root   Project root of the plugin.
 * @param {string} branch Name of the new branch.
 */
export function checkRepository( root, branch ) {
	const git = ( ...args ) => run( 'git', args, { cwd: root } );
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
export function applyPlan( plan, lock, release, project ) {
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
 * Commits changes to a new branch, using a temporary worktree. The checkout of
 * the plugin does not change; a failure removes worktree and branch.
 *
 * @param {string}   root     Project root of the plugin.
 * @param {string}   branch   Name of the new branch.
 * @param {string}   worktree Directory to create.
 * @param {string}   message  Commit message.
 * @param {Function} apply    Changes the files in the worktree.
 */
export function commitToBranch( root, branch, worktree, message, apply ) {
	const git = ( ...args ) => run( 'git', args, { cwd: root } );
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

/**
 * Pushes the branch and opens a pull request.
 *
 * @param {string} root   Project root of the plugin.
 * @param {string} branch Committed branch.
 * @param {string} title  Title of the pull request.
 * @param {string} body   Description of the pull request.
 * @return {string} URL of the pull request.
 * @throws {Error} With the commands that finish the job by hand.
 */
export function publish( root, branch, title, body ) {
	try {
		run( 'git', [ 'push', '--quiet', '-u', 'origin', branch ], {
			cwd: root,
		} );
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
			{ cwd: root, input: body }
		);
	} catch ( error ) {
		throw new Error(
			`${ error.message }\n\nThe change is committed on the local branch ${ branch }. Publish it with:\n` +
				`  git push -u origin ${ branch }\n` +
				`  gh pr create --head ${ branch }`
		);
	}
}

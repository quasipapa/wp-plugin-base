import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	readmeChangelog,
	releaseNotes,
	replaceChangelogSection,
} from './readme-changelog.mjs';

const changelog = `---
scope: project
---

# Changelog — Example

## Unreleased

- Not released yet.

## 1.2.0

- Users see this entry. It wraps
  onto a second line.
- And this one.

### For developers

- Only developers need this.

## 1.1.0

- An older release.
`;

const section = `== Changelog ==

= 1.2.0 =

* Users see this entry. It wraps
  onto a second line.
* And this one.

Older releases are listed in CHANGELOG.md.
`;

test( 'The readme changelog holds the release of the Stable tag without developer entries', () => {
	assert.equal( readmeChangelog( changelog, '1.2.0' ), section );
} );

test( 'The oldest release names no older ones', () => {
	assert.equal(
		readmeChangelog( changelog, '1.1.0' ),
		'== Changelog ==\n\n= 1.1.0 =\n\n* An older release.\n'
	);
} );

test( 'A release with developer entries only says so in the readme', () => {
	assert.equal(
		readmeChangelog(
			'## 2.0.1\n\n### For developers\n\n- Updated a tool.\n',
			'2.0.1'
		),
		'== Changelog ==\n\n= 2.0.1 =\n\n* No changes for users.\n'
	);
} );

test( 'Release notes reject a missing release, other subsections and text outside lists', () => {
	assert.throws(
		() => releaseNotes( changelog, '1.3.0' ),
		/CHANGELOG\.md has no section "## 1\.3\.0"/
	);
	assert.throws(
		() => releaseNotes( '## 1.0.0\n\n### Added\n\n- Entry.\n', '1.0.0' ),
		/"### Added".*only "### For developers"/
	);
	assert.throws(
		() => releaseNotes( '## 1.0.0\n\nSome prose.\n', '1.0.0' ),
		/"Some prose\." is not a list item/
	);
} );

test( 'The changelog section replaces the old one, is inserted before the upgrade notice or appended', () => {
	const head =
		'=== Example ===\nStable tag: 1.2.0\n\n== Description ==\n\nText.\n';
	const notice = '== Upgrade Notice ==\n\n= 1.2.0 =\n\nUpdate.\n';
	assert.equal(
		replaceChangelogSection(
			`${ head }\n== Changelog ==\n\n= 1.0.0 =\n\n* Old.\n\n${ notice }`,
			section
		),
		`${ head }\n${ section }\n${ notice }`
	);
	assert.equal(
		replaceChangelogSection( `${ head }\n${ notice }`, section ),
		`${ head }\n${ section }\n${ notice }`
	);
	assert.equal(
		replaceChangelogSection( head, section ),
		`${ head }\n${ section }`
	);
	assert.equal(
		replaceChangelogSection(
			`${ head }\n== Changelog ==\n\n= 1.0.0 =\n`,
			section
		),
		`${ head }\n${ section }`
	);
} );

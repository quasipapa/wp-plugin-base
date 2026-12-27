---
scope: project
---

# Maintenance and support

How the plugin is supported, kept secure and kept current after a release.

## Supported platforms

The plugin supports the WordPress and PHP versions from its declared minimum
([NFR-001](../requirements/quality.md#nfr-001)) up to the WordPress release in
`Tested up to` of `readme.txt`. The [version matrix](../development/versions.md)
lists the current values and how to
[raise the minimum](../development/versions.md#platform-minimum).

CI tests both ends: the minimum lane on the declared minimum, the complete gate
on the `Tested up to` release, and the PHP jobs on each version of the CI PHP
matrix. Older versions may work, but are neither supported nor tested. Browsers
and external services that the plugin needs are product requirements; state
them in the [quality requirements](../requirements/quality.md).

## Support process

Bugs and planned work are reported with the issue templates of the repository:

1. Search the existing issues and reproduce the problem on the current
   release.
2. Give the plugin, WordPress, PHP and browser versions, the theme, the
   configuration, the steps to reproduce and the relevant console or server
   output.
3. Leave out passwords, tokens, personal data, full visitor URLs and other
   secrets.
4. A maintainer triages the report, sets its labels and records the affected
   supported versions.

Questions and feature requests are kept apart from security reports. There is
no guaranteed response or fix for platform versions that are not supported.

## Security process

Never report a suspected vulnerability in a public issue. Follow
[SECURITY.md](../../SECURITY.md) for private reporting and the information an
investigation needs.

A security fix is developed on its own branch, reviewed in a pull request and
verified with the complete local gate before its release. Its
[changelog](releases.md#changelog) entry names the affected versions, the
severity where appropriate, and the upgrade or mitigation.

## Base updates

```bash
node scripts/base-audit.mjs
```

The audit shows whether wp-plugin-base has a newer release and which managed
files differ from it. "Could not check" does not mean "up to date".
[Absorb wp-plugin-base updates](../using-the-base/upgrade.md) explains the report,
the upgrade pull request and how to resolve conflicts.

When to check:

- Watch the releases of the
  [base repository](https://github.com/quasipapa/wp-plugin-base) on GitHub
  (**Watch** → **Custom** → **Releases**) and run the audit when one appears.
- Run the audit before every plugin release; it is the first step of the
  [release guide](releases.md#publish).

Plan time for an upgrade: its pull request is green only after you resolve the
conflicts and follow the migration notes of the base changelog.

## Dependency updates

`.github/dependabot.yml` proposes npm and GitHub Actions updates once a week.
New versions wait for a cooldown of seven days; security updates are not
delayed.

| Pull request | Contents |
| --- | --- |
| `wordpress-development` | all `@wordpress/*` packages |
| `markdown-tooling` | `markdownlint`, `markdownlint-cli`, `markdown-it`, which pin each other to narrow ranges |
| `development-minor-and-patch` | remaining npm minor and patch updates |
| `github-actions` | all GitHub Actions |
| one per package | remaining npm major updates, so that each breaking change is reviewed on its own |

A pull request is merged only with a green **CI gate**, one at a time (see
[merging](ci.md#merging-and-main-verification)). When an update raises a
package that also has an `overrides` entry, check the entry against the
[rules for overrides](#overrides). Development dependencies are not part of the
plugin ZIP, so an alert about one of them does not by itself affect installed
plugins. Do not run `npm audit fix --force`.
[Known alerts](../using-the-base/known-alerts.md) lists the alerts that the base
cannot fix and how to dismiss them.

To update by hand:

| Dependency | Action |
| --- | --- |
| Direct npm dependency | `npm install --save-dev --save-exact <package>@<version>` |
| Transitive npm dependency | Update the direct dependency that brings it in. Otherwise set an exact version under `overrides` (see [overrides](#overrides)) and run `npm install --package-lock-only` |
| Composer dependency | `npm run composer:update -- <vendor/package>`; leave out the package only to update all of them |
| GitHub Action | Replace the commit SHA with the one of the reviewed release and update the version comment |
| WP-CLI image | Change `scripts/i18n.sh`, then run `npm run i18n:generate` |
| Composer image | Change `scripts/composer.sh` and the Composer version in `.github/workflows/ci.yml` |

Then review the diff of the manifest and the lockfile, install from the
lockfiles again and run the gates:

```bash
npm ci
npm run composer:install
npm run check:docs
npm run test:local
```

Update the [version matrix](../development/versions.md) in the same change when
a listed version changes; `check:docs` fails otherwise.

wp-plugin-base maintains the toolchain versions, including its own entries in
`package.json`. If you update one of these yourself, for example by merging a
Dependabot pull request, your version stays. The next base upgrade that changes
the same entry reports a conflict, unless both versions are equal. The same holds
for the actions in `ci.yml` and `release.yml`, where the whole file is compared.
`composer.json` belongs to the plugin; the base does not update it.

### Overrides

`overrides` in `package.json` force a version of a transitive npm package. The
base's own entries come with base upgrades; their reasons are in the
[base's maintenance document](https://github.com/quasipapa/wp-plugin-base/blob/main/template-docs/maintenance.md#overrides).
For entries the plugin adds:

- Record the reason and a removal criterion in a dated record in
  [`audits/`](../audits/index.md). Remove the entry when its criterion is met,
  or when `npm explain <package>` shows that it no longer applies to any
  package.
- Before overriding a package to fix an alert, confirm that its consumer
  imports it. An override cannot fix a package that bundles the vulnerable code
  into its own files; it would only close the alert. Assess the reachable code
  instead, and dismiss the alert with a reason and a revisit criterion.
- Check the target version against the
  [GitHub Advisory Database](https://github.com/advisories) before committing
  it.

After changing an entry, run `npm ls --all`. npm may keep a lock entry that the
new override no longer allows and report it as `invalid`;
`npm update --package-lock-only <package>` does not always fix this. Then delete
only the reported entry and its nested entries from `package-lock.json`, run
`npm install --package-lock-only` again, and repeat `npm ls --all` until it
reports no invalid or missing entry.

## Regular review

At least monthly and before each release, a maintainer reviews:

- open Dependabot alerts and pull requests;
- the WordPress and PHP versions that CI exercises, against new WordPress
  releases;
- the pinned GitHub Action SHAs and their release notes;
- newer releases of wp-plugin-base ([base updates](#base-updates));
- the external services that the plugin depends on, and their terms and
  documentation;
- the contents of the release ZIP and the version declarations.

## Release cadence

The plugin follows semantic versioning. A patch release fixes bugs or security
problems compatibly. A minor release may add compatible features. A major
release may change the supported platforms or behavior and needs migration
notes. Every release has a section in [`CHANGELOG.md`](releases.md#changelog)
for the changes that users notice, and its
[release record](releases.md#release-record) names the manual checks that were
repeated.

The [release procedure](releases.md) owns the steps, the ZIP checks and the tag
that approves a release.

---
scope: project
---

# Maintenance and support

Security reports follow [../../SECURITY.md](../../SECURITY.md) — never public
issues.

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
| `markdown-tooling` | `markdownlint`, `markdownlint-cli`, `markdown-it` |
| `development-minor-and-patch` | remaining npm minor and patch updates |
| `github-actions` | all GitHub Actions |
| one per package | remaining npm major updates |

A pull request is merged only with a green **CI gate**. Development
dependencies are not part of the plugin ZIP, so an alert about one of them does
not by itself affect installed plugins. Do not run `npm audit fix --force`.
[Known alerts](#known-alerts) lists the alerts that the base cannot fix.

To update by hand:

| Dependency | Action |
| --- | --- |
| Direct npm dependency | `npm install --save-dev --save-exact <package>@<version>` |
| Transitive npm dependency | Update the direct dependency that brings it in. Otherwise set an exact version under `overrides`, run `npm install --package-lock-only`, and check with `npm ls --all` |
| WP-CLI image | Change `scripts/i18n.sh`, then run `npm run i18n:generate` |
| Composer image | Change `scripts/composer.sh` and the Composer version in `.github/workflows/ci.yml` |

Update the [version matrix](../development/versions.md) when a listed version
changes, then run `npm run test:local`.

wp-plugin-base maintains the toolchain versions, including its own entries in
`package.json`. If you update one of these yourself, for example by merging a
Dependabot pull request, your version stays. The next base upgrade that changes
the same entry reports a conflict, unless both versions are equal.
`composer.json` belongs to the plugin; the base does not update it.

## Known alerts

A new plugin repository starts with open Dependabot alerts in development tools
of the toolchain. wp-plugin-base cannot fix them: the patched versions are new
major versions that the packages bringing them in do not allow, so Dependabot
reports that a security update is not possible. None of these packages is part
of the plugin ZIP, and the vulnerable code is never called.

The table matches the toolchain of the base release this file comes from; a
base upgrade updates it.

| Advisory | Package | Brought in by | Why it does not apply | Revisit when |
| --- | --- | --- | --- | --- |
| GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4 | `minimatch` 9.0.9 | `@wordpress/env` → `rimraf` 5 → `glob` 10 | `@wordpress/env` calls `rimraf` without its `glob` option, so `glob` and `minimatch` never run | `@wordpress/env` uses a `rimraf` with a patched `glob` |
| GHSA-c6wh-w8c3-cv3g | `glob` 10.5.0 | `@wordpress/env` → `rimraf` 5 | as above | as above |
| GHSA-c6wh-w8c3-cv3g | `glob` 7.2.3 | `@wordpress/scripts` → `npm-packlist` 3 | called without the vulnerable `ignore` option, and only by `wp-scripts plugin-zip`; plugins build their ZIP with `scripts/build-zip.sh` | `npm-packlist` drops `glob` 7, or the plugin uses `plugin-zip` |
| GHSA-4x64-245j-54h4 | `css-what` 6.2.2 | `@wordpress/scripts` → `cssnano` → `postcss-svgo` → `svgo` 3, and `@wordpress/scripts` → `@svgr/webpack` → `@svgr/plugin-svgo` → `svgo` 3 | `svgo` and `css-select` call only `parse()` and `isTraversal()` of `css-what`, never `stringify()` | `svgo` brings `css-what` 8.1.0 or later |

GitHub's preset rule for development dependencies dismissed three more
advisories automatically in the plugins created so far: GHSA-2xp8-p559-r942
and GHSA-9j36-46c5-8qff (`css-what`), and GHSA-3g3m-2fjr-6pw4 (`glob`).

An alert for another advisory, another version or another path is not covered
by this table: check it like any other alert.

### Dismiss a known alert

Dismissing an alert is a maintainer decision. Check that the alert's advisory,
version and path match a row of the table (**Security** → **Dependabot** on
GitHub, or `npm ls <package> --all`). Then dismiss it with:

- Reason: **Vulnerable code is not actually used** (`not_used` in the API).
- Comment: the path, why it does not apply, the "revisit when" condition and a
  link to this section in your repository. GitHub allows 280 characters.

```text
minimatch 9.0.9 via @wordpress/env > rimraf 5 > glob 10; wp-env calls rimraf without the glob option. Revisit when wp-env uses a rimraf with a patched glob. https://github.com/<owner>/<repo>/blob/main/docs/operations/maintenance.md#known-alerts
```

With the GitHub CLI:

```bash
gh api --method PATCH repos/<owner>/<repo>/dependabot/alerts/<number> \
	-f state=dismissed -f dismissed_reason=not_used \
	-f dismissed_comment='<comment>'
```

When a "revisit when" condition is met, check whether the alert still applies.
A base upgrade that removes a vulnerable version also removes its row.

---
scope: base
---

# Maintenance of the base

How dependencies and security alerts of **wp-plugin-base itself** are handled.
The counterpart for derived plugins is `docs/operations/maintenance.md`.

## Dependency updates

- `.github/dependabot.yml` opens grouped pull requests once a week. Derived
  plugins inherit the same file.
- The base owns the toolchain: its own Dependabot pull requests update it.
  Change versions, `overrides` and lockfile together; differing sets bring
  back alerts that are already solved.
- Direct dev dependencies are pinned exactly.
- Test updates in a throwaway clone, because `init:example` rewrites the
  checkout: `npm ci && npm run init:example && npm run check`, then
  `npm run test:local`.
- Derived plugins receive toolchain changes only with a base release. Add a
  migration note to `CHANGELOG.md` when they have to act.

## Changes from plugins

Managed files and the base's `package.json` entries flow from the base to the
plugins: a base release, then an upgrade pull request in each plugin
([upgrade guide](../docs/using-the-base/upgrade.md)). This also holds for
`quasipapa/youtube-player`, the plugin the base was copied from, since its
adoption of v0.5.0 on 2026-12-22.

A plugin can still change a managed file or a base entry first, for example to
prove a fix in a real product or by merging a Dependabot pull request. Its
audit then reports the change as `locally-modified`, and every upgrade keeps
it. That report is the list of changes the base takes over:

1. Before a base release, run `node scripts/base-audit.mjs` in youtube-player
   and in the [test plugin](README.md#test-plugin).
2. Decide each `locally-modified` file or entry: adopt it, or leave it to the
   plugin, with the reason. Note the decisions in the release pull request.
   The test plugin's `.github/workflows/ci.yml` is an intended local change and
   stays.
3. Adopt in a generic form: the slug and other names come from
   `plugin.config.json` through `scripts/lib/print-config.mjs` or `{{…}}`
   tokens, environment variables start with `WPPB_`, and versions that
   `package.json` already declares are read from there.
4. Add a migration note to `CHANGELOG.md` when plugins have to act, for example
   because a seeded file changes.

With the next upgrade, an adopted change that is identical to the plugin's
version leaves the audit. A generic form that differs from it shows as a
conflict, which the plugin resolves by taking the base's version.

The audit compares only files the base knows. A plugin's own files, such as
youtube-player's agent-based Dependabot process, reach the base through an
issue here.

Until the adoption, the base took changes from youtube-player commit by commit.
The [last sync record](audits/youtube-player-sync-2026-12-20.md) closes that
procedure.

## Overrides

| Entry | Reason | Remove when |
| --- | --- | --- |
| `@wordpress/env` → `rimraf` 6.1.6 | `@wordpress/env` 12.3.0 asks for `rimraf` ^5.0.10, whose `glob` 10 brings in `minimatch` 9.0.9 (GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4). `rimraf` 6 keeps the CommonJS `rimraf()` export that `@wordpress/env` calls | it asks for `rimraf` 6 or later |
| `@wordpress/scripts` → `markdownlint-cli` | `@wordpress/scripts` 37.3.0 asks for ^0.49.1, which allows vulnerable `smol-toml` and `js-yaml` versions | it asks for a version without these ranges |
| `micromark-extension-math` → `katex` 0.19.0 | version 3.1.0 asks for ^0.16.0, which is vulnerable | it allows `katex` 0.18.2 or later |
| `qs` 6.16.2 | `express` below `@wp-playground/cli` asks for ~6.15.1, which is vulnerable | no package asks for 6.16.0 or older |
| `serialize-javascript` 7.1.4 | `copy-webpack-plugin` asks for ^7.0.3, which allows vulnerable versions | it asks for 7.1.3 or later |

The base adopted the `rimraf` override before youtube-player (#30);
youtube-player received it with its adoption of v0.5.0. The override changes
only the `rimraf` subtree of `@wordpress/env` and was tested with
`npm run test:local` and one run each of `env:start`, `env:reset`, `env:stop`
and `env:destroy`.

## Remaining alerts

Alerts without a fix within the version ranges of the packages that bring them
in are listed in [Known alerts](../docs/using-the-base/known-alerts.md), with
path, reason, "revisit when" condition and the recommended dismissal. The file
is managed, because every plugin starts with the same alerts. It is the only
list: change rows there, not here.

In the base this is alert 29 (`css-what`), dismissed as "vulnerable code is
not actually used". Alerts 14 and 23 (`minimatch` 9.0.9) were dismissed the
same way until the `rimraf` override removed that version. Alert 25 (`glob`
10.5.0 and 7.2.3, GHSA-c6wh-w8c3-cv3g) was withdrawn on 2026-12-21, after the
advisory was narrowed to `glob` 14.0.0 up to 14.0.5.

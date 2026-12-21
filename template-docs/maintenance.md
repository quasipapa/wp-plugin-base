---
scope: base
---

# Maintenance of the base

How dependencies and security alerts of **wp-plugin-base itself** are handled.
The counterpart for derived plugins is `docs/operations/maintenance.md`.

## Dependency updates

- `.github/dependabot.yml` opens grouped pull requests once a week. Derived
  plugins inherit the same file.
- The toolchain follows `quasipapa/youtube-player`, where updates are proven
  first. Take over versions, `overrides` and lockfile together; differing sets
  bring back alerts that are already solved there.
- Direct dev dependencies are pinned exactly.
- Test updates in a throwaway clone, because `init:example` rewrites the
  checkout: `npm ci && npm run init:example && npm run check`, then
  `npm run test:local`.
- Derived plugins receive toolchain changes only with a base release. Add a
  migration note to `CHANGELOG.md` when they have to act.

## Changes from youtube-player

`quasipapa/youtube-player` is where tooling changes are proven first. The base
takes them over deliberately; it is not a live dependency.

1. Before a base release, list the commits since the last sync that change
   `scripts/`, `.github/`, `package.json`, the wp-env, Playwright, Vitest,
   ESLint, PHPCS or PHPUnit configuration, Composer files or `.gitignore`. The
   last sync record names its last reviewed commit.
2. Mark each commit as adopted, not applicable or deferred, with the reason,
   in a dated record in [`audits/`](audits/). Also compare the current files of
   both repositories, because several commits can change one file.
3. Adopt in a generic form: the slug and other names come from
   `plugin.config.json` through `scripts/lib/print-config.mjs` or `{{…}}`
   tokens, environment variables start with `WPPB_`, and versions that
   `package.json` already declares are read from there.
4. Add a migration note to `CHANGELOG.md` when plugins have to act, for example
   because a seeded file changes.

Last sync: [2026-12-20](audits/youtube-player-sync-2026-12-20.md), up to
youtube-player `523d69d`.

Changes in the other direction reach youtube-player only after it has moved
onto the base; that is a separate issue after WP7.

## Overrides

| Entry | Reason | Remove when |
| --- | --- | --- |
| `@wordpress/env` → `rimraf` 6.1.6 | `@wordpress/env` 12.3.0 asks for `rimraf` ^5.0.10, whose `glob` 10 brings in `minimatch` 9.0.9 (GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4). `rimraf` 6 keeps the CommonJS `rimraf()` export that `@wordpress/env` calls | it asks for `rimraf` 6 or later |
| `@wordpress/scripts` → `markdownlint-cli` | `@wordpress/scripts` 37.3.0 asks for ^0.49.1, which allows vulnerable `smol-toml` and `js-yaml` versions | it asks for a version without these ranges |
| `micromark-extension-math` → `katex` 0.19.0 | version 3.1.0 asks for ^0.16.0, which is vulnerable | it allows `katex` 0.18.2 or later |
| `qs` 6.16.2 | `express` below `@wp-playground/cli` asks for ~6.15.1, which is vulnerable | no package asks for 6.16.0 or older |
| `serialize-javascript` 7.1.4 | `copy-webpack-plugin` asks for ^7.0.3, which allows vulnerable versions | it asks for 7.1.3 or later |

The base adopted the `rimraf` override before youtube-player (#30), against the
usual order. youtube-player is to receive its toolchain from the base once it
has moved onto it. The override changes only the `rimraf` subtree of
`@wordpress/env` and was tested with `npm run test:local` and one run each of
`env:start`, `env:reset`, `env:stop` and `env:destroy`. A sync from
youtube-player keeps the override even though youtube-player lacks it.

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

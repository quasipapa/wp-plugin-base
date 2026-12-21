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
| `@wordpress/scripts` → `markdownlint-cli` | `@wordpress/scripts` 37.3.0 asks for ^0.49.1, which allows vulnerable `smol-toml` and `js-yaml` versions | it asks for a version without these ranges |
| `micromark-extension-math` → `katex` 0.19.0 | version 3.1.0 asks for ^0.16.0, which is vulnerable | it allows `katex` 0.18.2 or later |
| `qs` 6.16.2 | `express` below `@wp-playground/cli` asks for ~6.15.1, which is vulnerable | no package asks for 6.16.0 or older |
| `serialize-javascript` 7.1.4 | `copy-webpack-plugin` asks for ^7.0.3, which allows vulnerable versions | it asks for 7.1.3 or later |

## Remaining alerts

State of 2026-12-20. Of 19 open alerts, the toolchain update in the `Unreleased`
changelog section fixes 15. The other four have no fix within the version ranges
of the packages that bring them in. They concern development tools only, are not
part of any plugin ZIP, and the vulnerable function is never called.

| Alert | Package | Brought in by | Why it does not apply | Revisit when |
| --- | --- | --- | --- | --- |
| 14, 23 | `minimatch` 9.0.9 | `@wordpress/env` → `rimraf` 5 → `glob` 10 | `@wordpress/env` never uses the `glob` option of `rimraf` | `@wordpress/env` uses a `rimraf` with a patched `glob` |
| 25 | `glob` 10.5.0 | `@wordpress/env` → `rimraf` 5 | as above | as above |
| 25 | `glob` 7.2.3 | `@wordpress/scripts` → `npm-packlist` 3 | called without the vulnerable `ignore` option, and only by `wp-scripts plugin-zip`, which the base does not use | `npm-packlist` drops `glob` 7, or the base uses `plugin-zip` |
| 29 | `css-what` 6.2.2 | `@wordpress/scripts` → `cssnano` → `postcss-svgo` → `svgo` 3, and `@wordpress/scripts` → `@svgr/webpack` → `@svgr/plugin-svgo` → `svgo` 3 | `svgo` and `css-select` call only `parse()` and `isTraversal()`, never `stringify()` | `svgo` brings `css-what` 8.1.0 or later (`svgo` 4.1.0 is still on ^7, and `css-what` 7 and later are ESM-only) |

Dismissing an alert on GitHub is a maintainer decision. Use the reason
"vulnerable code is not actually used" and link to this table.

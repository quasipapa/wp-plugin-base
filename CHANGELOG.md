---
scope: base
---

# Changelog — wp-plugin-base

## Unreleased

### Changed

- Node.js 24.22.3 and npm 11.16.0 are the new minimum versions; CI uses the
  same Node.js release. `@wordpress/env` needs at least Node.js 24.18.
- Dev dependencies and `overrides` match the current `youtube-player` toolchain.
  This fixes 15 of 19 open Dependabot alerts, including the critical one for
  `vite`; [maintenance](template-docs/maintenance.md) explains the rest.
- `i18n:generate` and `i18n:check` run in a pinned WP-CLI 2.12.0 container and no
  longer need a running WordPress site. `WPPB_WP_ENV_CONFIG` is gone.
- The local Playwright server uses the version of `@playwright/test`.

### Added

- `.github/dependabot.yml` with grouped weekly updates and a cooldown.
- `Protect main` ruleset for the base repository; see
  [CI of the template](template-docs/ci.md#merging-into-main). Derived plugins
  do not inherit it.

### Fixed

- `jsdom` is an explicit dev dependency. Without it, npm 11 did not install it
  and `test:js` failed with `Cannot find package 'jsdom'`.
- The translation template names the real issue URL instead of the literal text
  `$REPO`.

### Migration for derived plugins

- Install Node.js 24.22.3 or later, then run `npm ci`.
- Run `npm run i18n:generate` and commit the catalogs.
- Remove `WPPB_WP_ENV_CONFIG` from your own scripts and workflows.

## v0.1.0

- Initial template: CI gate with change classes, release workflow, test pyramid
  (PHPUnit, Vitest jsdom + Browser Mode, Playwright), i18n pipeline, Plugin
  Check, documentation policy with base/project scope separation.
- `plugin.config.json` + `init-template.mjs` + `base-lock.json` for
  create/audit/upgrade.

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
- Files that every plugin edits are no longer managed, for example
  `package.json`, `composer.json`, `README.md`, `AGENTS.md`, `SECURITY.md` and
  the requirements. `template-meta/file-classes.json` replaces
  `managed-files.txt` and names the owner of every file.
- `init` takes the base version from `template-meta/base.json`. The option
  `--base-version` is gone, and unknown options are errors.
- `init` rejects values that lead to invalid files, for example the slug
  `3d-viewer`, before it changes anything.
- `base-lock.json` also records the base's `package.json` entries.

### Added

- `.github/dependabot.yml` with grouped weekly updates and a cooldown.
- Tests of the raw template in `template-tests/`.
- [Architecture](template-docs/architecture.md) and the first
  [decisions](template-docs/decisions/README.md) of the base.
- `npm run test:ci` validates `plugin.config.json` and `base-lock.json`.
- `Protect main` ruleset for the base repository; see
  [CI of the template](template-docs/ci.md#merging-into-main). Derived plugins
  do not inherit it.

### Fixed

- `jsdom` is an explicit dev dependency. Without it, npm 11 did not install it
  and `test:js` failed with `Cannot find package 'jsdom'`.
- The translation template names the real issue URL instead of the literal text
  `$REPO`.
- New plugins no longer contain the changelog of the base, the Composer name
  `quasipapa/example-plugin` or a description of the example plugin.
- Names with quotes, apostrophes or `&` produce valid JSON and XML files.
- `--license` reaches the package manifests, and catalogs are named after
  `--text-domain`.
- `format:check` passes after the documented setup steps, and the audit reports
  no drift.

### Migration for derived plugins

- Install Node.js 24.22.3 or later, then run `npm ci`.
- Run `npm run i18n:generate` and commit the catalogs.
- Remove `WPPB_WP_ENV_CONFIG` from your own scripts and workflows.
- The lock of a plugin created before this version does not match the new schema.
  No release contains the old format. Create test projects again.
- Replace the changelog of the base in `CHANGELOG.md` with your own, with
  `scope: project`, and add the file to `docsRootFiles` in `plugin.config.json`.
- Correct the name and description in `composer.json`.

## v0.1.0

- Initial template: CI gate with change classes, release workflow, test pyramid
  (PHPUnit, Vitest jsdom + Browser Mode, Playwright), i18n pipeline, Plugin
  Check, documentation policy with base/project scope separation.
- `plugin.config.json` + `init-template.mjs` + `base-lock.json` for
  create/audit/upgrade.

---
scope: project
---

# Version matrix

Authoritative supported-platform values. When a version changes, update the
authoritative configuration and every coupled reference together.

| Concern | Value | Applies to |
| --- | --- | --- |
| Base WordPress minimum | `6.6` | Lowest `Requires at least` a plugin may declare; see [platform minimum](#platform-minimum) |
| Base PHP minimum | `8.0` | Lowest `require.php` a plugin may declare; see [platform minimum](#platform-minimum) |
| Node.js minimum and CI selection | `24.22.3` | Local development, CI and release workflow |
| npm minimum | `11.16.0` | Local development |
| Composer | `2.9.5` | Local container commands and CI PHP jobs |
| WP-CLI for translation catalogs | `2.12.0` | `npm run i18n:generate` and `npm run i18n:check` |
| Playwright | see `@playwright/test` in `package.json` | Browser test package; `scripts/playwright-server.sh` starts the browser server in the same version |
| Daily WordPress | current stable release when provisioned | Local manual development |
| Daily PHP | `8.3` | Local manual development |
| Integration WordPress | `7.2` | Complete gate: isolated WordPress, browser and Plugin Check tests; equals `Tested up to` in `readme.txt` |
| Integration PHP | `8.3` | Complete gate: isolated WordPress, browser and Plugin Check tests |
| Minimum integration WordPress | the plugin's `Requires at least` | Minimum lane: WordPress E2E and Plugin Check on the plugin's minimum |
| Minimum integration PHP | the plugin's `require.php` | Minimum lane: WordPress E2E and Plugin Check on the plugin's minimum |
| CI PHP matrix | `8.0, 8.3` | PHP lint and unit jobs |
| GitHub runner | `ubuntu-24.04` | CI and release jobs |

`npm run check:docs` compares the concrete values with the configuration. Other
npm and Composer dependencies are not listed: `package.json`, `composer.json`
and `package-lock.json` are authoritative for them.

## Platform minimum

The plugin declares the WordPress and PHP versions it supports: `Requires at
least` in its main file and `require.php` in `composer.json`. Each is at least
the base minimum, which the managed `.wp-env.minimum.json` holds. To raise the
plugin's minimum, change these declarations and the ones that must equal them:
`readme.txt` (`Requires at least`, `Requires PHP`), the plugin header's
`Requires PHP`, `config.platform.php` in `composer.json` and NFR-001 in
`docs/requirements/quality.md`. `.wp-env.minimum.json` stays unchanged:
`scripts/wp-env.sh` starts the minimum environment on the plugin's versions.
`npm run check:docs` fails when a declaration differs or is below the base
minimum.

The CI PHP matrix (`.github/workflows/ci.yml`) is managed and starts at the base
minimum. A plugin that raises its PHP minimum changes the matrix too; the audit
then reports `ci.yml` as a local change.

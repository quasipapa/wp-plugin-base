---
scope: project
---

# Version matrix

The overview of the current platform, development, test and CI versions. The
configuration in the last column is authoritative; `npm run check:docs`
compares the concrete values of this table with it and with the references
that must agree with it.

| Concern | Value | Applies to | Authoritative configuration |
| --- | --- | --- | --- |
| Base WordPress minimum | `6.6` | Lowest `Requires at least` a plugin may declare; see [platform minimum](#platform-minimum) | `core` in `.wp-env.minimum.json` |
| Base PHP minimum | `8.0` | Lowest `require.php` a plugin may declare; see [platform minimum](#platform-minimum) | `phpVersion` in `.wp-env.minimum.json` |
| Node.js minimum and CI selection | `24.22.3` | Local development, CI and release workflow | `engines.node` in `package.json`; `NODE_VERSION` in the workflows must equal it |
| npm minimum | `11.16.0` | Local development | `engines.npm` in `package.json` |
| Composer | `2.9.5` | Local container commands and CI PHP jobs | `scripts/composer.sh`; `tools` in `.github/workflows/ci.yml` must equal it |
| WP-CLI for translation catalogs | `2.12.0` | `npm run i18n:generate` and `npm run i18n:check` | `scripts/i18n.sh` |
| Playwright | not repeated here | Browser test package; `scripts/playwright-server.sh` starts the browser server in the same version | `@playwright/test` in `package.json` |
| Daily WordPress | current stable release when provisioned | Local manual development | `.wp-env.json` |
| Daily PHP | `8.3` | Local manual development | `.wp-env.json` |
| Integration WordPress | `7.2` | Complete gate: isolated WordPress, browser and Plugin Check tests | `.wp-env.test.json`; `Tested up to` in `readme.txt` must equal it |
| Integration PHP | `8.3` | Complete gate: isolated WordPress, browser and Plugin Check tests | `.wp-env.test.json` |
| Minimum integration WordPress | the plugin's `Requires at least` | Minimum lane: WordPress E2E and Plugin Check on the plugin's minimum | `Requires at least` in the plugin header; `scripts/wp-env.sh` starts `.wp-env.minimum.json` on it |
| Minimum integration PHP | the plugin's `require.php` | Minimum lane: WordPress E2E and Plugin Check on the plugin's minimum | `require.php` in `composer.json`; `scripts/wp-env.sh` starts `.wp-env.minimum.json` on it |
| CI PHP matrix | `8.0, 8.3` | PHP lint and unit jobs | `php` matrix in `.github/workflows/ci.yml` |
| GitHub runner | `ubuntu-24.04` | CI and release jobs | `runs-on` in the workflows; all must agree |

The matrix lists a version when at least one of these applies:

- it defines the supported platform (WordPress, PHP);
- it is declared in more than one place, so `npm run check:docs` must keep the
  places in agreement (for example Node.js or Composer);
- it selects a runtime or a container environment (wp-env, CI runners, PHP
  matrix).

Other npm and Composer dependencies are not listed: `package.json`,
`composer.json` and the lockfiles are authoritative for them. Updating one
changes this matrix only when one of the criteria starts to apply.

When a version changes, update its authoritative configuration, every
reference that must agree with it and this matrix in the same change; follow
the [dependency updates](../operations/maintenance.md#dependency-updates). Which
other documents may keep exact values is defined in the
[documentation policy](../documentation-policy.md#required-reconstruction-detail).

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

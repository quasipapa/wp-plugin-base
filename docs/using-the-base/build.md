---
scope: project
---

# Build a plugin on wp-plugin-base

<a id="build-001"></a>

This guide creates a plugin from a release of wp-plugin-base and turns it into
your own. To take an existing plugin onto the base, see [adopt](adopt.md).

## 1. Create the plugin

The recommended way is the `create` command of the
[agent skill](skills.md). It checks everything first, then fetches the newest
release, initializes it, installs the npm and Composer packages, formats,
generates the translations,
commits, and publishes the plugin as a private GitHub repository. Run it from
the directory that should contain the plugin, outside other Git repositories:

```text
node <skill directory>/scripts/create.mjs --name "My Plugin" --slug my-plugin --dry-run
```

`--dry-run` stops before the repository is created. The result is the same as
that of the manual steps below.

## 2. Create it by hand

```bash
git clone --quiet --depth 1 --branch <tag> https://github.com/quasipapa/wp-plugin-base.git my-plugin
cd my-plugin
rm -rf .git
node scripts/init-template.mjs --name "My Plugin" --slug my-plugin \
  --author <you> --repo <you>/my-plugin
npm ci
npm run composer:install  # needs Docker; PHP tools for npm run check
npm run format         # wraps lines that long names make too long
npm run i18n:generate  # needs Docker; writes the catalogs for your plugin
git init --quiet -b main && git add -A
git commit --quiet -m "Create My Plugin from wp-plugin-base <tag>"
gh repo create <you>/my-plugin --private --source=. --remote=origin --push
```

`<tag>` is the newest [release](https://github.com/quasipapa/wp-plugin-base/releases),
for example `v0.2.0`.

`init-template.mjs` replaces the `{{PLACEHOLDER}}` tokens (name, slug, text
domain, namespace, prefix, author, repo, license), renames `plugin-main.php`
to `<slug>.php`, gives the plugin its own README, `AGENTS.md` and changelog, and
writes `template-meta/base-lock.json`. Start the development site with
`npm run env:start`.

The slug consists of lowercase words joined by dashes and starts with a letter.
The script stops before any change if a value is invalid. Text domain and PHP
prefix follow from the slug (`my_plugin`), the constant prefix is the PHP
prefix in upper case (`MY_PLUGIN`); set them with `--text-domain`, `--prefix`
and `--namespace` if you need others. A prefix needs at least three
characters. Keep both prefixes equal apart from case: Plugin Check detects one
prefix and reports names with the other as unprefixed.

The values live in `plugin.config.json`; all scripts and workflows read them
from there — never hardcode the slug in your own code.

## 3. Replace the example block with your own

The template ships a minimal dynamic block (`{{SLUG}}/example` in
`src/block.json`, rendered by `src/render.php`). Replace `src/`, the bootstrap
`{{SLUG}}.php` and `readme.txt` with your plugin code. Keep:

- `plugin.config.json` — single source for slug/text domain/packaging.
- `template-meta/` — base bookkeeping; do not edit by hand.
- the files listed under `managed` in `template-meta/file-classes.json` — change
  them only through a base upgrade (see [upgrade](upgrade.md)).

All other files are yours.

## 4. Requirements, docs, tests

- Write your requirements with stable IDs in `docs/requirements/` and record
  decisions as ADRs in `docs/architecture/decisions/`.
- Adapt the quality requirements and manual cases that come with the template,
  and close the known gaps in `docs/testing/coverage.md` as you add tests.
- Every change updates the docs in the same commit (`npm run check:docs`).
- Add tests at the cheapest reliable layer (see
  [test strategy](../testing/strategy.md)): PHPUnit for PHP, Vitest for JS
  (jsdom project by default, Browser Mode for component tests), Playwright for
  WordPress E2E. Keep at least one test in `tests/e2e/`: the minimum lane runs
  that directory on the declared WordPress minimum.

## 5. Verify

```bash
npm run check        # source gate: docs, format, lints, unit tests, i18n, build
npm run test:local   # full gate: wp-env integration, Plugin Check, Playwright, Browser Mode
npm run test:minimum # WordPress E2E and Plugin Check on the declared minimum
```

The [quality gates](../development/workflow.md#quality-gates) explain each
command. Open a PR; the CI gate must be green before merge.

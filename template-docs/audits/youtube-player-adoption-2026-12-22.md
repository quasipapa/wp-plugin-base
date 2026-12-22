---
scope: base
---

# Adoption inventory of youtube-player, 2026-12-22

D1 of [#21](https://github.com/quasipapa/wp-plugin-base/issues/21):
`quasipapa/youtube-player` compared with the base initialized with its values,
before it moves onto the base. youtube-player was only read.

Compared: the base at `6a22695` (v0.4.1; since the tag only `package-lock.json`
and base-only files changed) and youtube-player at `523d69d` (its `main`).

## Method

1. Wrote the [configuration](#configuration) and validated it against
   `template-meta/plugin.config.schema.json` with Ajv 8 (draft 2020-12, strict
   mode, Unicode patterns as `init-template.mjs` applies them).
2. In a throwaway clone of the base: `node scripts/init-template.mjs --name
   "YouTube Playlist Player" --slug yt-playlist-player --author quasipapa
   --repo quasipapa/youtube-player --prefix ytpp --namespace YTPP`, then
   replaced the generated `plugin.config.json` with the configuration below.
   Init has no options for `blockName`, `i18nUseMap` and the package and docs
   lists; it writes example values for them.
3. Compared every managed and seeded file, and the `package.json` keys of the
   lock, with youtube-player.
4. Simulated the adoption: a copy of youtube-player with the base's managed
   files, the configuration and the lock laid over it. There ran
   `check:docs`, `test:ci`, `check:versions`, `format:check`, `plugin:zip`,
   `test:plugin-check` and `i18n:check`.
5. Listed youtube-player's commits after `523d69d`, as in
   [maintenance](../maintenance.md#changes-from-youtube-player).

## Results

| Check | Result |
| --- | --- |
| Schema | Valid. The schema rejects no value. It checks only types and the patterns of the eight required keys, so steps 3 and 4 decide whether the scripts honour the other keys |
| Managed files (64) | 19 identical, 19 missing in youtube-player, 26 different. The issue's starting point counted 63 against the raw template; `docs/using-the-base/known-alerts.md` came later |
| `package.json` keys | 6 differences, all base ahead; see [package.json](#packagejson-keys) |
| ZIP | Byte-identical to the ZIP of youtube-player's own `build-zip.sh`: 22 entries, same content. With `CHANGELOG.md` added to `packageFiles`: 23 entries, `check:package` and `test:plugin-check` pass |
| `check:versions`, `format:check` | Pass |
| `test:plugin-check` | Passes the base's stricter gate (every finding fails, `THIRD_PARTY_NOTICES.md` staged): empty result table |
| `i18n:check` | Passes: the base's `i18n.sh` with `i18nUseMap` reproduces the committed catalogs |
| `test:ci` | 80 of 81 pass. The package test fails; see [`scripts/ci.test.mjs`](#managed-files) |
| `check:docs` | Fails: 56 files without `scope: project`, 16 links to anchors that only youtube-player's versions of managed documents have, and the platform ADR (see [`scripts/check-docs.mjs`](#managed-files)) |
| Commits after `523d69d` | None. The deferred agent-based Dependabot process (`dc80fa1`, `b98e858`) stays deferred: nothing new to prove it |

## Configuration

The `plugin.config.json` that youtube-player gets in D5:

```json
{
	"$schema": "./template-meta/plugin.config.schema.json",
	"name": "YouTube Playlist Player",
	"slug": "yt-playlist-player",
	"textDomain": "yt-playlist-player",
	"namespace": "YTPP",
	"prefix": "ytpp",
	"author": "quasipapa",
	"repo": "quasipapa/youtube-player",
	"license": "GPL-2.0-or-later",
	"mainFile": "yt-playlist-player.php",
	"readme": "readme.txt",
	"blockName": "yt-playlist-player/player",
	"i18nUseMap": {
		"src/edit.jsx": "build/index.js",
		"src/view.js": "build/view.js"
	},
	"packageFiles": [
		"yt-playlist-player.php",
		"readme.txt",
		"LICENSE",
		"THIRD_PARTY_NOTICES.md",
		"CHANGELOG.md"
	],
	"packageDirs": [ "build", "includes", "languages" ],
	"requiredPackageEntries": [
		"build/block.json",
		"build/render.php",
		"build/index.js",
		"build/index.asset.php",
		"build/index.css",
		"build/view.js",
		"build/view.asset.php",
		"build/style-index.css",
		"includes/class-ytpp-editor-preview.php",
		"includes/class-ytpp-player-sizing.php",
		"includes/class-ytpp-playlist-parser.php"
	],
	"docsRootFiles": [
		"AGENTS.md",
		".claude/agents/dependency-developer.md",
		"ANFORDERUNGEN-UND-UMSETZUNGSPLAN.md",
		"CHANGELOG.md",
		"README.md",
		"SECURITY.md",
		"THIRD_PARTY_NOTICES.md"
	]
}
```

Sources: plugin header, `src/block.json`, `scripts/build-zip.sh`,
`scripts/check-delivery.mjs`, `scripts/i18n.sh` (`--use-map`) and
`scripts/check-docs.mjs` of youtube-player. Differences to what init writes:
`blockName` (`/player`, not `/example`); `i18nUseMap` without `src/index.js`,
which has no translatable strings; three `includes/` entries; and `CHANGELOG.md`
in the docs list and in `packageFiles` per decision [C3](#decisions). No key is used for a
value the schema lacks; `blockName` is informational, no script reads it.

## Decisions

The maintainer decided on 2026-12-22:

| # | Question | Decision |
| --- | --- | --- |
| C1 | Generic content of youtube-player's versions of the managed documents | D3 adopts the generic parts into the base, with names from `plugin.config.json`, one owner per fact, and youtube-player's heading names where its documents link to them. Product parts move to youtube-player's own documents in D5 |
| C2 | Platform minimum (the ADR 0002 check) | Every plugin on the base has the base's minimum or a higher one that the plugin sets. D3 replaces the check of the hard-coded `docs/architecture/decisions/0002-…` file accordingly |
| C3 | Changelog | `CHANGELOG.md` is the only source, with the changes for users and developers; `README.md` links to it. A base script writes the current release from it into the `== Changelog ==` section of `readme.txt`, in the WordPress format, and a check fails when the two differ. Entries for developers only stand in a subsection that the script leaves out. `CHANGELOG.md` ships in the ZIP and holds the older releases, as the [WordPress readme guide](https://developer.wordpress.org/plugins/wordpress-org/how-your-readme-txt-works/) recommends under "File Size" for a separate changelog file |
| C4 | Roles of plugin-specific documents | Listed in the plugin's `docs/index.md`. The managed policy points there; youtube-player takes the policy unchanged |

Every other row below follows from the classification or from C1 to C4. The
maintainer accepted these proposals as written on 2026-12-22; their Decision
column says "accepted".

## Managed files

Kinds: **names** — disappears with the configuration; **yp ahead** — the base
should adopt it (D3); **base ahead** — youtube-player gets it with the adoption
(D5); **product** — product-specific. Diffs read from the base to
youtube-player.

Identical: `.editorconfig`, `.gitattributes`,
`.github/ISSUE_TEMPLATE/config.yml`, `.markdownlint.json`, `.prettierignore`,
`.wp-env.json`, `.wp-env.minimum.json`, `.wp-env.test.json`,
`eslint.config.cjs`, `phpcs.xml.dist`, `phpunit.xml.dist`,
`playwright.config.js`, `scripts/ci-gate.mjs`, `scripts/composer.sh`,
`scripts/markdown-contract.mjs`, `scripts/wp-env.sh` and the three files in
`tests/vitest/`.

| File | Kind | Difference | Proposal | Decision |
| --- | --- | --- | --- | --- |
| `.gitignore` | base ahead | Base ignores `/.wp-env.minimum.override.json` | Take the base's | accepted |
| `.github/ISSUE_TEMPLATE/bug-report.yml` | product | youtube-player sets `labels: ['type:bug']`; the label exists only in its repository | Take the base's; triage sets the label | accepted |
| `.github/ISSUE_TEMPLATE/work-item.yml` | names | Example IDs in a placeholder | Take the base's | accepted |
| `.github/dependabot.yml` | base ahead, product | youtube-player links ADR 0011 in two comments; its comment calls `markdown-it` an override, which it no longer is | Take the base's; the ADR link stays in youtube-player's `docs/operations/dependency-updates.md` | accepted |
| `.github/pull_request_template.md` | base ahead | Sharper single-source question (#33) | Take the base's | accepted |
| `.github/workflows/ci.yml` | base ahead, names | Base: `init:example` and `print-github-env.mjs` steps, `PACKAGE_ZIP`, `if-no-files-found: error`. Job names are the same, so the required checks still match | Take the base's | accepted |
| `.github/workflows/release.yml` | base ahead, names | Base: repository detection, `--verify-tag`, configured ZIP path, anchor `#naming` | Take the base's | accepted |
| `docs/development/setup.md` | yp ahead, base ahead | youtube-player: prerequisites (WSL 2, Ubuntu or Debian, Docker permissions, verification), environment commands, browsers for manual and automated tests, remote development, port exposure, long-running commands, IDE setup, overrides procedure (`npm ls --all`). Base: environment table with the minimum site, skipped install scripts, schema mirror for `make-pot` | D3 per C1. The dependency procedure goes to `maintenance.md#dependency-updates`, its owner in the base. Keep `#remote-development` | C1 |
| `docs/development/versions.md` | yp ahead, base ahead | youtube-player: column "Authoritative configuration" and the criteria for listing a version. Base: Playwright read from `package.json`. The base's `check-docs.mjs` reads youtube-player's four-column table without error | D3 per C1: add the column and the criteria | C1 |
| `docs/development/workflow.md` | yp ahead | Base: six lines. youtube-player: source locations, build, quality-gate table, `test:local` and `test:minimum` results, translations, change completion, stacked pull requests, version declarations | D3 per C1, generic: `src/`, `includes/`, `<slug>`; version list links to `releases.md#versions`. Keep `#quality-gates` and `#change-completion` | C1 |
| `docs/documentation-policy.md` | base ahead, product | Base: scopes, sharper single source. youtube-player: roles for `operations/agents/`, the MCP row, `project-history.md` as a dated record, IDEA links | Take the base's; D3 adds the pointer of C4 | C4 |
| `docs/operations/ci.md` | yp ahead, base ahead, product | youtube-player: class table, Documentation and Metadata jobs, final gate, `ci:full` label (implemented in the base's `classify-changes.mjs`, documented nowhere in the base), merging one pull request at a time. Base: protecting `main`. Product: required-check migration (#73), ADR links | D3 per C1; the ruleset commands also create the `ci:full` label. Keep `#change-classes-and-jobs` and `#merging-and-main-verification`. The migration stays in youtube-player's `docs/audits/ci-73.md` | C1 |
| `docs/operations/maintenance.md` | yp ahead, base ahead, product | Base: base updates, Dependabot table, known alerts. youtube-player: supported platforms, support and security process, monthly review list, rules for `overrides`, release cadence. Product: YouTube API and privacy checks, audit links | D3 per C1: support and security process, review list, `overrides` rules, cadence. D5 moves the product parts into a youtube-player document listed in its index (C4) | C1 |
| `docs/operations/releases.md` | base ahead, yp ahead | Base: publish procedure, rerun, naming. youtube-player: pre-release acceptance with a release audit record | D3 per C1: add "Pre-release acceptance". youtube-player's links to `#release-naming` and `#github-releases` change to `#naming` and `#publish` in D5 | C1 |
| `docs/testing/strategy.md` | base ahead, yp ahead, product | Base: Plugin Check section. youtube-player: purpose column, the two Vitest projects, limits of axe and test doubles; product purposes, the pilot of #80 | D3 per C1: purpose column and Vitest projects, generic. Product parts go to youtube-player's `docs/testing/automated.md` in D5 | C1 |
| `scripts/build-zip.sh` | names | Base reads `packageFiles` and `packageDirs` | Take the base's; the ZIP is byte-identical | accepted |
| `scripts/check-delivery.mjs` | names | Base reads the configuration | Take the base's; `check:versions` passes | accepted |
| `scripts/check-docs.mjs` | base ahead, product | Base: configuration, scope markers, optional documents, messages naming both places. Product: the platform ADR. The base reads `docs/architecture/decisions/0002-minimum-wordpress-and-dynamic-rendering.md`, which in youtube-player says WordPress 6.1 and is superseded by ADR 0009 (6.6): `platform ADR 0002: 6.1, but the plugin header (Requires at least): 6.6` | D3 per C2 | C2 |
| `scripts/ci.test.mjs` | base ahead, product | Base: six more tests. youtube-player: editorial path `ANFORDERUNGEN-UND-UMSETZUNGSPLAN.md`. The base's package test builds its fixture with `includes/example-a.php` to `-c.php` but requires `requiredPackageEntries` from the configuration, so it fails for any plugin that lists other entries: `Missing package entry: includes/class-ytpp-editor-preview.php` | D3: build the fixture from `packageFiles` and `requiredPackageEntries`, with a failing test first. Then take the base's | accepted |
| `scripts/classify-changes.mjs` | product | youtube-player counts `ANFORDERUNGEN-UND-UMSETZUNGSPLAN.md` as editorial | Take the base's: a change to that link stub then runs full CI, which is rare and safe | accepted |
| `scripts/i18n.sh` | names, base ahead | Base reads the configuration and loads the `make-pot` schemas from the GitHub mirror | Take the base's; `i18n:check` passes | accepted |
| `scripts/local-tests.sh` | names | `YTPP_KEEP_WP_ENV` and `ytpp-` container names; the base uses `WPPB_` | Take the base's; D5 renames the variable in youtube-player's documents | accepted |
| `scripts/minimum-tests.sh` | base ahead, names | Base fails without a test in `tests/e2e/` (youtube-player has one); `WPPB_` variables | Take the base's | accepted |
| `scripts/playwright-server.sh` | base ahead | Base reads the Playwright version from `package.json` | Take the base's | accepted |
| `scripts/plugin-check.sh` | base ahead | Base fails on every finding, stages `packageFiles`, ignores `unexpected_markdown_file` | Take the base's; the gate passes | accepted |
| `vitest.config.mjs` | names | Plugin name `ytpp-style-mock` | Take the base's | accepted |

Missing in youtube-player, all **base ahead**: the adoption adds them (D5).
D2 decides how.

| File | Proposal | Decision |
| --- | --- | --- |
| `docs/using-the-base/build.md` | Add | accepted |
| `docs/using-the-base/known-alerts.md` | Add | accepted |
| `docs/using-the-base/skills.md` | Add | accepted |
| `docs/using-the-base/upgrade.md` | Add | accepted |
| `scripts/base-audit.mjs` | Add | accepted |
| `scripts/base-upgrade.mjs` | Add | accepted |
| `scripts/composer-hash.test.mjs` | Add | accepted |
| `scripts/init-template.mjs` | Add; in a plugin it does nothing | accepted |
| `scripts/lib/base-release.mjs` | Add | accepted |
| `scripts/lib/composer-hash.mjs` | Add | accepted |
| `scripts/lib/config.mjs` | Add | accepted |
| `scripts/lib/file-classes.mjs` | Add | accepted |
| `scripts/lib/print-config.mjs` | Add | accepted |
| `scripts/lib/print-github-env.mjs` | Add | accepted |
| `scripts/lib/upgrade-plan.mjs` | Add | accepted |
| `scripts/upgrade-plan.test.mjs` | Add | accepted |
| `template-meta/base-lock.schema.json` | Add | accepted |
| `template-meta/file-classes.json` | Add | accepted |
| `template-meta/plugin.config.schema.json` | Add | accepted |

## package.json keys

All **base ahead**; youtube-player takes them through the lock (D5).

| Key | Base | youtube-player |
| --- | --- | --- |
| `scripts.init:example` | runs `init-template.mjs` with the example values | missing; the base workflows call it, in a plugin it does nothing |
| `scripts.lint:js` | `--no-error-on-unmatched-pattern` | without |
| `scripts.test:js:browser` | `--passWithNoTests` | without |
| `scripts.test:browser` | `--pass-with-no-tests` | without |
| `devDependencies.ajv` | `8.20.0` | missing |
| `overrides.@wordpress/env` | `rimraf` 6.1.6 | missing |

`version` and `description` are the plugin's own. D5 updates
`package-lock.json` to the new keys.

## Seeded files

Seeded files belong to the plugin: youtube-player keeps its version unless a
row says otherwise. Identical: `LICENSE`, `composer.lock`.

| File | Difference | Proposal | Decision |
| --- | --- | --- | --- |
| `SECURITY.md` | Names YouTube and private playlist IDs | Keep | accepted |
| `THIRD_PARTY_NOTICES.md` | YouTube notice instead of the base's sentence | Keep | accepted |
| `composer.json` | Description | Keep | accepted |
| `docs/architecture/decisions/README.md` | Missing; youtube-player indexes its ADRs in `docs/architecture/overview.md`, which `check-docs.mjs` checks | Add the base's skeleton in D5 | accepted |
| `docs/architecture/overview.md`, `docs/ideas.md`, `docs/index.md`, `docs/requirements/product.md`, `docs/requirements/quality.md`, `docs/roadmap.md`, `docs/testing/automated.md`, `docs/testing/coverage.md`, `docs/testing/manual-acceptance.md`, `docs/traceability.md` | Product content; no `scope: project` frontmatter | Keep; D5 adds the frontmatter. `docs/index.md` gets the roles of C4 | C4 |
| `docs/audits/` | youtube-player's records and index | Keep; D5 adds the frontmatter | accepted |
| `languages/` | One more JSON catalog (`view.js`) | Keep | accepted |
| `package-lock.json` | Product dependencies | Keep; D5 updates it for the [package.json keys](#packagejson-keys) | accepted |
| `package.json` | Version, description | Keep; the lock entries follow the base | accepted |
| `plugin-main.php` | Is `yt-playlist-player.php` | Keep | accepted |
| `plugin.config.json` | Missing | Add the [configuration](#configuration) in D5 | accepted |
| `readme.txt` | Product text; `License: GPLv2 or later`, which `check-delivery.mjs` accepts | Keep. Its `== Changelog ==` section is generated from `CHANGELOG.md` and holds the current release | C3 |
| `src/`, `tests/e2e/`, `tests/unit/` | Product code and tests | Keep | accepted |
| `tests/bootstrap.php` | `@package` and script handles of `/player` | Keep | accepted |
| `AGENTS.md` (from `template-meta/project/`) | Product version with project structure and Git workflow | Keep; D5 takes the base's rules on managed files and `docs/using-the-base/` | accepted |
| `CHANGELOG.md` (from `template-meta/project/`) | Missing | Add in D5 with the history of `readme.txt`, in the format of the D3 script. List it in `packageFiles`, so that the ZIP ships it: `check-delivery.mjs` and `build-zip.sh` read the list, and Plugin Check passes because `plugin-check.sh` ignores `unexpected_markdown_file` | C3 |
| `README.md` (from `template-meta/project/`) | Product version; its project status points to the changelog in `readme.txt` | Keep; point to `CHANGELOG.md` instead | C3 |

## Files the base does not know

All product-specific; youtube-player keeps them.

| Files | Place in the base | Decision |
| --- | --- | --- |
| `includes/`, `assets/js/`, `tests/accessibility/`, `tests/responsive/` | None needed: `lint:js` already covers `assets/js`, the Playwright configuration all of `tests/`, `includes` is a package directory | accepted |
| `docs/architecture/development.md`, `layout.md`, `runtime.md`, decisions 0001 to 0013 | Roles exist in the policy (`architecture/`) | accepted |
| `docs/requirements/accessibility.md`, `privacy.md` | Role exists (`requirements/`) | accepted |
| `docs/user/`, `docs/integrations/`, `docs/operations/site-configuration.md` | Roles exist | accepted |
| `docs/operations/dependency-updates.md`, `docs/operations/agents/`, `.claude/agents/dependency-developer.md` | Agent process, deferred at the last sync; roles per C4 | C4 |
| `docs/mcp/` | Roles per C4 | C4 |
| `docs/project-history.md` | Dated record; role per C4 | C4 |
| `ANFORDERUNGEN-UND-UMSETZUNGSPLAN.md` | German link stub kept for old links; checked through `docsRootFiles` | accepted |

## Extension points

The issue named candidates; the inventory needs fewer:

- Traceability and coverage checks in `check-docs.mjs`: none needed. They run
  when `docs/traceability.md` and `docs/testing/coverage.md` exist, and pass
  for youtube-player.
- Plugin-specific tests next to `scripts/ci.test.mjs`: none needed.
  `test:ci` runs `scripts/*.test.mjs`, so a plugin-owned test file there is
  picked up; youtube-player has none.
- Extra entries for `check-delivery.mjs`: `requiredPackageEntries` suffices
  once the package test reads it (D3).
- Needed: the platform minimum (C2) and the pointer to plugin-specific
  document roles (C4).

## Work for D3

1. `scripts/ci.test.mjs`: build the package fixture from the configuration.
2. Platform minimum per C2. To design: where the base's minimum lives, how a
   plugin sets a higher one, and `.wp-env.minimum.json`, which is managed but
   must follow the plugin's minimum. A new configuration key needs a schema
   change.
3. Policy: plugin-specific document roles in `docs/index.md` (C4), with a
   place for them in the seeded `docs/index.md`.
4. Managed documents per C1: `setup.md`, `workflow.md`, `ci.md` (with creating
   the `ci:full` label), `releases.md`, `maintenance.md`, `versions.md`,
   `testing/strategy.md`.
5. The seeded `template-meta/project/AGENTS.md` installs with `npm install`;
   `setup.md` requires `npm ci`. Make it `npm ci`.
6. `scripts/plugin-check.sh` gives `THIRD_PARTY_NOTICES.md` as the only reason
   for ignoring `unexpected_markdown_file`. Word it for every Markdown file in
   `packageFiles`, such as youtube-player's `CHANGELOG.md`.
7. Changelog per C3: a managed script that writes the current release of
   `CHANGELOG.md` into the `== Changelog ==` section of `readme.txt`
   (`= <version> =`, `* …`), leaving out the subsection for developers, and a
   check that fails when they differ, run by `npm run check`. Define the
   format of `CHANGELOG.md` it reads; the seeded `CHANGELOG.md` follows it,
   and the seeded `readme.txt`, which has no `== Changelog ==` section yet,
   gets one. `docs/operations/releases.md` names the step, and new plugins
   list `CHANGELOG.md` in `packageFiles`. Migration note for existing
   plugins.

## Work for D5

Besides the decisions above: `scope: project` frontmatter for 56 documents,
and the 16 links to anchors that D3 does not keep.

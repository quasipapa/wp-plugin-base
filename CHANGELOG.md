---
scope: base
---

# Changelog — wp-plugin-base

## Unreleased

### Added

- The record of the rollout of v0.6.0 to wppb-acceptance and godio-import
  (`template-docs/audits/rollout-v0.6.0-2026-12-27.md`), with what the
  migration notes left out (#58).

### Changed

- The example block declares Block API version 3, and its E2E test edits the
  block inside the iframed editor canvas (#69). Before, the test did not notice
  a block that breaks in the iframe.
- Plugin Check no longer ignores `block_api_version_too_low` (#69). WordPress
  reports lower versions as deprecated since 6.9, and since 7.1 the post editor
  is always iframed, regardless of the API version
  ([dev note](https://make.wordpress.org/core/2026/08/03/iframed-editor-changes-in-wordpress-7-1/)).

### Fixed

- The login in the E2E test of the example block waits until WordPress has
  focused the username field. Before, the password could land in that field, and
  the test timed out now and then.

### Migration for derived plugins

- `npm run test:plugin-check` fails after the upgrade while a block of your
  plugin declares an `apiVersion` below 3. An upgrade does not change your
  block: set `"apiVersion": 3` in its `block.json` yourself and follow the
  [migration guide](https://developer.wordpress.org/block-editor/reference-guides/block-api/block-api-versions/block-migration-for-iframe-editor-compatibility/).
  Scripts that reach the block through the global `document` or `window` do not
  find it in the iframe.
- With version 3, the editor canvas is an iframe on older WordPress versions
  too, unless another block or a meta box prevents it. E2E tests that look for
  the block in the editor must search in `iframe[name="editor-canvas"]`.
  `tests/e2e/example-block.pw.js` in the base shows how.
- If your own E2E tests log in through `wp-login.php`, copy the wait for the
  focused username field from the same file. `tests/e2e/` is seeded, so an
  upgrade does not change it.

## v0.6.0

### Added

- `base-audit.mjs` and the upgrade pull request list what an upgrade leaves to
  the plugin (#57): seeded files whose template changed between the two
  releases, and the plugin's documents that link to a managed document which
  the upgrade updates or removes. The audit has both in `--json` too, as
  `seededFiles` and `linkingDocuments`. See "Files to review yourself" in
  `docs/using-the-base/upgrade.md`.
- `npm run check:docs` fails when `README.md` links to one specific release of
  the plugin's own repository, because such a link goes stale with the next
  release (#57). The rule is in `docs/operations/releases.md`.
- The managed documents define terms and structures that every plugin needs
  (#53):
  - `docs/documentation-policy.md`: the structure of an ADR and its index in
    `docs/architecture/overview.md`; and the rule that a plugin's own document
    links to a managed document instead of describing what managed files do.
  - `docs/operations/releases.md`: path and contents of a release record,
    `docs/audits/releases/<version>.md`.
  - `docs/testing/strategy.md`: the coverage status values, and why suites that
    do not depend on the WordPress version run only once.
  - `docs/operations/ci.md`: a diagram of the CI jobs and the release.
- New plugins start with six more quality requirements, NFR-002 to NFR-007
  (input and output safety, internationalization, locked dependencies, layered
  verification, reproducible release ZIP, license and provenance), and the
  manual cases MAN-001 (localization) and MAN-002 (installation of the release
  ZIP). `docs/testing/coverage.md` names their evidence and known gaps (#56).
- Two managed documents hold the guidance that is the same for every plugin, so
  that corrections and new links arrive with an upgrade (#54,
  `template-docs/decisions/0013-managed-agent-rules.md`):
  - `docs/reading-guide.md`: reading paths by role, sources of truth and links to
    every managed document, including `docs/using-the-base/adopt.md`, which the
    index lacked.
  - `docs/development/agent-rules.md`: working rules, commands and definition of
    done for coding agents.
- ADRs 0014 to 0018 of the base record why the managed tooling is as it is: the
  layered quality gate, the reproducible release ZIP, the documentation and
  metadata checks in CI, Vitest, and verified `main` commits (#55). The
  decisions were made in youtube-player and so far documented only there. See
  the [index](template-docs/decisions/README.md).
- `template-docs/ci.md` describes how to try a change to the CI classification
  with probe pull requests (#55).

### Changed

- The seeded `docs/index.md` lists only the plugin's own documents, and the
  seeded `AGENTS.md` keeps the plugin's values, its own rules and the most
  important prohibitions. Both link to the new managed documents (#54).
- The toolchain takes the updates that youtube-player merged on 2026-12-27:
  `@wordpress/scripts` 38.0.1 (with `stylelint` 18), `@wordpress/eslint-plugin`
  30.0.1, `@wordpress/env` 12.4.1, minor updates of the other `@wordpress/*`
  packages, `@playwright/test` 1.66.1, `markdown-it` 15.1.1 and
  `shivammathur/setup-php` 2.41.0 in `ci.yml`. `package-lock.json` has the same
  versions as in youtube-player.
- Removing or renaming a heading or an anchor in a managed document counts as a
  breaking change of the base, unless the old anchor stays (#55). See
  `template-docs/releases.md`.

### Fixed

- `npm run check:docs` reports each file of `docsRootFiles` that does not exist
  as an error that names the file and the configuration key, and checks the
  other files. Before, it stopped with a stack trace (#51).
- `npm run lint:php` and Plugin Check now check the escaping of the message in
  the example block. A `phpcs:ignore` comment for the wrapper attributes in
  `src/render.php` covered the message as well, because both were on one line.

### Migration for derived plugins

- If `README.md` links to `releases/tag/v…` or `releases/download/v…` of your
  own repository, link to `https://github.com/<owner>/<repo>/releases` instead.
  `npm run check:docs` names the lines.
- Name new release records `docs/audits/releases/<version>.md`. Existing
  records can keep their names; other records are still named
  `<topic>-<YYYY-MM-DD>.md`.
- Use the status values `automated`, `combined`, `manual required` and
  `partial` in `docs/testing/coverage.md`.
- If your own documents define the coverage status values or the structure of
  ADRs or release records, or describe the CI and release flow or other managed
  files, replace those parts with links to the managed documents. The templates
  of `docs/architecture/overview.md`, `docs/architecture/decisions/README.md`,
  `docs/audits/index.md`, `docs/testing/automated.md` and
  `docs/testing/coverage.md` show the links.
- `docs/index.md` and `AGENTS.md` are seeded. Replace their generic parts, which
  no upgrade corrects, with links to the new managed documents:
  - `docs/index.md`: link to `reading-guide.md` at the top. Remove the entries
    for managed documents (the sections "Using the base", "Development" and
    "Operations", and "Strategy" under "Testing"), the paragraph on
    documentation scopes, the link to WordPress/agent-skills, and your own
    versions of the reading paths and the sources of truth. Keep the entries for
    your plugin's documents, also those in the directories of these sections,
    and the section "Plugin-specific documents".
  - `AGENTS.md`: tell agents at the top to read
    `docs/development/agent-rules.md` before the first change. Remove "Binding
    guidelines", "Working rules for agents", "Commands" and "Definition of done
    for agent tasks", except for the rules, commands and exceptions that only
    your plugin has. Keep the project values and the prohibitions: no edits to
    managed or generated files, no force-push, no commits on `main`.
  - The template of `AGENTS.md` (`template-meta/project/AGENTS.md` in the base)
    and `docs/index.md` show the result. `npm run check:docs` names links to
    headings that you removed.
- The new quality requirements and manual cases are only in the templates of
  new plugins. Your plugin keeps its files; copy what you need, with the next
  free IDs of your plugin and a row in `docs/testing/coverage.md` for each.
- If your `src/render.php` still has `get_block_wrapper_attributes()` with its
  `phpcs:ignore` comment and other output on one line, move the other output to
  its own line. Otherwise no check notices when its escaping is missing.
- An upgrade runs with the scripts your plugin already has. The new report
  sections therefore appear from the upgrade after this one.
- Run `npm run lint:js` and `npm run lint:css` after the upgrade. The new major
  versions add rules: Stylelint 18 checks SCSS with `@stylistic/scss/*`, so
  `@stylistic/*` overrides and `stylelint-disable` comments for SCSS need the
  new names. ESLint reports `sprintf` calls whose number of values does not
  match the format string as errors, and combined translated strings as
  warnings.

## v0.5.1

### Added

- The acceptance record
  (`template-docs/audits/wppb-acceptance-2026-12-21.md`) covers the fourth
  upgrade of the test plugin, from v0.4.1 to v0.5.0 (D4 of #21), and five
  Dependabot alerts that advisories of the same day raised (finding 18).
- `docs/using-the-base/known-alerts.md` lists the three `domutils` 3.2.2
  advisories (GHSA-42h4-gpjh-8xhf, GHSA-qx47-vpjg-465w,
  GHSA-pvqx-4ghw-x6gp) with a dismissal comment. The fix, `domutils` 4.1.0,
  is outside the range that `css-select` 5 under `svgo` 3 allows, and `svgo`
  never runs `domutils` code.
- `docs/operations/ci.md` describes how a plugin adds triggers and jobs in a
  workflow file of its own instead of changing the managed `ci.yml`, with a
  weekly run as the example.

### Changed

- #22 is decided: `ci.yml` and `release.yml` stay managed files, and the base
  gets no reusable workflows or composite actions. The evidence from three
  plugins and the reasons are in
  `template-docs/decisions/0012-managed-workflows.md`. It also corrects finding
  6 of the acceptance record: **CI gate** fails while an upgrade conflict leaves
  out a new required job.
- `AGENTS.md` asks agents to reproduce bugs that delete or change files in a
  throwaway clone or worktree too, created with `--detach` because `main` is
  checked out, and to chain the steps with `&&` from the `cd` on.
- `template-docs/maintenance.md` describes the new direction of changes since
  youtube-player adopted the base (D6 of #21): managed files flow from the base
  to the plugins, and changes a plugin makes first are taken from its audit's
  `locally-modified` entries before each base release. The release pull
  request lists these decisions (`template-docs/releases.md`). The
  commit-based sync with youtube-player ends; its record of 2026-12-20 is
  closed.
- #18 is decided: plugins get no scheduled check for base releases. The
  reason and the condition to revisit are in
  `template-docs/audits/wppb-acceptance-2026-12-21.md`.

### Fixed

- `package-lock.json` takes `postcss-selector-parser` 6.1.6 and 7.2.1 instead
  of 6.1.5 and 7.1.7 (GHSA-67xj-gfww-g738, medium), development dependencies
  of the `@wordpress/scripts` toolchain. New plugins start without this alert.

### Migration for derived plugins

- `package-lock.json` is seeded, so the upgrade does not change it. Merge
  Dependabot's pull request for `postcss-selector-parser`, or run
  `npm update postcss-selector-parser` and commit `package-lock.json`.
- Dismiss open `domutils` alerts as described in
  `docs/using-the-base/known-alerts.md`.
- Optional: if you added a trigger or a job to `ci.yml`, move it to a workflow
  file of your own, as "Workflows of the plugin" in `docs/operations/ci.md`
  describes, and take the base's `ci.yml`.

## v0.5.0

### Added

- The record of the end-to-end acceptance test
  (`template-docs/audits/wppb-acceptance-2026-12-21.md`) covers the third
  upgrade of the test plugin, from v0.4.0 to v0.4.1, and a new alert for
  `http-cache-semantics` that it raised.
- The adoption inventory of `youtube-player`
  (`template-docs/audits/youtube-player-adoption-2026-12-22.md`, D1 of #21):
  its `plugin.config.json`, every managed and seeded file classified against
  the base initialized with its values, the maintainer's decisions and the
  work for D3.
- Adoption of the base by an existing plugin (D2 of #21,
  [ADR 0010](template-docs/decisions/0010-adopt-from-base-checkout.md)):
  `scripts/base-adopt.mjs` (base-only) runs from a clone of a release tag in a
  plugin that has a `plugin.config.json` but no lock. It adds the managed files
  and the base's `package.json` entries, keeps every file the plugin already
  has as a reported conflict, writes the lock and opens a pull request from
  `base/adopt-<tag>`. The report also lists files the base does not know and
  seeded files the plugin lacks. `--dry-run` only prints the report. The guide
  is the new managed `docs/using-the-base/adopt.md`; the skill points to it.
- `CHANGELOG.md` is a plugin's only changelog (decision C3 of #21, D3). The new
  managed `scripts/readme-changelog.mjs` (`npm run changelog:readme`) writes
  the release of the `Stable tag` into `== Changelog ==` of `readme.txt`,
  without the entries under `### For developers`; `check:docs` fails when the
  two differ. `docs/operations/releases.md` defines the format and names the
  step. New plugins ship `CHANGELOG.md` in the ZIP (`packageFiles`), their
  `CHANGELOG.md` has a section `## 0.1.0`, their `readme.txt` a
  `== Changelog ==` section, and their `README.md` links to the changelog.

### Changed

- Upgrade and adoption share the steps that apply a release on a branch, now in
  `scripts/lib/base-release.mjs`. When only the push or the pull request fails,
  the message says "The change is committed" instead of "The upgrade is
  committed".
- The acceptance record states that the test plugin has no open Dependabot
  alert any more: finding 16 says how each alert of finding 10 was closed.
- The roles of a plugin's own kinds of documents, such as agent procedures or a
  project history, are listed in its `docs/index.md` (decision C4 of #21, D3).
  The managed `docs/documentation-policy.md` points there, and the seeded
  `docs/index.md` has a section "Plugin-specific documents" for them.
- A plugin may declare a WordPress or PHP minimum above the base's in its own
  files only (decision C2 of #21, D3;
  [ADR 0011](template-docs/decisions/0011-plugin-platform-minimum.md)). The
  base's minimum stays in the managed `.wp-env.minimum.json`; `check:docs`
  requires the plugin header's `Requires at least` and `composer.json`'s
  `require.php` to be at least that, and `scripts/wp-env.sh` runs the minimum
  lane on the plugin's versions through the new managed
  `scripts/lib/platform-minimum.mjs`. `docs/development/versions.md` lists the
  base minimum ("Base WordPress minimum", "Base PHP minimum") and explains how
  to raise the plugin's. `check:docs` no longer reads
  `docs/architecture/decisions/0002-minimum-wordpress-and-dynamic-rendering.md`.
- The managed operations documents take the generic parts of youtube-player's
  versions (decision C1 of #21, D3). `docs/operations/ci.md` describes the
  change classes and their jobs, the Documentation and Metadata jobs, the
  final gate, the `ci:full` label, merging one pull request at a time and
  stacked pull requests; the commands under "Protecting main" also create the
  `ci:full` label. `docs/operations/maintenance.md` adds the supported
  platforms, the support and security process, rules and a procedure for
  `overrides`, a regular review list and the release cadence.
  `docs/development/versions.md` names the authoritative configuration of
  each row and the criteria for listing a version.
- The managed development and testing documents take the generic parts of
  youtube-player's versions as well (C1, D3). `docs/development/setup.md`
  covers the prerequisites (WSL 2, Ubuntu or Debian, Docker permissions,
  verification), the environment commands, browsers for manual and automated
  tests, remote development with port forwarding and port exposure, and the
  IDE. `docs/development/workflow.md` describes the source locations, a table
  of the quality gates, the translation procedure and change completion.
  `docs/operations/releases.md` adds a pre-release acceptance with a dated
  release record. `docs/testing/strategy.md` names the purpose of each layer,
  the two Vitest projects and the limits of the test layers.

### Fixed

- `package-lock.json` takes `http-cache-semantics` 4.3.0 instead of 4.2.0
  (GHSA-f27v-pv5m-c5g6, high), a development dependency through
  `@wordpress/env`, `got` and `cacheable-request`. New plugins start without
  this alert.
- The package test in `scripts/ci.test.mjs` builds its ZIP fixture from
  `packageFiles` and `requiredPackageEntries`, and checks that each of them is
  required. Before, it used the example block's entries, so `test:ci` failed
  for every plugin that listed other required entries, such as its own
  classes in `includes/` (D3 of #21).
- New plugins install with `npm ci`, as `docs/development/setup.md` requires:
  the seeded `AGENTS.md` and `README.md` said `npm install`, and `README.md`
  left out `npm run composer:install`.
- `scripts/plugin-check.sh` gives the reason for ignoring
  `unexpected_markdown_file` for every Markdown file in `packageFiles`, such as
  a shipped `CHANGELOG.md`, not only for `THIRD_PARTY_NOTICES.md`.

### Migration for derived plugins

- **`check:docs` fails after the upgrade until the changelog follows the new
  format.** `CHANGELOG.md` and `readme.txt` are seeded, so do it by hand: give
  `CHANGELOG.md` a section `## <version>` for the `Stable tag` of `readme.txt`,
  in the format of `docs/operations/releases.md#changelog`, with the history of
  your `readme.txt` in older sections. Release headings have no `v`
  (`## 1.2.0`, not `## v1.2.0`), and a release section holds only list items
  and the subsection `### For developers`: turn other text into list items.
  `check:docs` names the first line it rejects. Then run
  `npm run changelog:readme` and commit both files. To ship the changelog in
  the ZIP, add `CHANGELOG.md` to `packageFiles` in `plugin.config.json`.
- `docs/index.md` is seeded. If your plugin has documents whose role the
  policy does not name, add a section "Plugin-specific documents" to it and
  list them there, one line each.
- If your plugin raised its minimum by editing `.wp-env.minimum.json`, the
  upgrade reports a conflict there. Take the base's file: the minimum lane
  now reads your plugin header and `composer.json`.
- `package-lock.json` is seeded, so the upgrade does not change it. Merge
  Dependabot's pull request for `http-cache-semantics`, or run
  `npm update http-cache-semantics` and commit `package-lock.json`.
- `AGENTS.md` and `README.md` are seeded. If yours install with
  `npm install`, write `npm ci` and add `npm run composer:install` where it
  is missing.
- To use the `ci:full` label, create it once with the `gh label create`
  command in `docs/operations/ci.md#protecting-main`. CI already honours the
  label; only its creation is new.

## v0.4.1

### Added

- The record of the end-to-end acceptance test
  (`template-docs/audits/wppb-acceptance-2026-12-21.md`) covers the second
  upgrade of the test plugin, from v0.3.0 to v0.4.0.
- The base documentation names the test plugin `quasipapa/wppb-acceptance`, in
  which the base is tested end to end (`template-docs/README.md`).
- `docs/using-the-base/known-alerts.md` (managed) lists the known Dependabot
  alerts that the base cannot fix (`css-what` in development tools), with the
  reason, the "revisit when" condition and the recommended dismissal. Every new
  plugin repository starts with this alert open. The skill's `create` points to
  the list in its final report.

### Changed

- The single-source rule of `docs/documentation-policy.md` also covers lists of
  facts (versions, alerts, settings, paths). Before writing, search for an
  existing owner; when content moves to a new owner, the same change replaces
  the old copy with a link. The pull request template asks for both. The
  base's `AGENTS.md` and the plugins' `AGENTS.md` point to the rule.

### Fixed

- The override `"@wordpress/env": { "rimraf": "6.1.6" }` removes `minimatch`
  9.0.9 (GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4), which `@wordpress/env`
  brought in through `rimraf` 5 and `glob` 10. `rimraf` 6 brings `glob` 15 and
  `minimatch` 11.0.19 or later. `css-what` remains the only known alert.
- `template-docs/maintenance.md` no longer keeps its own table of the remaining
  alerts, which named only `cssnano` as the path of `css-what` and differed
  from `docs/using-the-base/known-alerts.md`. It points to that file instead.

### Migration for derived plugins

- The upgrade adds the `rimraf` override to `package.json` and updates
  `package-lock.json`; run `npm ci` afterwards. Alerts for
  GHSA-g3hv-75wg-m249 and GHSA-c859-jr93-m5j4 (`minimatch` 9.0.9) no longer
  apply once the updated lockfile is on the default branch.
- Plugins with an open alert for GHSA-4x64-245j-54h4 (`css-what`) can dismiss
  it after the upgrade as described in `docs/using-the-base/known-alerts.md`.
  This is optional.
- `AGENTS.md` is seeded, so existing plugins do not get the pointer to the
  single-source rule. To adopt it, add to the first binding guideline: "Each
  fact has one owning document
  ([single source](docs/documentation-policy.md#single-source)): link to it
  instead of copying it." Optional; the managed documentation policy applies
  either way.

## v0.4.0

### Added

- `docs/operations/maintenance.md` says when to check for base releases: watch
  the base's releases and run the audit before every plugin release. The
  release guide starts with the audit.
- Record of the end-to-end acceptance test with a real plugin:
  `template-docs/audits/wppb-acceptance-2026-12-21.md`.

### Changed

- **Breaking for plugins:** every Plugin Check error and warning fails
  `npm run test:plugin-check`, and with it `npm run test:local`,
  `npm run test:minimum`, CI and the release. `wp plugin check` exits
  successfully even when it reports errors, so until now no Plugin Check
  finding failed the gate. `scripts/plugin-check.sh` now requires Plugin
  Check's success line. It also ignores `unexpected_markdown_file`, which
  `THIRD_PARTY_NOTICES.md` triggers, and gives the reason for every ignored
  code.
- `init` derives the constant prefix (`namespace`) from the PHP prefix in upper
  case: `MY_PLUGIN` instead of `MYPLUGIN`. Plugin Check guesses the prefix from
  the declared names and drops a candidate that occurs only once, so it took
  `MYPLUGIN` from the two constants and reported the block function and the
  render variable of every new plugin with a dash in its slug as unprefixed.
- The base release (`base-release.yml`) also runs the minimum lane,
  `npm run test:minimum`, as the plugin release does. Before, only CI on `main`
  ran it before a tag.
- When declared versions disagree, `npm run check:docs` names both files and
  both values, for example
  `readme.txt (Tested up to): 6.6, but .wp-env.test.json (core): 7.2`. Before,
  one mismatch gave two messages with opposite values and no file names.
- The release guide asks to run `npm run i18n:generate` after raising the
  version, because the translation template names it.
- `scripts/i18n.sh` loads `block-i18n.json` and `theme-i18n.json` from the
  GitHub mirror of wordpress-develop. WP-CLI fetches them from
  develop.svn.wordpress.org and aborts when that host does not answer, which
  failed `npm run check`, `npm run test:local`, CI and `create`. If the mirror
  cannot be reached, WP-CLI downloads them itself as before.
- The PHP example test no longer repeats the version number, so raising the
  version no longer breaks `npm run test:php`. `npm run check:versions` already
  compares the constant with the plugin header.

### Fixed

- The skill's `create` (from #20 S3):
  - Ctrl+C or SIGTERM during the clone or `init` removes the temporary
    `.wppb-create-*` directory and stops the running command; create exits
    with 130 or 143. Before, both stayed behind.
  - A `--dir` below a file or in a directory without write access stops with a
    message instead of a stack trace.
  - If `gh auth status` cannot reach GitHub, the message says so and shows the
    error from `gh`. Before, every failure was reported as "gh is not logged
    in".
  - create stops if the target lies inside another Git work tree, for example
    when it runs in a clone of the base. The new option `--nested` allows it.
- New plugins' `readme.txt` no longer has the tag `wordpress`, which the plugin
  directory ignores and Plugin Check reports.
- In new plugins' `AGENTS.md`, "nonces and capability checks" no longer breaks
  into a list item.
- A blank line split a list in the v0.3.0 changelog, which upgrade pull requests
  quote.

### Migration for derived plugins

- Plugin Check warnings now fail the gate. Run `npm run test:plugin-check` on
  the upgrade branch (it needs `npm run env:test:start`) and fix what it
  reports before you merge. Plugins created from v0.3.0 or earlier report:
  - `readme_parser_warnings_ignored_tags`: remove `wordpress` and `plugin` from
    `Tags:` in `readme.txt`.
  - `WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedFunctionFound` or
    `NonPrefixedVariableFound` for names that carry the plugin's prefix, if
    the slug contains a dash: set `namespace` in `plugin.config.json` to
    `prefix` in upper case, for example `WPPB_ACCEPTANCE` instead of
    `WPPBACCEPTANCE`. Rename the constants accordingly in `<slug>.php`,
    `tests/unit/test-example.php` and your own code, for example
    `WPPBACCEPTANCE_VERSION` to `WPPB_ACCEPTANCE_VERSION`;
    `npm run check:versions` looks for `<namespace>_VERSION`.
    `phpcs.xml.dist` takes the new value with the next upgrade.
  - Any other finding: fix it. If a code does not apply to your plugin, ignore
    it in `scripts/plugin-check.sh` with a reason; the upgrade keeps and
    reports that change.
- If `tests/unit/test-example.php` still asserts a version number, replace the
  assertion as in this release, or change the number with every version bump.
- If `docs/index.md` still says that the skill lives in
  `quasipapa/wp-plugin-base-skill`, take that line from `docs/index.md` of this
  release.
- Optional: in `AGENTS.md`, join "nonces" and "- capability checks on input."
  into "nonces and capability checks on input."

## v0.3.0

### Added

- The agent skill moved into this repository, to `skills/wp-plugin-base/`.
  `init` removes it. Its `create` builds a plugin from a release tag, by default
  the newest release, with a repository name that may differ from the slug. It
  checks everything before it writes anything, formats, generates the
  translations, commits and publishes as the last step; `--dry-run` stops
  before that. See [ADR 0008](template-docs/decisions/0008-skill-in-base.md).
- Minimum lane: `npm run test:minimum` runs Plugin Check and the WordPress E2E
  tests in `tests/e2e/` on the declared WordPress and PHP minimums
  (`.wp-env.minimum.json`). CI runs it as the required job **WordPress minimum
  integration**, and `release.yml` runs it before publishing. The example block
  has an E2E test. See
  [ADR 0009](template-docs/decisions/0009-wordpress-6-6-minimum.md).
- `composer.lock`, taken over from `youtube-player`. `init` updates its
  `content-hash` for the new package name, and `npm run test:ci` checks that the
  lock matches `composer.json`.
- Skeletons for the documents that the documentation policy names: ideas,
  roadmap, traceability, coverage, manual acceptance and audits. With them,
  `npm run check:docs` checks that every requirement appears in the coverage
  matrix and every idea and roadmap outcome in the traceability index.
- Issue templates for bug reports and work items.
- `docs/operations/ci.md` describes how to protect `main` in a plugin with the
  same ruleset as the base.

### Changed

- Plugins require WordPress 6.6 instead of 6.1. Earlier versions lack the
  `react-jsx-runtime` script on which the built editor script depends, so the
  block could not be edited there.
- The complete gate tests WordPress 7.2, which `readme.txt` declares as
  `Tested up to`. `npm run check:docs` keeps both equal, and keeps the minimum
  lane equal to the declared minimums.
- Every commit on `main` gets its own CI run. Before, a second merge cancelled
  the run of the first one.
- All wp-env calls go through `scripts/wp-env.sh` and share `.wp-env-home/`.
  `test:local` and `test:minimum` stop their environment after success and keep
  it after a failure; `WPPB_KEEP_WP_ENV=1` keeps it in both cases.
- The documentation policy has a single-source rule, marks `user/` and
  `integrations/` as needed only when a plugin has such content, and no longer
  mentions MCP or Codex. The pull request template asks about restated rules.
- The README and the build guide create a plugin from a release tag instead of
  `gh repo create --template`, which copied `main`.
- New plugins' `AGENTS.md` says that agent rules of the plugin belong there and
  that the guides in `docs/using-the-base/` take precedence for base topics.

### Fixed

- Release notes of the base and the changelog in upgrade pull requests no longer
  break mid-sentence. GitHub shows every line break there, so wrapped lines of
  paragraphs and list items are joined.

### Migration for derived plugins

- Install the skill from this repository as `docs/using-the-base/skills.md`
  describes. `quasipapa/wp-plugin-base-skill` is no longer maintained.
- Optional: add the paragraph about agent rules from
  `template-meta/project/AGENTS.md` to your `AGENTS.md`.
- Raise the WordPress minimum to 6.6: `Requires at least: 6.6` in the plugin
  header and `readme.txt`, `Tested up to: 7.2` in `readme.txt`, and the minimum
  in NFR-001 (`docs/requirements/quality.md`), `SECURITY.md` and `AGENTS.md`.
  `npm run check:docs` fails until the plugin header, `readme.txt` and NFR-001
  match `.wp-env.minimum.json` and `.wp-env.test.json`.
- Add at least one WordPress E2E test to `tests/e2e/`. The minimum lane fails
  without one. `tests/e2e/example-block.pw.js` of this release is a start:
  replace `{{SLUG}}` with your slug and adapt it to your block.
- Optional: copy the documentation skeletons (`docs/ideas.md`,
  `docs/roadmap.md`, `docs/traceability.md`, `docs/testing/coverage.md`,
  `docs/testing/manual-acceptance.md`, `docs/audits/index.md`) and link them
  from `docs/index.md`. `check:docs` checks coverage and traceability only when
  these files exist.
- Optional: protect `main` as `docs/operations/ci.md` describes.

## v0.2.0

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
- `base-upgrade.mjs` is rewritten. It compares the plugin with the initialized
  target release, adds new files, removes dropped ones and upgrades the base's
  entries in `package.json` one by one. Your checkout stays on its branch. The
  option `--base` is gone.
- `base-audit.mjs` shows per file what the newest release would change, finds
  pre-releases, and tells "up to date" from "could not check". In `--json`,
  `files` contains further statuses.

### Added

- `.github/dependabot.yml` with grouped weekly updates and a cooldown.
- Tests of the raw template in `template-tests/`.
- [Architecture](template-docs/architecture.md) and the first
  [decisions](template-docs/decisions/README.md) of the base.
- `npm run test:ci` validates `plugin.config.json` and `base-lock.json`.
- `base-upgrade.mjs --dry-run` shows the report without changing anything. The
  pull request lists conflicts and quotes the changelog of the base.
- `Protect main` ruleset for the base repository; see
  [CI of the template](template-docs/ci.md#merging-into-main). Derived plugins
  do not inherit it.
- `.github/workflows/base-release.yml` validates and publishes the base. It
  checks the tag against `template-meta/base.json` and takes the release notes
  from this changelog. `init` removes it. See [releases](template-docs/releases.md).
- `release.yml` publishes `0.x` versions as pre-releases titled `<tag> Alpha`.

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
- A second upgrade no longer overwrites local changes that the first one kept, and
  upgrades no longer bring back placeholders.
- The upgrade stops before any change if the tree is dirty, the branch exists, the
  tag is unknown or the target is not newer.
- `format:check` passes after the documented setup steps, and the audit reports
  no drift.
- The release workflow found no ZIP: `PACKAGE_ZIP` already contains `dist/`. The
  CI artifact upload had the same path, never loaded the variable, and passed
  without files; it now fails if a file is missing.
- `release.yml` no longer publishes in the base repository, where it failed on
  the uninitialized template. A dry run there tests the example plugin.
- `scripts/ci.test.mjs` reads the plugin's version instead of expecting `0.1.0`,
  so `npm run test:ci` passes after a version change.

### Migration for derived plugins

- Install Node.js 24.22.3 or later, then run `npm ci`.
- Run `npm run i18n:generate` and commit the catalogs.
- Remove `WPPB_WP_ENV_CONFIG` from your own scripts and workflows.
- The lock of a plugin created before this version does not match the new schema.
  No release contains the old format. Create test projects again.
- Replace the changelog of the base in `CHANGELOG.md` with your own, with
  `scope: project`, and add the file to `docsRootFiles` in `plugin.config.json`.
- Correct the name and description in `composer.json`.
- If you changed the ZIP path in `.github/workflows/release.yml` or `ci.yml` by
  hand, take over the upstream version during the upgrade.

## v0.1.1

Tag without a GitHub release: its release run failed, see
[releases](template-docs/releases.md#history).

- Documentation has a scope: `base` for wp-plugin-base itself, `project` for
  derived plugins. `npm run check:docs` checks the `scope` frontmatter.
- `template-meta/project/` holds the `README.md` and `AGENTS.md` of new plugins.

## v0.1.0

Tag without a GitHub release: its release run failed.

- Initial template: CI gate with change classes, release workflow, test pyramid
  (PHPUnit, Vitest jsdom + Browser Mode, Playwright), i18n pipeline, Plugin
  Check, documentation policy with base/project scope separation.
- `plugin.config.json` + `init-template.mjs` + `base-lock.json` for
  create/audit/upgrade.

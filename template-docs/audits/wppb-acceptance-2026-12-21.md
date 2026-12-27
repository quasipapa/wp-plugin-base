---
scope: base
---

# End-to-end acceptance, 2026-12-21

WP7 of [#6](https://github.com/quasipapa/wp-plugin-base/issues/6): a real plugin
created from v0.2.0, released, and upgraded to v0.3.0 through a pull request,
following only the documentation. Carried out on 2026-12-20 and 2026-12-21.
The [second upgrade](#second-upgrade-v030-to-v040), to v0.4.0, and the
[third](#third-upgrade-v040-to-v041), to v0.4.1, followed on 2026-12-21, the
[fourth](#fourth-upgrade-v041-to-v050), to v0.5.0, on 2026-12-22. The fifth, to
v0.6.0, is in the [rollout record](rollout-v0.6.0-2026-12-27.md).

Test plugin: [quasipapa/wppb-acceptance](https://github.com/quasipapa/wppb-acceptance),
public, slug `wppb-acceptance`. The maintainer chose name and visibility and
had the agent run the documented commands.

## Steps

| Step | Documentation | Result |
| --- | --- | --- |
| Install the skill of v0.3.0 | `docs/using-the-base/skills.md` | Copied `skills/wp-plugin-base` from a clone of the tag; see finding 9 |
| `create --base v0.2.0 --public`, dry run first | `SKILL.md` | Repository created with one commit; first CI run green |
| Small feature | plugin's `AGENTS.md` | [#1](https://github.com/quasipapa/wppb-acceptance/pull/1): text and background colors (FR-002) |
| Change a managed file | — | [#2](https://github.com/quasipapa/wppb-acceptance/pull/2): weekly `schedule` in `.github/workflows/ci.yml` |
| Plugin release v0.2.0 | `docs/operations/releases.md` | [#3](https://github.com/quasipapa/wppb-acceptance/pull/3), dry run, tag; [v0.2.0 Alpha](https://github.com/quasipapa/wppb-acceptance/releases/tag/v0.2.0) published as pre-release with ZIP and checksum; findings 1 and 2 |
| Audit | `docs/using-the-base/upgrade.md` | `Upgrade available: v0.2.0 -> v0.3.0`; `.github/workflows/ci.yml` listed as conflict |
| Upgrade to v0.3.0 | `docs/using-the-base/upgrade.md` | [#4](https://github.com/quasipapa/wppb-acceptance/pull/4): conflict reported, local change kept, checkout unchanged |
| Review the upgrade | `upgrade.md`, migration notes of v0.3.0 | First CI run red in `check:docs`, as the notes predict. After the conflict and the notes: CI gate green, including **WordPress minimum integration**; findings 3 to 6 |
| Protect `main` | `docs/operations/ci.md` | The commands worked as written; the ruleset matches the base's |
| Merge and audit again | `upgrade.md` | CI on `main` green; `Up to date`, only `ci.yml` changed locally |
| Release dry run after the upgrade | `releases.md` | Green with the upgraded `release.yml`, including the minimum lane |
| Install the released ZIP | — | Clean WordPress 7.2 (`wordpress` and `mariadb` images), `wp plugin install <zip> --activate`: block registered and rendered with its colors, no PHP warnings; the plugin's E2E test passed against it |

## Findings

| # | Finding | Action |
| --- | --- | --- |
| 1 | The version bump broke `npm run test:php`: `tests/unit/test-example.php` repeated the version, a sixth place the release guide does not list | The test checks the format only; `check:versions` already compares constant and header. Migration note |
| 2 | The version bump broke `npm run i18n:check`: the POT header names the version | Release guide: run `npm run i18n:generate` after raising the version |
| 3 | `check:docs` reported one mismatch twice with opposite values (`expected 6.1, found 6.6` and `expected 6.6, found 6.1`) and named no file | Every message names both files and both values; template test added |
| 4 | `docs/index.md` is seeded, so upgraded plugins keep the link text to the retired `quasipapa/wp-plugin-base-skill`; the v0.3.0 notes do not mention it | Migration note |
| 5 | Seeded `AGENTS.md`: "nonces + capability checks" had become a broken list item | Fixed in `template-meta/project/AGENTS.md`; optional migration note |
| 6 | Until the `ci.yml` conflict is resolved, the plugin lacks the new required minimum lane, while its CI gate is still green | No change: the upgrade guide asks to compare and take over before merging, and the conflict is in the pull request body. Corrected on 2026-12-23: the gate was not green. The new `ci-gate.mjs` failed it with `wordpress-minimum: expected success, got missing` ([run](https://github.com/quasipapa/wppb-acceptance/actions/runs/50694113305)) |
| 7 | The v0.3.0 changelog that the upgrade quotes had a blank line inside a list | Fixed in `CHANGELOG.md`; upgrades to later releases quote the fixed section |
| 8 | The documented `npx skills add` may prompt for an agent or install globally | Not changed; the guide offers copying the folder, which was used |
| 9 | A shallow clone of an annotated tag prints `warning: … is not a commit!` and the detached-HEAD advice despite `--quiet` (also the README's manual steps) | Not changed; harmless |
| 10 | The new public repository got Dependabot alerts at once: four medium ones for `css-what`, `glob` and `minimatch`, without pull requests | Not changed; these are the alerts without a compatible fix that `template-docs/maintenance.md` recorded, now `docs/using-the-base/known-alerts.md`. Closed since; see finding 16 |
| 11 | Plugin Check warns about unprefixed globals for `wppb_acceptance_register_block` and `$wppb_acceptance_message`, and about the readme tags `plugin` and `wordpress` | Fixed in [#20](https://github.com/quasipapa/wp-plugin-base/issues/20) S2: `init` derives the constant prefix from the PHP prefix, the readme drops `wordpress` (Plugin Check's message lists its whole ignore list, so `plugin` was never in it). The gate passed because `wp plugin check` exits 0 even on errors; every finding now fails it |
| 12 | The release guide says to tag "the tested commit"; with squash merges the commit on `main` differs from the branch | Tagged the `main` commit after its CI run; no change |
| 13 | `wp i18n make-pot` fetches `block-i18n.json` from develop.svn.wordpress.org at run time. While that server did not answer on 2026-12-21, `npm run check`, `npm run test:local` and the CI job **Build and version** of this change failed, and so would `create` | `scripts/i18n.sh` loads both schemas from the GitHub mirror of wordpress-develop first; tested with a simulated svn outage |

The plugin's `AGENTS.md` forbids ad-hoc changes to managed files, while the
upgrade supports them. Both hold: the rule binds agents, and a deliberate
change by the maintainer is kept and reported.

## Decisions

- **Update rhythm:** plugins watch the base's releases and run the audit before
  every plugin release (`docs/operations/maintenance.md`). A scheduled workflow
  was to be decided when `youtube-player` moved onto the base:
  [#18](https://github.com/quasipapa/wp-plugin-base/issues/18).
- **No scheduled check** (maintainer, 2026-12-22, after the move of
  youtube-player, D6 of [#21](https://github.com/quasipapa/wp-plugin-base/issues/21)):
  #18 is closed without a workflow. Both plugins on the base belong to the base's
  maintainer, the audit is the first step of every plugin release, and the work
  of an upgrade is its conflicts and migration notes, which a reminder only
  brings forward. Revisit when a plugin that someone else maintains adopts the
  base, or when a base release goes unnoticed in a plugin.

## Second upgrade: v0.3.0 to v0.4.0

[#20](https://github.com/quasipapa/wp-plugin-base/issues/20) S5. v0.4.0 is
breaking for plugins: every Plugin Check warning fails the gate.

| Step | Documentation | Result |
| --- | --- | --- |
| Rehearsal before the tag | — | Upgrade against a v0.4.0 tag in a local mirror of the release branch (`url.<mirror>.insteadOf`, a local `origin`, a `gh` stub). Same report as below; with the migration notes applied literally, `check`, `test:local` and `test:minimum` passed |
| Audit | `docs/using-the-base/upgrade.md` | `Upgrade available: v0.3.0 -> v0.4.0`; 13 managed files to update, `.github/workflows/ci.yml` changed locally |
| Upgrade to v0.4.0 | `docs/using-the-base/upgrade.md` | [#5](https://github.com/quasipapa/wppb-acceptance/pull/5): no conflicts; `ci.yml` listed under "Changed in the plugin, unchanged in the base", weekly `schedule` kept |
| Review the upgrade | migration notes of v0.4.0 | First CI run red in **WordPress integration, E2E and Plugin Check** and **WordPress minimum integration**, as the notes predict: `NonPrefixedFunctionFound`, `NonPrefixedVariableFound`, `readme_parser_warnings_ignored_tags`. After the notes: CI gate green, Plugin Check without findings in both lanes |
| Merge and audit again | `upgrade.md` | Merged as a merge commit; CI on `main` green. `Up to date` on v0.4.0, only `ci.yml` changed locally |

| # | Finding | Action |
| --- | --- | --- |
| 14 | The migration notes do not mention the `@package` docblocks, which keep the old value `WPPBACCEPTANCE` | No change; no check reads them, and new plugins get the new value |
| 15 | `phpcs.xml.dist` is managed and rendered with the `namespace` at upgrade time, so it keeps `WPPBACCEPTANCE` until the next upgrade | No change; the migration note says so, and PHPCS accepts the renamed constants through `prefix` |
| 16 | The Dependabot alerts of finding 10 are still open | Closed by 2026-12-22, so the test plugin has no open alert: GitHub withdrew the `glob` alert when it narrowed the advisory; the `rimraf` override of v0.4.1 fixed both `minimatch` alerts; the remaining `css-what` alert was dismissed as `not_used` with the comment that `known-alerts.md` recommends |

## Third upgrade: v0.4.0 to v0.4.1

The release check of v0.4.1 (`template-docs/releases.md`, step 5) and the
starting point of [#21](https://github.com/quasipapa/wp-plugin-base/issues/21).
v0.4.1 is not breaking: its migration notes ask for `npm ci` and two optional
steps.

| Step | Documentation | Result |
| --- | --- | --- |
| Audit | `docs/using-the-base/upgrade.md` | `Upgrade available: v0.4.0 -> v0.4.1`; 5 managed files to update, `known-alerts.md` and the `rimraf` override to add, `ci.yml` changed locally |
| Upgrade to v0.4.1 | `upgrade.md` | [#6](https://github.com/quasipapa/wppb-acceptance/pull/6): no conflicts; `package-lock.json` refreshed. `phpcs.xml.dist` gets the namespace `WPPB_ACCEPTANCE`, as finding 15 predicted: the file did not change between v0.4.0 and v0.4.1, but the plugin's `namespace` did |
| Review the upgrade | migration notes of v0.4.1 | After `npm ci`, `npm ls` shows `rimraf` 6.1.6 below `@wordpress/env` and no `minimatch` 9. Both optional notes applied literally: the pointer to the single-source rule in `AGENTS.md`; the `css-what` alert stays open (finding 16). `npm run check` green; CI gate green in both lanes |
| Merge and audit again | `upgrade.md` | Merged as a merge commit; CI on `main` green. `Up to date` on v0.4.1, only `ci.yml` changed locally. Dependabot closed both `minimatch` alerts |

| # | Finding | Action |
| --- | --- | --- |
| 17 | The merge raised a new high alert: `http-cache-semantics` 4.2.0, GHSA-f27v-pv5m-c5g6, a development dependency through `@wordpress/env` → `got` → `cacheable-request`. The base has the same version since before v0.4.0, but no alert yet. Version 4.3.0 is in the allowed range, and Dependabot opened [#7](https://github.com/quasipapa/wppb-acceptance/pull/7), which changes only `package-lock.json` | Fixed in [#37](https://github.com/quasipapa/wp-plugin-base/pull/37): the base's lockfile takes 4.3.0, so new plugins start without the alert; migration note for existing plugins |

## Fourth upgrade: v0.4.1 to v0.5.0

D4 of [#21](https://github.com/quasipapa/wp-plugin-base/issues/21) and the
release check of v0.5.0. v0.5.0 is breaking for plugins: `check:docs` fails
until `CHANGELOG.md` has a section for the `Stable tag` (decision C3 of #21).

| Step | Documentation | Result |
| --- | --- | --- |
| Rehearsal before the tag | — | As for v0.4.0, against a local-only v0.5.0 tag of the release branch. The first migration note did not name the heading format and the list-only rule, which the plugin's `## v0.2.0` section broke; sharpened in [#47](https://github.com/quasipapa/wp-plugin-base/pull/47) before the tag. With the notes applied, `check`, `test:local` and `test:minimum` passed |
| Audit | `docs/using-the-base/upgrade.md` | `Upgrade available: v0.4.1 -> v0.5.0`; 19 managed files to update, 4 to add, `scripts.changelog:readme` to add, `ci.yml` changed locally |
| Upgrade to v0.5.0 | `upgrade.md` | [#8](https://github.com/quasipapa/wppb-acceptance/pull/8): no conflicts; the same tree as in the rehearsal. `package-lock.json` unchanged, because only a script was added to `package.json` |
| Review the upgrade | migration notes of v0.5.0 | `check:docs` failed as the first note predicts, first on the missing `## 0.2.0`, then on `"First release." is not a list item`. Applied literally: heading `## 0.2.0`, the sentence as a list item, `npm run changelog:readme`, `CHANGELOG.md` in `packageFiles`, `npm ci` and `composer:install` in `AGENTS.md` and `README.md`. The other notes did not apply. CI gate green in both lanes, Plugin Check accepts the shipped `CHANGELOG.md`. The CI run on the upgrade commit alone was cancelled by the second push |
| Merge and audit again | `upgrade.md` | Merged as a merge commit; CI on `main` green. `Up to date` on v0.5.0, only `ci.yml` changed locally |

| # | Finding | Action |
| --- | --- | --- |
| 18 | The merge raised five Dependabot alerts. They follow from advisories published the same day before the merge, not from the upgrade: `postcss-selector-parser` 6.1.5 and 7.1.7 (GHSA-67xj-gfww-g738, medium) and `domutils` 3.2.2 (GHSA-42h4-gpjh-8xhf, high; GHSA-qx47-vpjg-465w and GHSA-pvqx-4ghw-x6gp, medium), all development dependencies. The base's lockfile has the same versions. `postcss-selector-parser` 6.1.6 and 7.1.8 are in every allowed range; `domutils` 4.1.0 is not, because `css-select` (through `@wordpress/scripts` → svgo) requires `^3.0.1` | Fixed in the base: the lockfile takes `postcss-selector-parser` 6.1.6 and 7.2.1, as #37 did for finding 17; the test plugin merged Dependabot's [#9](https://github.com/quasipapa/wppb-acceptance/pull/9). `svgo` passes its own adapter to `css-select`, so no `domutils` code runs; the three `domutils` advisories are rows of `docs/using-the-base/known-alerts.md` |

## Acceptance criterion

From [quasipapa/youtube-player#22](https://github.com/quasipapa/youtube-player/issues/22):
a new plugin can be created reproducibly from the versioned template, uses the
central actions, and the skill detects the base state and deviations and
prepares a controlled upgrade as a reviewable pull request.

Met, except for the central actions: plugins receive the CI and release
workflows as managed files. Reusable workflows or composite actions were left to
a separate decision after WP7, as #6 states. On 2026-12-23,
[ADR 0012](../decisions/0012-managed-workflows.md) decided to keep managed
workflow files.

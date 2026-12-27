---
scope: base
---

# Rollout of v0.6.0, 2026-12-27

[#58](https://github.com/quasipapa/wp-plugin-base/issues/58): the upgrades of
[quasipapa/wppb-acceptance](https://github.com/quasipapa/wppb-acceptance) from
v0.5.0 and of [quasipapa/godio-import](https://github.com/quasipapa/godio-import)
from v0.4.0 to v0.6.0, following only the documentation. For the test plugin
this is the fifth upgrade; the [acceptance record](wppb-acceptance-2026-12-21.md)
has the first four. For godio-import it is the first upgrade, and the first one
of any plugin that skips releases. #22 was decided before
([ADR 0012](../decisions/0012-managed-workflows.md)) and changes no workflow, so
there was no rollout to combine.

## wppb-acceptance: v0.5.0 to v0.6.0

| Step | Documentation | Result |
| --- | --- | --- |
| Audit | `docs/using-the-base/upgrade.md` | `Upgrade available: v0.5.0 -> v0.6.0`; `.github/workflows/ci.yml` as conflict, because v0.6.0 raises `setup-php` in the file that carries the weekly `schedule` |
| Upgrade | `upgrade.md` | [#14](https://github.com/quasipapa/wppb-acceptance/pull/14): the conflict reported, the local `ci.yml` kept. CI gate green on the upgrade commit alone |
| Conflict | `upgrade.md` | Took `setup-php` 2.41.0 from the base's file; `schedule` stays the only difference |
| Migration notes | v0.5.1, v0.6.0 | See [below](#migration-notes) |
| Local gates | `docs/development/workflow.md` | `test:local` (includes `check`) and `test:minimum` pass. The audit on the branch reports `Up to date`, only `ci.yml` changed locally |
| Merge and audit again | `upgrade.md` | Merged as a merge commit; CI on `main` green. `Up to date` on v0.6.0, only `ci.yml` changed locally. Dependabot closed its four open pull requests (#10 to #13), whose versions the upgrade brought |

## godio-import: v0.4.0 to v0.6.0

| Step | Documentation | Result |
| --- | --- | --- |
| Audit | `docs/using-the-base/upgrade.md` | `Upgrade available: v0.4.0 -> v0.6.0`; no conflicts |
| Upgrade | `upgrade.md` | [#3](https://github.com/quasipapa/godio-import/pull/3), with the changelog of all four releases. CI gate red on the upgrade commit alone, as the first note of v0.5.0 predicts: `CHANGELOG.md has no section "## 0.1.0" for the Stable tag of readme.txt` |
| Migration notes | v0.4.1, v0.5.0, v0.5.1, v0.6.0 | See [below](#migration-notes) |
| Local gates | `docs/development/workflow.md` | `test:local` (includes `check`) and `test:minimum` pass. The audit on the branch reports `Up to date`, 137 of 137 files and entries identical to the base |
| Merge and audit again | `upgrade.md` | Merged as a merge commit; CI on `main` green. `Up to date` on v0.6.0, everything identical to the base. The alerts for `http-cache-semantics` and `postcss-selector-parser` are closed; finding 4 covers `domutils` |
| Protect `main` | `docs/operations/ci.md` | Not done when the plugin was created. The commands worked as written; the ruleset matches the one of wppb-acceptance |

## Migration notes

| Note | wppb-acceptance | godio-import |
| --- | --- | --- |
| v0.4.1: `npm ci`, single-source pointer in `AGENTS.md` | done with v0.4.1 | `npm ci` run; the pointer is now in the managed agent rules |
| v0.5.0: changelog format, `CHANGELOG.md` in `packageFiles` | done with v0.5.0 | section `## 0.1.0`, `npm run changelog:readme`, `packageFiles` |
| v0.5.0: `npm ci` and `composer:install` | done with v0.5.0 | `README.md`; in `AGENTS.md` the commands are replaced by the link to the agent rules |
| v0.5.0: `http-cache-semantics` | done with v0.5.0 | not needed; finding 1 |
| v0.5.1: `postcss-selector-parser` | done before | `npm update postcss-selector-parser`: 6.1.6 and 7.2.1 |
| v0.5.1: move triggers out of `ci.yml` (optional) | not done; the local change is intended | not applicable |
| v0.6.0: generic parts of `AGENTS.md` and `docs/index.md` | replaced by links | replaced by links |
| v0.6.0: links in the architecture, audit and testing documents | taken from the templates | taken from the templates |
| v0.6.0: `src/render.php` | message on its own line | message on its own line |
| v0.6.0: `lint:js` and `lint:css` with the new major versions | no findings | no findings |
| v0.6.0: links to one release in `README.md`; release records | none | none |
| v0.6.0: new quality requirements and manual cases (optional) | not copied | not copied |

Before the generic parts were replaced, every affected file was compared with
the template of the release it came from. Only the product requirements and the
coverage rows of wppb-acceptance were the plugin's own; they are unchanged.

## Findings

| # | Finding | Action |
| --- | --- | --- |
| 1 | The v0.5.0 note asks for `npm update http-cache-semantics`. For a plugin that upgrades directly to v0.6.0 it has nothing to update: `@wordpress/env` 12.4.1 no longer depends on `got`, so the upgraded lockfile does not contain the package | No change; the command does no harm, and Dependabot's pull request becomes obsolete |
| 2 | The v0.6.0 note says to keep the section "Plugin-specific documents" of `docs/index.md`. Neither plugin had it: the v0.5.0 note asks for it only if there are such documents | Taken from the template, with "None yet" |
| 3 | The notes do not mention two template changes of v0.5.0: the introduction of `CHANGELOG.md` and the section "Changes" in `README.md`, which links to it | No change; no check needs them. From the next upgrade on, the report lists such files under "Seeded files whose template changed" |
| 4 | Before the merge, godio-import had one open `domutils` alert (GHSA-qx47-vpjg-465w). The merge opened the other two advisories of the same row in `known-alerts.md` (GHSA-42h4-gpjh-8xhf, GHSA-pvqx-4ghw-x6gp) | All three are dismissed as `not_used` with the documented comment, after `npm ls` confirmed both paths. The plugin has no open alert |
| 5 | In the base, the minimum lane failed once on the pull request of this record, which changes only documents: `tests/e2e/example-block.pw.js` timed out after 30 seconds waiting for `wp-admin` after the login ([run](https://github.com/quasipapa/wp-plugin-base/actions/runs/52182080811)). The same test passed in both plugins on the same day | Cause not investigated. Look into the login step if it happens again |

---
scope: base
---

# ADR 0012: Workflows stay managed files, plugins add their own next to them

- Status: Accepted
- Date of decision: 2026-12-23
- Origin: B1 of [#22](https://github.com/quasipapa/wp-plugin-base/issues/22)

## Context

Plugins get `.github/workflows/ci.yml` and `release.yml` as managed files. A
local change to one of them can become an upgrade conflict. #6 postponed the
question whether reusable workflows or composite actions would serve plugins
better until real plugins had been upgraded. Three now exist: `wppb-acceptance`
and `godio-import`, made by `create`, and the adopted `youtube-player`.

### Evidence

State of the three plugins on 2026-12-23, compared with the base:

| Plugin | Base | `ci.yml` | `release.yml` |
| --- | --- | --- | --- |
| `wppb-acceptance` | v0.5.0 | weekly `schedule` added | identical |
| `godio-import` | v0.4.0 | identical | identical |
| `youtube-player` | v0.5.0 | identical | identical |

- **One conflict in four upgrades**, all four in `wppb-acceptance`, in `ci.yml`
  on the way to v0.3.0. The change behind it was made to provoke it
  ([wppb-acceptance#2](https://github.com/quasipapa/wppb-acceptance/pull/2)). It
  was resolved in the upgrade pull request, so `main` never had the v0.3.0 base
  without its workflow changes.
- **An outdated `ci.yml` did not pass.** Before the conflict was resolved, the
  updated `scripts/ci-gate.mjs` failed **CI gate** with
  `wordpress-minimum: expected success, got missing`
  ([run](https://github.com/quasipapa/wppb-acceptance/actions/runs/50694113305)),
  and two tests in the updated `scripts/ci.test.mjs` fail on that commit. This
  corrects finding 6 of the
  [acceptance record](../audits/wppb-acceptance-2026-12-21.md#findings).
- **The workflows rarely change.** Of the four releases after v0.2.0, only
  v0.3.0 changed `ci.yml` and `release.yml`.
- **They change together with managed scripts.** v0.3.0 added the job
  `wordpress-minimum`, its entry in `scripts/ci-gate.mjs`, the npm script
  `test:minimum` and `scripts/minimum-tests.sh` in one change. The jobs mostly
  run npm scripts, so the logic already reaches plugins outside the workflows.
- **`youtube-player` needed no workflow change of its own** when it adopted
  v0.5.0, although it had maintained its own `ci.yml` until then.

A prototype on the branch `prototype/b1-workflows` of `wppb-acceptance`
([`bf5483b`](https://github.com/quasipapa/wppb-acceptance/commit/bf5483b18acbc9fa73947048b70213feecd6ae31))
tested two points:

- The weekly schedule moved to a workflow of the plugin that starts `ci.yml`
  through `workflow_dispatch`. `ci.yml` equals the base again, and the audit
  reports no local change. The
  [dispatched run](https://github.com/quasipapa/wppb-acceptance/actions/runs/51213072252)
  ran the full suite and passed. The prototype was started by a push, because
  schedules only run on the default branch.
- A job `ci` that calls a reusable workflow with a job **CI gate** reports the
  check `ci / CI gate`
  ([run](https://github.com/quasipapa/wppb-acceptance/actions/runs/51213055166)).
  The caller's `env` does not reach the called workflow.

## Decision

`ci.yml` and `release.yml` stay managed files (option A). A plugin that needs
another trigger or job adds a workflow file of its own instead of changing them;
the [CI guide](../../docs/operations/ci.md#workflows-of-the-plugin) shows how.
The base gets no reusable workflow and no composite action.

## Alternatives considered

| Criterion | A: managed files | B: reusable workflows | C: composite actions |
| --- | --- | --- | --- |
| Upgrade conflicts | Only if the plugin changes the file; own triggers and jobs need no change | None in the called workflow; the plugin owns the calling file | As A |
| Base version | One: `baseVersion` in the lock | Two: the ref in the calling file must equal `baseVersion` | As A inside the plugin; as B if they live in the base |
| CI of the base | Tests the current commit with the same file | Needs `./…` in the base and `quasipapa/wp-plugin-base/…@ref` in plugins, so `init` rewrites the call | As A inside the plugin; as B if they live in the base |
| Permissions and private plugins | `GITHUB_TOKEN` of the plugin, no access to the base at run time | The caller must grant `actions: write` and, for releases, `contents: write`. Private plugins can call the public base if their Actions settings allow it | As A inside the plugin; from the base, the settings must allow it |
| Required check | `CI gate` | `ci / CI gate`: the rulesets of `wppb-acceptance` and `youtube-player` would have to change | `CI gate` |
| Tests | `scripts/ci.test.mjs` and `check:docs` read the files in every plugin | The files are no longer in the plugin; these tests move to the base | Tests must read the action files as well |
| Breaking for plugins | No | Yes: new calling file, ruleset | No |

- **B, reusable workflows:** it removes the conflict on `ci.yml`, but no plugin
  has had one that it did not provoke. The cost is a second version. If the ref
  moves without the lock, a job can call an npm script that the plugin does not
  have, or `ci-gate.mjs` can expect a job that did not run. Dependabot updates
  refs of reusable workflows, so it would have to ignore the base. An upgrade
  would have to change the ref in a file that the plugin owns, which no
  [file class](0001-file-classes.md) covers.
- **C, composite actions:** `ci.yml` repeats the checkout and the Node.js setup
  in all ten jobs. An action would shorten the file for the base, but would not
  change what an upgrade reports.
- **D, a combination:** adds the costs of B or C without a need that A leaves
  open.
- **A seeded `ci.local.yml`:** every plugin would get a file that most do not
  need. A plugin can create a workflow under any name.

## Consequences

- B2 and B3 of #22 are not needed.
- Jobs in a workflow of the plugin are not part of **CI gate**. A plugin that
  wants one to block merges adds it to its ruleset.
- Two causes of local changes to `ci.yml` remain:
  - a plugin that raises its PHP minimum changes the PHP matrix
    ([ADR 0011](0011-plugin-platform-minimum.md)); no plugin has done so;
  - a merged Dependabot pull request for GitHub Actions changes the managed
    workflows. The next upgrade reports a conflict if the base changed the file
    in another way; if both files are equal, nothing is reported.
- `wppb-acceptance` keeps its `schedule` in `ci.yml` on purpose, so that every
  upgrade of the test plugin has a local change to preserve
  ([maintenance](../maintenance.md#changes-from-plugins)).
- Revisit when upgrades report workflow conflicts that a workflow file of the
  plugin cannot avoid, or when the workflows start to change in most releases.

---
scope: project
---

# CI

`.github/workflows/ci.yml` runs on every pull request, every push to `main` and
on manual dispatch. Its default permission is read-only access to the
repository contents.

A new push to a pull request cancels the run of its previous commit. Every
commit on `main` and every manual dispatch gets its own run, so merges in quick
succession do not cancel each other and each merge commit is verified.

Several jobs have the step **Initialize the template with the example values**.
In the wp-plugin-base repository it turns the template into its example plugin
before the checks; in a plugin it does nothing, because the plugin is already
initialized. Everything else runs directly on the project tree.

## Overview

The arrows show which job waits for which, and how CI and the
[release workflow](releases.md#publish) follow each other:

```mermaid
flowchart TB
    push["Pull request, push to main<br>or manual dispatch"]
    subgraph ci ["CI (ci.yml)"]
        classify["Classify changes"]
        docs["Documentation"]
        metadata["Metadata delivery checks"]
        full["Build, PHP, JavaScript<br>and WordPress jobs"]
        artifact["Upload CI plugin artifact"]
        gate["CI gate"]
    end
    subgraph publication ["Release (release.yml)"]
        verify["Gates, version and<br>package checks"]
        release["GitHub release<br>with ZIP and checksum"]
    end
    push --> classify
    push --> docs
    classify -->|metadata| metadata
    classify -->|full| full
    full --> artifact
    docs --> artifact
    classify --> gate
    docs --> gate
    metadata --> gate
    full --> gate
    artifact --> gate
    gate -->|"merge, acceptance,<br>v* tag"| verify
    dispatch["Dry run<br>(manual dispatch)"] --> verify
    verify -->|tag only| release
```

The build, PHP, JavaScript and WordPress jobs run in parallel. The release
workflow does not reuse the artifact of CI: it runs the complete gate and the
minimum lane again on the tagged commit and builds its own ZIP.

## Change classes and jobs

The job **Classify changes** (`scripts/classify-changes.mjs`) compares the
complete diff of a pull request, from the merge base to its head, and selects
one class:

| Class | Paths | Jobs besides Classify changes |
| --- | --- | --- |
| `docs-only` | Markdown files under `docs/`; `AGENTS.md`, `README.md` and `SECURITY.md` in the root; the pull request template and the three issue-template files | Documentation |
| `metadata` | `readme.txt`, `LICENSE`, `THIRD_PARTY_NOTICES.md` | Documentation, Metadata delivery checks |
| `full` | Every other path, including unknown ones | Documentation and every job of the full suite |

- Mixed changes get the strongest class of their paths.
- Rename detection is off, so the old and the new path of a move both count.
- An empty diff, a path with an empty, `.` or `..` segment, and a failed
  comparison select `full`. The comparison fails, for example, when the base
  commit of the event differs from the fetched target branch after a
  retargeting.
- Pushes to `main` and manual dispatches always select `full`, and so does the
  label `ci:full` (see [full override](#final-gate-and-full-override)).

The lists in the script are authoritative. A path added to them needs a test in
`scripts/ci.test.mjs`.

**Documentation** runs for every class, because the documentation is part of
the product. It runs `npm run check:docs` and `npm run test:ci`:

- `check:docs` checks the Markdown rules, local links and their anchors,
  explicit anchors and stable IDs, the scope markers, ADR numbering and index,
  the references of the traceability and coverage documents, the
  [version matrix](../development/versions.md) against the configuration, the
  changelog in `readme.txt` against `CHANGELOG.md` and the
  [links to releases](releases.md#links-to-releases) in `README.md`. It ignores
  fenced examples and does not request external URLs.
- `test:ci` runs the Node.js tests in `scripts/*.test.mjs`: change classes, the
  final gate, Markdown parsing, delivery checks, the readme changelog and the
  upgrade machinery, with temporary local fixtures. A plugin adds its own tests
  there.

**Metadata delivery checks** installs the locked npm packages and runs
`npm run check:versions`, `npm run plugin:zip` and `npm run check:package`,
without Composer, PHP, WordPress, browsers or Plugin Check.
`scripts/check-delivery.mjs`, which the two checks run, also serves the full
suite and releases.

The full suite:

- **Build and version** runs `npm run check` and `npm run check:versions`.
- **PHP** runs the PHP lint and unit tests on each version of the CI PHP
  matrix, without coverage.
- **JavaScript and CSS** runs `npm run lint:js`, `npm run lint:css` and
  `npm run test:js`.
- **WordPress integration, E2E and Plugin Check** runs `npm run test:local`
  on the integration WordPress, which is the version that `readme.txt`
  declares as `Tested up to`.
- **WordPress minimum integration** runs `npm run test:minimum`: Plugin Check
  and the WordPress E2E suite in `tests/e2e/` on exactly the declared WordPress
  and PHP minimums. It fails if `tests/e2e/` contains no test.
- **Upload CI plugin artifact** runs when every other job of the suite has
  passed. It builds the ZIP and keeps `dist/<slug>.zip` and its checksum as a
  workflow artifact for three days; it fails if either file is missing. The
  artifact is a review aid, not a release. It is the only job with
  `actions: write`.

In both WordPress jobs, every Plugin Check error or warning fails the run; see
the [test strategy](../testing/strategy.md#plugin-check). The
[version matrix](../development/versions.md) lists the versions of every job.

Actions are pinned to a commit SHA, with the version as a comment. Dependabot
proposes their updates; see [maintenance](maintenance.md#dependency-updates).
Releases run in a separate workflow; see [releases](releases.md).

## Final gate and full override

**CI gate** (`scripts/ci-gate.mjs`) is the only required check. It always runs
and reads the results of every other job: each job that the class requires must
have succeeded, and each other job must have been skipped. A failed, cancelled
or missing result, or an unknown class, fails the gate. A failed documentation
check therefore blocks a `full` run as well.

To run the full suite on a pull request whatever its paths, add the label
`ci:full`. The label only escalates. Adding or removing it starts a new run, as
do pushes and edits of the pull request, including a change of its base branch,
so a retargeted pull request is never judged by the classification of another
diff. `gh workflow run ci.yml --ref <branch>` runs the full suite on the head of
a branch. No commit message skips CI.

## Workflows of the plugin

`ci.yml` and `release.yml` are managed files. To add a trigger or a job, create
a workflow file of your own in `.github/workflows/`, under any other name. The
audit and the upgrade ignore it, while a change to `ci.yml` stays a local change
and can become a conflict; see
[statuses](../using-the-base/upgrade.md#statuses).

**Another trigger** starts `ci.yml` by manual dispatch, which always runs the
full suite. This example runs it every Monday, to notice breakage from new
WordPress releases while the plugin itself does not change:

```yaml
name: Weekly CI

on:
    schedule:
        - cron: '17 4 * * 1'

permissions:
    actions: write

jobs:
    dispatch:
        name: Start CI
        runs-on: ubuntu-24.04
        steps:
            - name: Dispatch ci.yml
              env:
                  GH_TOKEN: ${{ github.token }}
              run: gh workflow run ci.yml --repo "$GITHUB_REPOSITORY" --ref "$GITHUB_REF_NAME"
```

The result is in the **CI** run, not in the run of this workflow. In a public
repository, GitHub disables schedules after 60 days without activity.

**Another job** runs in its own workflow with its own triggers. It is not part of
**CI gate**. To let it block merges, add its job name to
`required_status_checks` in the [ruleset](#protecting-main), and start the
workflow on every pull request without path filters: GitHub keeps a required
check pending if its workflow does not run.

## Protecting main

The documentation and the workflows treat **CI gate** as required, but a new
repository does not enforce it. Repository administrators can add the ruleset
that wp-plugin-base uses for itself: changes reach `main` only through a pull
request with a passing **CI gate** on an up-to-date branch, review conversations
are resolved, and force-pushes and deletion are blocked, for administrators too.
The commands also enable the deletion of merged branches and create the
`ci:full` label.

```bash
gh api --method POST repos/<owner>/<repo>/rulesets --input - <<'JSON'
{
  "name": "Protect main",
  "target": "branch",
  "enforcement": "active",
  "conditions": { "ref_name": { "include": ["~DEFAULT_BRANCH"], "exclude": [] } },
  "rules": [
    { "type": "deletion" },
    { "type": "non_fast_forward" },
    {
      "type": "pull_request",
      "parameters": {
        "required_approving_review_count": 0,
        "dismiss_stale_reviews_on_push": false,
        "require_code_owner_review": false,
        "require_last_push_approval": false,
        "required_review_thread_resolution": true
      }
    },
    {
      "type": "required_status_checks",
      "parameters": {
        "strict_required_status_checks_policy": true,
        "required_status_checks": [{ "context": "CI gate", "integration_id": 15368 }]
      }
    }
  ]
}
JSON
gh api --method PATCH repos/<owner>/<repo> -f delete_branch_on_merge=true
gh label create ci:full --repo <owner>/<repo> --force --color B60205 \
  --description "Run the full CI suite whatever the changed paths"
```

`integration_id` 15368 is GitHub Actions. Rulesets on private repositories need
a paid GitHub plan. Run the commands after the first push, once **CI gate** has
run on `main`. `--force` updates the label if it exists.

## Merging and main verification

The ruleset requires a passing **CI gate** on a branch that is up to date with
`main`. When several pull requests are open, merge them one at a time:

1. Merge a pull request whose **CI gate** passed on the current `main`.
2. Update each remaining pull request (`gh pr update-branch <n>`, or the comment
   `@dependabot rebase` on a Dependabot pull request) and wait for its new
   **CI gate** before merging it.
3. Check the run of each merge commit on `main`; a later merge does not cancel
   it.

GitHub deletes the branch of a merged pull request, including a Dependabot
branch. Branches of pull requests closed without a merge stay; delete them once
their change is superseded.

### Stacked pull requests

A pull request may target another feature branch when it depends on that
change. Deleting a branch through the API or a merge command closes the pull
requests that target it instead of retargeting them. Merge a stack from the
bottom:

1. Retarget the dependent pull request to `main` (`gh pr edit <n> --base main`)
   before merging the one below it.
2. Merge the lower pull request. GitHub deletes its branch; step 1 ensures that
   no open pull request still targets it.

Bring the dependent branch up to date with a merge from `main`; a rebase would
need a force-push.

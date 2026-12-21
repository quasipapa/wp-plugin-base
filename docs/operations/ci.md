---
scope: project
---

# CI

`.github/workflows/ci.yml` runs on every PR and push to `main`. Changes are
classified (`docs-only` / `metadata` / `full` by `scripts/classify-changes.mjs`);
the required check is the **CI gate** job (`scripts/ci-gate.mjs`). Unknown or
code paths always get the full suite.

A `full` run tests the plugin on two platforms:

- **WordPress integration, E2E and Plugin Check** runs `npm run test:local`
  on the integration WordPress, which is the version that `readme.txt`
  declares as `Tested up to`.
- **WordPress minimum integration** runs `npm run test:minimum`: Plugin Check
  and the WordPress E2E suite in `tests/e2e/` on exactly the declared WordPress
  and PHP minimums. It fails if `tests/e2e/` contains no test.

In both jobs, every Plugin Check error or warning fails the run; see the
[test strategy](../testing/strategy.md#plugin-check).

The [version matrix](../development/versions.md) lists both platforms.

A new push to a pull request cancels the run of its previous commit. Every
commit on `main` gets its own run, so merges in quick succession do not cancel
each other.

When every job of a `full` run has passed, **Upload CI plugin artifact** builds
the ZIP and keeps `dist/<slug>.zip` and its checksum as a workflow artifact for
three days. The job fails if either file is missing.

The checks run directly on the project tree. (The wp-plugin-base template
itself initializes its example plugin before running them — that is base-scope
and documented in the base repository under `template-docs/`; it does not apply
here because derived projects are already initialized.)

## Protecting main

The documentation and the workflows treat **CI gate** as required, but a new
repository does not enforce it. Repository administrators can add the ruleset
that wp-plugin-base uses for itself: changes reach `main` only through a pull
request with a passing **CI gate** on an up-to-date branch, review conversations
are resolved, and force-pushes and deletion are blocked, for administrators too.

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
```

`integration_id` 15368 is GitHub Actions. Rulesets on private repositories need
a paid GitHub plan. Run the command after the first push, once **CI gate** has
run on `main`.

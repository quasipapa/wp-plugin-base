---
scope: base
---

# CI of the template itself

`.github/workflows/ci.yml` in this repository verifies **wp-plugin-base the
template**, not a finished plugin. The raw template ships `{{PLACEHOLDER}}`
tokens that are only expanded by `scripts/init-template.mjs`, so lint, tests
and the build cannot run on the raw tree.

Therefore every CI job that executes checks runs `npm run init:example` after
`npm ci`. That initializes the example plugin in place with the values from
`plugin.config.json` (`example-plugin`), so the gates verify exactly the tree
a derived project gets after `scripts/init-template.mjs`. CI runners are
ephemeral, so the in-place initialization never modifies the template checkout.

`npm run init:example` is a no-op once a project is initialized
(idempotency guard in `scripts/init-template.mjs`), which is why the same
workflow file is safe for derived projects: their `template-docs/` directory
no longer exists, so the guard skips initialization and the checks run
directly on their tree.

## Tests of the raw template

`template-tests/` checks the file classes, `init-template.mjs`, the audit, the
upgrade and the adoption. These tests need the tree before `init`, so the **Documentation** job runs them, together
with `check:docs` and `format:check` on the raw tree, before it initializes the
example plugin. That job runs in every change class and is required by the
**CI gate**. `init` removes `template-tests/`, and derived plugins skip the step.

To run them locally, use a clone in which `npm ci` has run. Every test works on
its own copy, so they do not change the checkout:

```bash
node --test template-tests/*.test.mjs
```

`upgrade.test.mjs` covers the life of a plugin: create it from a release, change
files, upgrade it twice, audit it. It also adopts a plugin that was not created
from the base, keeps one conflict, takes the base's file for another, and
upgrades it once more. It builds three base releases in a local
repository and redirects the GitHub URL of the base to it through Git's
`insteadOf` setting. The plugin's `origin` is a local bare repository, and `gh` is
a stub. The scripts therefore run exactly as in a plugin, but reach nothing on
GitHub.

The comparison itself has unit tests in `scripts/upgrade-plan.test.mjs`. They run
with `npm run test:ci`, also in derived plugins.

The tests in `init-template.test.mjs` follow the steps from the root `README.md`, except for those that need
GitHub or Docker (`gh`, `npm run i18n:generate`). Run these by hand when you
change the steps.

## Toolchain in CI

- Node.js comes from `NODE_VERSION` in all workflows, npm from that Node.js
  release. `npm run check:docs` keeps `NODE_VERSION`, `engines` and the version
  matrix equal.
- `jsdom` is a direct dev dependency although only Vitest uses it. Vitest
  declares it as an optional peer, which npm 11 does not install and Dependabot
  drops from the lockfile. `scripts/ci.test.mjs` guards this.
- `npm run check` needs Docker for the Composer and WP-CLI containers, but no
  running WordPress site. Only the `wordpress` and `wordpress-minimum` jobs
  start one.
- The Playwright server in `scripts/playwright-server.sh` takes its version from
  `@playwright/test` in `package.json`, so a Dependabot update of that package
  needs no second change.

## Release workflows

The base has two release workflows; [releases](releases.md#workflows) describes
both:

- `base-release.yml` publishes the base. It is base-only. Like `release.yml`,
  it runs `npm run test:minimum` after `npm run test:local`;
  `template-tests/release.test.mjs` checks both workflows, because
  `scripts/ci.test.mjs` runs in plugins, which have no `base-release.yml`.
- `release.yml` publishes plugins. In the base it skips tag pushes and only runs
  when dispatched, as a dry run of the example plugin.

The **CI plugin artifact** job and `release.yml` read the ZIP path from
`PACKAGE_ZIP`, which `scripts/lib/print-github-env.mjs` sets to
`dist/<slug>.zip`. `scripts/ci.test.mjs` checks that every job using it loads it
first and does not add `dist/` again, and that the upload fails without files.

## Merging into main

The `Protect main` ruleset applies to everyone, including administrators:

- Changes reach `main` only through a pull request. Force-pushes and deleting
  the branch are blocked.
- **CI gate** must pass, and the branch must be up to date with `main`.
- Review conversations must be resolved. No fixed number of approvals is
  required.

When several pull requests are open, merge them one at a time:

1. Merge a pull request whose **CI gate** passed on the current `main`.
2. Update the next pull request with `gh pr update-branch <number>`, or with the
   comment `@dependabot rebase`, and wait for its new **CI gate** result.

GitHub deletes the branch of a merged pull request automatically. Branches of
pull requests closed without a merge have to be deleted by hand.

Every commit on `main` gets its own CI run, so a second merge does not cancel
the run of the first one. Pull request runs still cancel the run of their
previous commit.

The ruleset and the automatic deletion are settings of this repository. Derived
plugins do not inherit them; `docs/operations/ci.md` gives the commands that
set up the same rules.

## Gotchas when changing the template

- Do not add lines above `__( ... )` calls in `src/edit.jsx` (or any file
  referenced from `languages/*.pot|po`): `i18n:check` regenerates the
  catalogs and diffs them, so line references must stay stable. Import new
  styles from `src/index.js` instead.
- `init-template.mjs` must never read/write binary files (`.mo`) as UTF-8 —
  that corrupts them and breaks `i18n:check`. Binary files are only renamed.
- `plugin.config.json` `requiredPackageEntries` must match what
  `npm run build` actually emits (e.g. `build/index.css` requires an
  `editor.scss` import).

Project-scope CI documentation for derived plugins lives in
`docs/operations/ci.md` (this directory is not copied into derived projects).

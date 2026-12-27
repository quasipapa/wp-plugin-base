---
scope: base
---

# AGENTS.md — wp-plugin-base (the template itself)

This file describes **wp-plugin-base the repository**. The `AGENTS.md` that
derived plugins receive lives at
[`template-meta/project/AGENTS.md`](template-meta/project/AGENTS.md) and is
copied to the project root by `scripts/init-template.mjs`.

## Documentation scopes

- **base scope** (`scope: base`): `template-docs/`, this file, root
  `README.md`, `CHANGELOG.md` — about the template. Not copied into derived
  plugins. Example: the template's own CI process lives in
  `template-docs/ci.md`.
- **project scope** (`scope: project`): `docs/`, `template-meta/project/` —
  the skeleton derived plugins inherit. `docs/using-the-base/` is managed and
  refreshed by base upgrades. Example: CI of derived projects is
  `docs/operations/ci.md`.

Rule of thumb: docs about wp-plugin-base itself (its CI, release, tooling) go
to `template-docs/`; docs inherited by derived plugins go to `docs/`. Project
files must not link to `template-docs/` (missing after init) — use inline code
or a GitHub URL.

The [single source](docs/documentation-policy.md#single-source) rule spans both
scopes: each fact has one owner in either `template-docs/` or `docs/`. When
plugins need something `template-docs/` holds, move it to `docs/` and, in the
same change, replace the `template-docs/` copy with a link (base files may link
to `docs/`). Example: the known Dependabot alerts live only in
`docs/using-the-base/known-alerts.md`.

`npm run check:docs` enforces the scope markers.

## File ownership

`template-meta/file-classes.json` assigns every file to one class. Add new files
there; a test fails otherwise. See
[architecture](template-docs/architecture.md#file-classes).

- **managed**: change it here. Derived plugins get it with the next upgrade.
  Link a new managed document under `docs/` from `docs/reading-guide.md`; a test
  fails otherwise. Rules for agents in all plugins go to
  `docs/development/agent-rules.md`, not to `template-meta/project/AGENTS.md`
  ([ADR 0013](template-docs/decisions/0013-managed-agent-rules.md)).
- **seeded**: a change here reaches only new plugins. Existing plugins need a
  migration note in `CHANGELOG.md`.
- **baseOnly**: never reaches a plugin.

The agent skill lives in `skills/wp-plugin-base/` and is `baseOnly`
([ADR 0008](template-docs/decisions/0008-skill-in-base.md)). Its `create`
must keep working with every release from v0.2.0 on.

## Working on the base

- English for code, comments, commits and docs; GPL-2.0-or-later.
- The template must stay a working example plugin: `npm run check` and
  `npm run test:local` green on `main`.
- `npm run check` needs an initialized tree, and `init` rewrites the checkout.
  Run it in a throwaway clone:
  `npm ci && npm run init:example && npm run composer:install && npm run check`.
- Reproduce a bug that deletes or changes files in a throwaway clone or
  worktree as well. `main` is checked out here, so create the worktree with
  `git worktree add --detach <dir> main`. Chain every step with `&&`, starting
  at the `cd`, so that a failed `cd` stops them before they touch this
  checkout.
- Changes to managed files reach plugins with a base release: a `v*` tag runs
  `base-release.yml`. See [releases](template-docs/releases.md).
  `release.yml` is the plugins' workflow; here it only runs dry runs.
- Derived projects upgrade via `scripts/base-upgrade.mjs`; never edit their
  managed files from here.
- The base is tested end to end in the plugin
  [quasipapa/wppb-acceptance](https://github.com/quasipapa/wppb-acceptance):
  create, release, upgrade. See
  [test plugin](template-docs/README.md#test-plugin).
- Generic WordPress knowledge is not duplicated here — see
  [WordPress/agent-skills](https://github.com/WordPress/agent-skills).

## Commands

| Task | Command |
| --- | --- |
| Source gate | `npm run check` |
| Full local gate | `npm run test:local` |
| Raw template tests | `node --test template-tests/*.test.mjs` |
| Audit a derived project | `node scripts/base-audit.mjs` (inside the derived repo) |
| Adopt the base in an existing plugin | `node <base checkout>/scripts/base-adopt.mjs --dry-run` (inside the plugin) |

---
scope: base
---

# ADR 0008: The agent skill lives in the base repository

- Status: Accepted, implemented with WP5
- Date of decision: 2026-12-20
- Origin: WP5 in [#6](https://github.com/quasipapa/wp-plugin-base/issues/6)

## Context

The skill lived in `quasipapa/wp-plugin-base-skill`. After WP3 its `SKILL.md`
still described the old audit and upgrade, because nothing in the base checked
it. Its only own logic is `create`; audit and upgrade are scripts of the base.

## Decision

The skill lives in `skills/wp-plugin-base/` of this repository and is
`baseOnly`. It describes `create` in full and only points to audit and upgrade.
The version-specific instructions stay in the managed guides of each plugin
(`docs/using-the-base/`). Agent rules of a plugin belong in its `AGENTS.md`;
for base topics, the managed guides take precedence. The old repository is
deleted.

## Alternatives considered

- **A separate repository:** independent releases, but a second test harness,
  CI and pull request for every change, and the drift that happened after WP3.
- **The skill as a managed file:** every plugin gets a copy that matches its
  scripts, but plugins do not need `create`, and extending the copy locally
  causes a conflict on every upgrade.

## Consequences

`template-tests/` tests `create` against a local base, and `check:docs` reads
`SKILL.md`. A change of the skill is released with the base; the first release
with it is v0.3.0. `create` must work with every release from v0.2.0 on, so it
uses only the interface that `init-template.mjs` keeps stable.

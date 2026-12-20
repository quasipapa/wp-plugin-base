---
scope: base
---

# ADR 0005: Create plugins from a release tag

- Status: Accepted, implemented with WP5
- Date of decision: 2026-12-20
- Origin: decision D5 in [#6](https://github.com/quasipapa/wp-plugin-base/issues/6)

## Context

The GitHub template function copies the current state of a branch. The result
depends on the day and can contain unreleased changes.

## Decision

The `create` command of the skill starts from a release tag, by default the
newest one.

## Alternatives considered

- The GitHub template function: simple, but copies only a branch. The manual
  way in the README clones a release tag instead.

## Consequences

New plugins are reproducible, and their `baseVersion` describes their files
exactly. `create` has to fetch the tag and create the repository itself.

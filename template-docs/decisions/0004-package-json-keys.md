---
scope: base
---

# ADR 0004: Upgrade package.json key by key

- Status: Accepted, upgrade part implemented with WP3
- Date of decision: 2026-12-20
- Origin: decision D4 in [#6](https://github.com/quasipapa/wp-plugin-base/issues/6)

## Context

Plugins own the name, version and additional dependencies in `package.json`, but
need the toolchain updates of the base. Neither "managed" nor "seeded" fits the
whole file.

## Decision

`package.json` is seeded. The upgrade maintains the base's entries in `scripts`,
`devDependencies`, `overrides` and `engines` one key at a time, and only if the
plugin has not changed them. `base-lock.json` records their base values under
`packageJson` for that comparison.

`package-lock.json` is seeded as well and regenerated after such an upgrade.
`composer.json` is seeded without an automatic upgrade.

## Alternatives considered

- Managing the whole file: every plugin would have a permanent conflict.
- Leaving the file entirely to the plugin: the managed scripts and workflows
  would soon not match the installed tools.

## Consequences

Entries that a plugin adds are never touched. Changes to `composer.json` need a
migration note in the changelog.

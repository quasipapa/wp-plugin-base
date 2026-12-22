---
scope: base
---

# ADR 0011: Plugins declare their minimum at or above the base's

- Status: Accepted
- Date of decision: 2026-12-22
- Origin: decision C2 of the adoption inventory of `youtube-player`
  ([D1 of #21](https://github.com/quasipapa/wp-plugin-base/issues/21)),
  implemented in D3
- Amends: [ADR 0009](0009-wordpress-6-6-minimum.md), its consequence on
  raising the minimum

## Context

[ADR 0009](0009-wordpress-6-6-minimum.md) let a plugin raise its minimum by
changing the managed `.wp-env.minimum.json` together with its own files. The
file then stays a local change: the audit reports it, and every base change to
it is an upgrade conflict. The version matrix in the managed
`docs/development/versions.md` had the same problem.

`check-docs.mjs` also compared the minimum with
`docs/architecture/decisions/0002-minimum-wordpress-and-dynamic-rendering.md`,
a file of youtube-player that the base does not have. In youtube-player it says
6.1 and is superseded by its ADR 0009 (6.6), so the adoption simulation of D1
failed on it.

## Decision

- The base's minimum is in `.wp-env.minimum.json` (`core`, `phpVersion`) and in
  the rows "Base WordPress minimum" and "Base PHP minimum" of `versions.md`.
  Both are managed and change only with a base release.
- The plugin's minimum is where WordPress and Composer read it: `Requires at
  least` in the plugin header and `require.php` in `composer.json`. A plugin may
  set it above the base's; no configuration key states it a second time.
- `check:docs` requires the plugin's minimum to be at least the base's, and
  `readme.txt`, the plugin header's `Requires PHP`, `config.platform.php` and
  NFR-001 to equal it. It reads no ADR.
- The minimum lane runs the plugin's minimum. `scripts/wp-env.sh` sets
  `WP_ENV_CORE` and `WP_ENV_PHP_VERSION` from `scripts/lib/platform-minimum.mjs`
  for every wp-env call with `.wp-env.minimum.json`; wp-env gives these
  precedence over the file and passes them to its lifecycle scripts.

## Alternatives considered

- A key in `plugin.config.json`, such as `platformMinimum`: needs a schema
  change and states the minimum a second time next to the plugin header.
- Keep ADR 0009's rule and only change the check to "at least": every plugin
  that raises its minimum keeps a permanent conflict on
  `.wp-env.minimum.json`.
- A generated `.wp-env.minimum.override.json`: wp-env reads it, but the file is
  ignored by Git and meant for local overrides of the developer, which the lane
  would overwrite.

## Consequences

- A plugin raises its minimum in its own files only; see
  [versions](../../docs/development/versions.md#platform-minimum).
- The CI PHP matrix in the managed `ci.yml` still starts at the base's PHP
  minimum. A plugin that raises its PHP minimum changes it, and the audit
  reports `ci.yml` as a local change. No plugin needs this yet.
- youtube-player's ADR 0002 no longer fails the check; D5 keeps it as a
  superseded record.

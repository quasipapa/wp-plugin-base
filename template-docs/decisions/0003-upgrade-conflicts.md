---
scope: base
---

# ADR 0003: Conflicts keep the local file and the upstream hash

- Status: Accepted, upgrade part implemented with WP3
- Date of decision: 2026-12-20
- Origin: decision D3 in [#6](https://github.com/quasipapa/wp-plugin-base/issues/6)

## Context

When a managed file was changed in the plugin, the upgrade kept it but stored
the hash of the local file in the lock. The next upgrade then took the file for
unchanged and overwrote it without notice.

## Decision

If a managed file changed both in the plugin and in the base, the local file
stays, the upgrade pull request reports it, and the lock stores the hash of the
file as the base delivers it at the target version.

## Alternatives considered

- Merging automatically: can produce a file that neither side has tested.
- Stopping the upgrade: one conflict would block all other updates.

## Consequences

The hashes in `managedFiles` describe the base, never the plugin. A local change
therefore shows up in every audit until it is dropped or adopted by the base.

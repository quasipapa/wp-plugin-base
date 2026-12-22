---
scope: base
---

# ADR 0010: Existing plugins adopt the base from a checkout of the release

- Status: Accepted, implemented with D2 of #21
- Date of decision: 2026-12-22
- Origin: D2 in [#21](https://github.com/quasipapa/wp-plugin-base/issues/21)

## Context

Audit and upgrade run from the plugin's own `scripts/` and read its lock. A
plugin that was not created from the base has neither, and there was no way to
get them. `youtube-player` is the first such plugin.

An experiment (2026-12-22) ran the upgrade of v0.4.1 on a fixture plugin that
got a `plugin.config.json`, a lock with a made-up `baseVersion` but without
entries, and borrowed upgrade scripts:

- **Works:** the empty lock is valid. The rows "absent, not in the lock: add"
  and "present, not in the lock: conflict" of `planUpgrade()` are what adoption
  needs. Identical files are `unchanged`, the plugin's own `package.json` keys
  stay, the lock gets the base's hashes
  ([ADR 0003](0003-upgrade-conflicts.md)), and the next audit reports the kept
  files as `locally-modified`.
- **Does not work:** the plugin has nothing to run it with. The upgrade
  refuses a target that is not newer than `baseVersion`, so the empty lock
  needs a made-up older version, and the report then copies that version's
  changelog and migration notes, which do not apply. Nothing reports files the
  base does not know, such as a managed file under another name, or seeded
  files the plugin lacks.
- **Depends on the plugin:** a dependency that the plugin keeps at another
  version can make the `package-lock.json` refresh fail. The run then stops
  without a change.

## Decision

`scripts/base-adopt.mjs` adopts the release of the checkout it runs from. The
plugin author writes `plugin.config.json`, clones the release tag and runs the
script in the plugin. It plans with an empty lock and the shared code of the
upgrade, commits one change to the branch `base/adopt-<tag>`, pushes it and
opens a pull request, as the upgrade does. Its report lists conflicts, added
files and `package.json` entries, files the base does not know, and seeded files
the plugin lacks. It adds no seeded file, has no changelog section, and refuses
a plugin that already has a lock. `--dry-run` only prints the report.

The script is `baseOnly`. The guide for plugin authors is the managed
`docs/using-the-base/adopt.md`. The skill only points to it, as it does for
audit and upgrade ([ADR 0008](0008-skill-in-base.md)).

## Alternatives considered

- **A skill command that runs the release's script:** convenient for agents,
  but the skill would have to work with every release from the one that
  introduces it, for a command that each plugin runs once.
- **A self-contained skill command, like `create`:** it would repeat the
  comparison and the lock format with Node.js built-ins only, and drift from
  the upgrade.
- **An empty lock plus the upgrade:** no new code, but the made-up base version
  and the borrowed scripts above.
- **A local branch without a pull request:** the upgrade already publishes, and
  the pull request carries the report.

## Consequences

Adoption needs no installed dependencies and no lock schema change, and the
script always matches the files of its release. Adopting from a later release
means a checkout of that tag. Kept conflicts stay visible in every audit until
the plugin takes the base's file or the base takes the change.

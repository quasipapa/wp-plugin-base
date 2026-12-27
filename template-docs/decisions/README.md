---
scope: base
---

# ADRs of wp-plugin-base

Architecture decision records about the base itself. Numbered files
`0001-….md`; the base's project-skeleton ADR directory
[`docs/architecture/decisions/`](../../docs/architecture/decisions/) is reserved
for derived plugins.

| ADR | Decision |
| --- | --- |
| [0001](0001-file-classes.md) | Every file is managed, seeded or base-only |
| [0002](0002-base-version.md) | The base version has its own source |
| [0003](0003-upgrade-conflicts.md) | Conflicts keep the local file and the upstream hash |
| [0004](0004-package-json-keys.md) | `package.json` is upgraded key by key |
| [0005](0005-create-from-release-tag.md) | Plugins are created from a release tag |
| [0006](0006-pre-releases.md) | `0.x` releases are pre-releases |
| [0007](0007-separate-release-workflows.md) | Base and plugins publish with separate workflows |
| [0008](0008-skill-in-base.md) | The agent skill lives in the base repository |
| [0009](0009-wordpress-6-6-minimum.md) | Plugins require WordPress 6.6 and test the minimum |
| [0010](0010-adopt-from-base-checkout.md) | Existing plugins adopt the base from a checkout of the release |
| [0011](0011-plugin-platform-minimum.md) | Plugins declare their minimum at or above the base's |
| [0012](0012-managed-workflows.md) | Workflows stay managed files, plugins add their own next to them |
| [0013](0013-managed-agent-rules.md) | Generic agent rules and reading paths are managed documents |
| [0014](0014-layered-quality-gate.md) | A layered quality gate runs locally and in CI |
| [0015](0015-reproducible-release-package.md) | The release ZIP is reproducible and built from an allowlist |
| [0016](0016-documentation-checks-and-metadata-gate.md) | Documentation is checked in every change, metadata in a focused gate |
| [0017](0017-vitest-unit-test-runner.md) | Vitest runs the JavaScript unit tests |
| [0018](0018-verified-main-commits.md) | Pull requests are up to date and every `main` commit is verified |

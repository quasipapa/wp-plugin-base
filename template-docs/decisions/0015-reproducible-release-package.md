---
scope: base
---

# ADR 0015: The release ZIP is reproducible and built from an allowlist

- Status: Accepted – documented retrospectively
- Date of decision: 2026-09-10 in youtube-player; in the base since its first
  version (2026-11-03)
- Origin: youtube-player's
  [ADR 0006](https://github.com/quasipapa/youtube-player/blob/main/docs/architecture/decisions/0006-reproducible-allowlisted-release-package.md)
- Evidence: `scripts/build-zip.sh`, `scripts/check-delivery.mjs`,
  `.github/workflows/release.yml`
- Affected requirements: [NFR-006](../../docs/requirements/quality.md#nfr-006),
  [NFR-007](../../docs/requirements/quality.md#nfr-007)

## Context

The ZIP of a plugin must not contain sources, tests, repository files or
dependency tooling, and it must be attributable to a reviewed commit. Packing a
whole directory includes such files, and file timestamps make otherwise
identical ZIPs differ.

## Decision

- `build-zip.sh` builds the assets and copies only the files and directories
  that `packageFiles` and `packageDirs` in `plugin.config.json` name.
- The ZIP has sorted entries with a fixed timestamp and fixed permissions. Its
  SHA-256 checksum is published with it.
- `check-delivery.mjs` compares the version declarations, the license and the
  text domain. In the ZIP, it verifies the checksum, rejects entries outside the
  allowlist and requires those in `requiredPackageEntries`. CI and the release
  use the same script.
- A `v*` tag runs the complete gate and these checks before anything is
  published. The [release guide](../../docs/operations/releases.md#publish)
  describes the steps.

In youtube-player, the allowlist was part of the script. The base moved it to
`plugin.config.json`, so that a plugin changes it without changing a managed
file.

## Alternatives considered

- **Archive the repository or the working directory:** development files reach
  the ZIP unless every one of them is excluded.
- **Accept ZIPs that depend on timestamps:** two builds of one commit could not
  be compared.
- **Publish without a checksum or version comparison:** a download could not be
  verified, and the tag could name another version than the plugin.

## Consequences

- The same source and toolchain give the same bytes.
- Development files stay out by construction. A new runtime path must be added
  to `plugin.config.json`; one that must never be missing belongs in
  `requiredPackageEntries` as well.

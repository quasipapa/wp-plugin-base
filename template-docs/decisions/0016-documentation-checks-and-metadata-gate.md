---
scope: base
---

# ADR 0016: Check documentation in every change and metadata in a focused gate

- Status: Accepted – documented retrospectively
- Date of decision: 2026-11-01 in youtube-player; in the base since its first
  version (2026-11-03)
- Origin: youtube-player's
  [ADR 0007](https://github.com/quasipapa/youtube-player/blob/main/docs/architecture/decisions/0007-change-sensitive-ci.md)
- Evidence: decisions of the project owner in
  [youtube-player#73](https://github.com/quasipapa/youtube-player/issues/73); probe runs in its
  [CI audit](https://github.com/quasipapa/youtube-player/blob/main/docs/audits/ci-73.md)
- Affected requirements: [NFR-005](../../docs/requirements/quality.md#nfr-005),
  [NFR-006](../../docs/requirements/quality.md#nfr-006)

## Context

CI ran the complete gate for every pull request, also for a corrected sentence.
Documentation is part of the product, however: a change to code or tooling can
break its links, contracts and version references. Metadata such as
`readme.txt` ships in the ZIP and needs the build and package checks, but not
the PHP, WordPress and browser suites.

## Decision

- The documentation job runs for every change class, and its failure blocks
  every pull request.
- Metadata changes run a job of their own. It builds the ZIP and checks versions
  and package without Composer, PHP, WordPress, browsers or Plugin Check. It
  shares `check-delivery.mjs` with the full suite and the release.
- Only paths on an explicit allowlist count as documentation or metadata. Every
  other path, also an unknown one, selects the full suite, and mixed changes get
  the strongest class.
- Files with executable code, such as the main PHP file, are never metadata,
  even if only a version changes. Translation catalogs select the full suite,
  because their check needs WP-CLI.
- The workflow starts for every pull request. One final job, **CI gate**, is the
  only required check. It accepts a skipped job only if the class does not need
  it.
- The label `ci:full` can force the full suite, and nothing can shorten it.
  Release tags always run the complete gate.

The [CI contract](../../docs/operations/ci.md#change-classes-and-jobs) lists the
classes, paths and jobs.

## Alternatives considered

- **Metadata through the existing job "Build and version":** fewer changes to
  the workflow, but the job also starts Composer, WP-CLI and all source checks,
  so it saves little.
- **Metadata through the full suite:** simple, but runs unrelated PHP and
  browser checks for a bounded change.
- **Documentation checks only for documentation changes:** misses documentation
  that a change to code, dependencies or automation made wrong.

## Consequences

- Documentation and metadata changes get a result quickly. If the class is
  uncertain, the change gets the full suite.
- The allowlists are in `classify-changes.mjs`, a managed file. A new path needs
  a base release and a test in `ci.test.mjs`.
- Unit tests cannot show which jobs GitHub starts. A change to the
  classification, the gate or the job conditions is therefore
  [tried with probe pull requests](../ci.md#probing-changes-to-the-ci-classification).
- Plugins that protect `main` name the gate in their ruleset. Renaming it is a
  breaking change.

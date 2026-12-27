---
scope: base
---

# ADR 0014: A layered quality gate that runs locally and in CI

- Status: Accepted – documented retrospectively
- Date of decision: 2026-09-08 in youtube-player; in the base since its first
  version (2026-11-03)
- Origin: youtube-player's
  [ADR 0005](https://github.com/quasipapa/youtube-player/blob/main/docs/architecture/decisions/0005-layered-quality-gate.md)
- Evidence: `scripts/local-tests.sh`, `.github/workflows/ci.yml`
- Affected requirements: [NFR-004](../../docs/requirements/quality.md#nfr-004),
  [NFR-005](../../docs/requirements/quality.md#nfr-005)

## Context

Static checks alone cannot verify a dynamic WordPress block, its behavior in
the editor, a responsive layout or keyboard focus. Browser tests alone are slow
and do not cover both ends of the supported PHP range efficiently.

## Decision

- Each risk is tested on the cheapest layer that verifies it reliably. The
  layers, from formatting to manual acceptance, are in the
  [test strategy](../../docs/testing/strategy.md).
- One command, `npm run test:local`, runs the complete gate on a developer's
  machine. CI and the release workflow run the same scripts.
- PHP lint and unit tests run in CI on each version of the PHP matrix.
- Lockfiles and exact versions fix the tools, so that the gate gives the same
  result everywhere.
- Screen readers, visual judgement and external services stay manual cases.

## Alternatives considered

- **One browser suite for everything:** slow, and inefficient for more than one
  PHP version.
- **Only linters and unit tests:** they do not show that the block works in
  WordPress and in a real browser.
- **Checks only in CI, without a local entry point:** contributors could not
  reproduce a result before they push.

## Consequences

- A failure appears on the cheapest layer that can detect it, and critical flows
  run in WordPress and a real browser.
- The complete gate needs Docker and takes longer than the source gate
  `npm run check`. [ADR 0016](0016-documentation-checks-and-metadata-gate.md)
  therefore gives documentation and metadata changes shorter paths.
- [ADR 0009](0009-wordpress-6-6-minimum.md) added the minimum lane, and
  [ADR 0017](0017-vitest-unit-test-runner.md) chose the JavaScript test runner.

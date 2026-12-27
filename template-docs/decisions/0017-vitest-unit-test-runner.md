---
scope: base
---

# ADR 0017: Vitest runs the JavaScript unit tests

- Status: Accepted – documented retrospectively
- Date of decision: 2026-11-01 in youtube-player; in the base since its first
  version (2026-11-03)
- Origin: youtube-player's
  [ADR 0008](https://github.com/quasipapa/youtube-player/blob/main/docs/architecture/decisions/0008-vitest-unit-test-runner.md)
- Evidence: decision of the project owner in
  [youtube-player#79](https://github.com/quasipapa/youtube-player/issues/79); pilot of the Browser Mode in
  [youtube-player#80](https://github.com/quasipapa/youtube-player/issues/80)
- Affected requirements: [NFR-004](../../docs/requirements/quality.md#nfr-004),
  [NFR-005](../../docs/requirements/quality.md#nfr-005)

## Context

Since version 36, `@wordpress/scripts` runs `test-unit-js` on Vitest. Jest
remains only as the adapter `test-unit-jest`, which is in maintenance mode.
youtube-player had pinned Jest, its WordPress preset and Babel to stay on Jest.

## Decision

- Unit tests run on Vitest through `wp-scripts test-unit-js`, with the managed
  configuration `vitest.config.mjs`. The base has no direct Jest dependency.
- Tests import `describe`, `it`, `expect`, hooks and `vi` from `vitest`. Files
  with JSX end in `.jsx`, because Vite does not parse JSX in `.js` files.
- `@wordpress/*` packages are inlined, so that `vi.mock` applies to their named
  exports.
- `tests/vitest/setup.js` replaces the Jest preset: it provides the browser
  globals and fails a test on unexpected console output.
- `jsdom` is a direct dev dependency with an exact version. Vitest declares it
  only as an optional peer, which npm 11 does not install and Dependabot drops
  from the lockfile; the jsdom project could then not start.
- jsdom is the default environment. Component tests can run in real Chromium in
  a second project, the Vitest Browser Mode. The
  [test strategy](../../docs/testing/strategy.md#vitest-projects) says which
  tests belong where.

## Alternatives considered

- **Stay on Jest with `test-unit-jest`:** avoids the migration, but depends on
  an adapter that is only maintained, and on a set of pinned Jest and Babel
  packages.
- **Run all component tests in the Browser Mode only:** the pilot ran the same
  12 component tests in both environments. They passed in both; Chromium took
  5.5 s including its start, while the complete jsdom run took about 2.5 s. jsdom
  therefore stayed the default.

## Consequences

- Build and unit tests follow the path that the WordPress toolchain develops.
  The migration did not slow the tests down: youtube-player's 87 tests took about
  2.5 s instead of 3.5 s.
- WordPress has no public Vitest preset, so the base maintains the configuration
  and the setup file itself.
- jsdom does not prove behavior in a real browser. The Browser Mode project and
  the Playwright suites cover that.

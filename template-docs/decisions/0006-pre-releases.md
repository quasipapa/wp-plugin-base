---
scope: base
---

# ADR 0006: Publish 0.x as pre-releases

- Status: Accepted, implemented with WP4
- Date of decision: 2026-12-20
- Origin: decision D6 in [#6](https://github.com/quasipapa/wp-plugin-base/issues/6)

## Context

`quasipapa/youtube-player` publishes its `0.x` versions as GitHub pre-releases.
The base needs a rule for its own releases.

## Decision

`0.x` releases of the base are GitHub pre-releases.

## Alternatives considered

- Full releases: `releases/latest` would work, but would present an unfinished
  base as stable, unlike `youtube-player`.

## Consequences

The GitHub endpoint `releases/latest` omits pre-releases. Audit and `create`
have to find the newest release by version order.

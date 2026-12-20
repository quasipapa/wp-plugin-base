---
scope: base
---

# ADR 0002: Separate base version

- Status: Accepted
- Date of decision: 2026-12-20
- Origin: decision D2 in [#6](https://github.com/quasipapa/wp-plugin-base/issues/6)

## Context

The version in `package.json` belongs to the example plugin and is the initial
version of every new plugin. It was also compared with the release tag of the
base, so tag `v0.1.1` failed against `0.1.0`. `init` recorded `v0.0.0` unless an
undocumented option was passed.

## Decision

[`template-meta/base.json`](../../template-meta/base.json) is the only source of
the base version. `init` copies it to `base-lock.json` and then removes the file.

Between two releases it names the **last** tag. The release pull request raises
it.

## Alternatives considered

- Naming the next release on `main`: a plugin created before that release would
  claim to contain it and would never be offered the upgrade.
- Reading the Git tag: a repository created with the GitHub template function
  has neither the tags nor the history.

## Consequences

A plugin created from `main` between two releases can contain newer files than
its `baseVersion` says. The recorded hashes still match its files, so the next
upgrade works.

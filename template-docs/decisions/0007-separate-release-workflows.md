---
scope: base
---

# ADR 0007: Separate release workflows for base and plugins

- Status: Accepted
- Date of decision: 2026-12-20
- Origin: WP4 in [#6](https://github.com/quasipapa/wp-plugin-base/issues/6)

## Context

`release.yml` is a managed file that every plugin needs. In the base, a `v*` tag
started it too. It ran the checks on the uninitialized template and failed with
a PHP parse error, so `v0.1.0` and `v0.1.1` have no release. Had it worked, it
would have published the example plugin's ZIP under the base's tag and compared
the example plugin's version with the base version.

## Decision

- `.github/workflows/base-release.yml` is base-only. It checks the tag against
  `template-meta/base.json` and `CHANGELOG.md`, runs the checks of the template
  and of the initialized example plugin, and publishes a release without files.
- `release.yml` stays the plugins' workflow. Its first job detects the base by
  `template-docs/`. In the base, it runs only when dispatched by hand, as a dry
  run of the example plugin, and never publishes.

## Alternatives considered

- One workflow with steps for both cases: every plugin would carry the base's
  release logic.
- Detecting the base by its repository name: forks and renamed copies would
  publish the example plugin.
- Attaching the example plugin's ZIP to a base release: nobody uses it, and it
  would look like an installable plugin. `create` and the upgrade fetch the tag.

## Consequences

A plugin release starts one more short job. Changes to `release.yml` are tested
in the base by a manual dry run, see [releases](../releases.md#workflows).

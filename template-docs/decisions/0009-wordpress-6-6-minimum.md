---
scope: base
---

# ADR 0009: Plugins require WordPress 6.6 and test the minimum

- Status: Accepted, implemented with WP6; raising the minimum amended by
  [ADR 0011](0011-plugin-platform-minimum.md)
- Date of decision: 2026-12-20
- Origin: WP6 in [#6](https://github.com/quasipapa/wp-plugin-base/issues/6);
  adopted from `quasipapa/youtube-player` (its ADR 0009, issue
  [#132](https://github.com/quasipapa/youtube-player/issues/132))

## Context

The skeleton declared WordPress 6.1. The editor script that `@wordpress/scripts`
builds depends on the `react-jsx-runtime` script handle (`build/index.asset.php`).
WordPress registers that handle only from 6.6. On 6.1 to 6.5 it skips the editor
script, so the example block cannot be inserted or edited; the frontend still
renders. Nothing tested the declared minimum: the integration site ran 6.6,
because Plugin Check needs a recent WordPress.

## Decision

- Plugins built on the base require WordPress 6.6 and PHP 8.0.
- A minimum lane, `npm run test:minimum`, runs Plugin Check and the WordPress
  E2E suite in `tests/e2e/` on exactly these versions
  (`.wp-env.minimum.json`). CI runs it as the required job
  **WordPress minimum integration**, and `release.yml` before publishing.
- The complete gate tests the current WordPress release, 7.2, which
  `readme.txt` declares as `Tested up to`.
- `npm run check:docs` keeps the minimum lane equal to the declared minimums and
  the integration site equal to `Tested up to`.

## Alternatives considered

- Keep 6.1 and bundle the JSX runtime, or register the handle from the plugin:
  works around WordPress's dependency extraction in every plugin, and plugins
  would still test nothing below 6.6.
- Raise the minimum without a lane: the next build change that needs a newer
  WordPress would again go unnoticed.

## Consequences

- Plugins can raise the minimum. Since
  [ADR 0011](0011-plugin-platform-minimum.md) they change only their own files,
  and `.wp-env.minimum.json` keeps the base's minimum.
- Every plugin keeps at least one test in `tests/e2e/`; the lane fails
  otherwise. The base ships one for the example block.
- Plugins created from v0.2.0 or earlier declare 6.1. The migration note in the
  changelog lists their steps.

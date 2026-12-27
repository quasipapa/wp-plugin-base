---
scope: project
---

# AGENTS.md — {{NAME}}

> Entry point for coding agents. **Before the first change, read the
> [agent rules](docs/development/agent-rules.md).** They are binding and hold
> the working rules, commands and definition of done. This file adds only what
> is specific to this plugin.

## Project

WordPress plugin **{{NAME}}** ({{SLUG}}), generated from
[wp-plugin-base](https://github.com/quasipapa/wp-plugin-base) (base version:
see `template-meta/base-lock.json`).

- Language for code, comments, commits and documentation: English.
- Minimum WordPress and PHP: [NFR-001](docs/requirements/quality.md#nfr-001).
- Text domain: `{{TEXT_DOMAIN}}`.
- License: {{LICENSE}}.

## Never

- Edit a file listed under `managed` in `template-meta/file-classes.json`, or
  anything in `template-meta/`: they change only through a
  [base upgrade](docs/using-the-base/upgrade.md).
- Edit `node_modules/`, `vendor/`, `build/`, `dist/` or generated translation
  catalogs.
- Force-push, or commit directly on `main`: changes go through pull requests
  with a green CI gate.

## Read next

- [Agent rules](docs/development/agent-rules.md) — see above.
- [Reading guide](docs/reading-guide.md) — reading paths by role and sources of
  truth.
- [Documentation index](docs/index.md) — the documents of this plugin.

## Rules of this plugin

Rules that only this plugin needs, and its exceptions to the agent rules. None
yet.

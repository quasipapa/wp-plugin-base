---
scope: base
---

# ADR 0013: Generic agent rules and reading paths are managed documents

- Status: Accepted
- Date of decision: 2026-12-27
- Origin: [#54](https://github.com/quasipapa/wp-plugin-base/issues/54)

## Context

`AGENTS.md` and `docs/index.md` are seeded ([ADR 0001](0001-file-classes.md)),
because every plugin adds rules and documents of its own. They also held
guidance that is the same for every plugin. Upgrades never change seeded files,
so corrections did not arrive. On 2026-12-27:

- `godio-import` (v0.4.0) still told agents to run `npm install`, which v0.5.0
  corrected to `npm ci`.
- `wppb-acceptance` (v0.5.0) had `using-the-base/adopt.md` and
  `known-alerts.md`, but its index linked neither. The index of the template
  lacked `adopt.md` too.
- The managed documentation policy promised reading paths by role in the index,
  which only `youtube-player` had.

## Decision

Content that is the same for every plugin is in managed documents:

- `docs/development/agent-rules.md`: working rules, commands and definition of
  done.
- `docs/reading-guide.md`: reading paths by role, sources of truth, and a direct
  link to every managed document under `docs/`. A template test fails if one is
  missing.

The seeded files keep what belongs to the plugin and link to these two.
`AGENTS.md` keeps the plugin's values, its own rules and exceptions, and the few
prohibitions whose violation does the most damage: editing managed or generated
files, force-pushing and committing on `main`.

## Alternatives considered

- **Keep the rules in `AGENTS.md` and announce corrections in migration notes:**
  this is how the rules became outdated.
- **Keep the commands and the definition of done in `AGENTS.md` as well:**
  agents would have them without opening a second file, but the outdated
  `npm install` was in exactly this part.
- **`AGENTS.md` managed:** rejected in [ADR 0001](0001-file-classes.md); a plugin
  with a rule of its own would get a conflict at every change.

## Consequences

- New managed documents and corrected rules reach every plugin through an
  upgrade alone, once the plugin has replaced its old copies with the links.
- Agents load `AGENTS.md` automatically, but not the files it links to. It
  therefore starts with the instruction to read the agent rules, and repeats
  the prohibitions.
- Changing a generic rule takes a base release. Until then, a plugin can state
  an exception in its `AGENTS.md`.
- The two managed documents may link only to documents that every plugin has;
  otherwise `check:docs` fails in the plugins that lack them.

---
scope: base
---

# ADR 0001: Three file classes

- Status: Accepted
- Date of decision: 2026-12-20
- Origin: decision D1 in [#6](https://github.com/quasipapa/wp-plugin-base/issues/6)

## Context

`managed-files.txt` listed files that every plugin has to edit, such as
`package.json`, `README.md` and the requirements. The audit therefore reported
normal plugin work as drift, and an upgrade would have replaced it. Files
missing from the list had no documented owner.

## Decision

Every file of the template belongs to exactly one class in
[`template-meta/file-classes.json`](../../template-meta/file-classes.json):

- **managed**: owned by the base. Upgrades replace it.
- **seeded**: copied once by `init`, then owned by the plugin.
- **baseOnly**: removed by `init`.

A file that every plugin has to edit is never managed. `AGENTS.md` is seeded so
that plugins can add their own rules. `.github/dependabot.yml` is managed
because its groups belong to the managed toolchain.

## Alternatives considered

- `AGENTS.md` managed: keeps the rules current, but every plugin with a rule of
  its own gets a conflict whenever the base changes the file.
- Splitting files into a managed and a local part: needs an include mechanism
  that Markdown, `composer.json` and most other formats lack.

## Consequences

- A test fails for a file without a class.
- Improvements to seeded files do not reach existing plugins. If they matter
  there, the changelog needs a migration note.
- `docs/development/versions.md` stays managed although it also names the
  WordPress minimum, because most of its values belong to the toolchain. A
  plugin with another minimum has a permanent local change there.

---
scope: base
---

# Architecture of the base

How wp-plugin-base becomes a plugin and how it keeps track of its files. The
reasons are in the [decisions](decisions/README.md).

## File classes

[`template-meta/file-classes.json`](../template-meta/file-classes.json) assigns
every tracked file to exactly one class:

| Class | Owner after `init` | `init` | Upgrade | Examples |
| --- | --- | --- | --- | --- |
| `managed` | base | keeps it, records its hash | replaces it | workflows, `scripts/`, tool configuration, process documentation |
| `seeded` | plugin | keeps it | leaves it alone | `src/`, `composer.json`, `plugin.config.json`, requirements |
| `baseOnly` | – | removes it | never delivers it | `template-docs/`, `template-tests/`, `CHANGELOG.md` |

- Paths are those of the raw template. An entry with a trailing slash covers the
  whole directory.
- Files in `template-meta/project/` are seeded and move to the project root,
  where they replace the base's own `README.md`, `AGENTS.md` and `CHANGELOG.md`.
- `package.json` is seeded, but upgrades maintain the base's entries in four
  sections; see [ADR 0004](decisions/0004-package-json-keys.md).
- Managed files may contain placeholders. Their hash is taken after the values
  are filled in.

**When you add a file**, add it to one class. Choose `seeded` if every plugin has
to edit it. `template-tests/` fails for files without a class, with two classes,
and for entries without a file.

## Base version

[`template-meta/base.json`](../template-meta/base.json) names the repository and
the last released tag of the base. It is independent of the version in
`package.json`, which is the initial version of a new plugin. Only the release
pull request changes it.

## Lock format

`init` writes `template-meta/base-lock.json`;
[`base-lock.schema.json`](../template-meta/base-lock.schema.json) defines it.

| Key | Content |
| --- | --- |
| `baseRepo`, `baseVersion` | copied from `base.json` |
| `managedFiles` | SHA-256 of each managed file **as the base delivers it**, with the plugin's values filled in |
| `packageJson` | base values of `scripts`, `devDependencies`, `overrides` and `engines` |

`npm run test:ci` validates the lock and `plugin.config.json` against their
schemas, also in derived plugins.

## Sequence of init

`scripts/init-template.mjs` uses only Node.js modules, so it runs before
`npm ci`:

1. Stop without a change if `template-docs/` is missing: the project is already
   initialized.
2. Check all values, including the derived ones, against
   `template-meta/plugin.config.schema.json`. An invalid value or unknown option
   ends the run before anything is written.
3. Write `plugin.config.json`, and name, description and license in
   `package.json`, `package-lock.json` and `composer.json`.
4. Rename the catalogs in `languages/` to the text domain. Their strings still
   name the example plugin until `npm run i18n:generate`.
5. Replace the placeholders. Values are escaped in JSON and XML files.
6. Rename `plugin-main.php` to `<slug>.php` and move `template-meta/project/` to
   the root.
7. Write the lock.
8. Remove the base-only files. This comes last because step 1 relies on them.

The result is formatted, except for lines that a long text domain makes too long
for Prettier. The documented steps therefore include `npm run format`. It
changes seeded files only, so the audit stays without drift.

## Accepted values

| Value | Rule | Reason |
| --- | --- | --- |
| slug, text domain | lowercase words joined by single dashes, first character a letter | PHP identifiers, block name and CSS classes are derived from the slug |
| prefix, namespace | valid identifier with at least three characters | shorter prefixes fail the WordPress coding standard |
| name, author | one line without `<`, `>`, `\`, `*/` or double braces | they appear in PHP comments, Markdown, JSON and XML |

Quotes, apostrophes and `&` are allowed in names.

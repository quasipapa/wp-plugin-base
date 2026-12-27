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
pull request changes it; see [releases](releases.md#release-steps).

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

## Sequence of create

`skills/wp-plugin-base/scripts/create.mjs` uses only Node.js modules, because an
installed skill has no `node_modules`, and imports nothing from `scripts/`. It
must work with every release from v0.2.0 on.

1. Check without writing: `git`, `npm`, a running Docker, the git identity, the
   `gh` login (not for `--dry-run`), the tag (newest release by version order
   if none is given, at least v0.2.0, present in the base), that the repository
   (not for `--dry-run`) and the target directory do not exist, that the parent
   is a writable directory, and that it lies in no Git work tree (unless
   `--nested`). `gh auth status` calls a token invalid when GitHub cannot be
   reached; its `Error:` line tells a network error from a missing login.
2. Clone the tag into a temporary directory next to the target, remove `.git`,
   check `engines` (only the form `>=X.Y.Z`) and run **the `init-template.mjs`
   of that tag**. It rejects invalid values.
3. Move the result to the target. The temporary directory is removed in any
   case, so a failure up to here leaves nothing behind.
4. `npm ci`, `npm run composer:install`, `npm run format`,
   `npm run i18n:generate`, then one commit on `main`. Releases up to v0.2.0
   have no `composer.lock`; the commit then includes the one that Composer
   resolved. A failure keeps the directory and lists the remaining steps.
5. `gh repo create --source --push`, unless `--dry-run`.

Every command runs asynchronously, so a handler receives SIGINT and SIGTERM. It
passes the signal to the running command and waits for it to end. Then the
`finally` of step 2 removes the temporary directory, a failure in step 4 keeps
the directory as above, and create exits with 128 plus the signal number.
Without the handler, Node.js would exit at once and leave the temporary
directory and the running command behind.

`template-tests/create.test.mjs` runs it against a local base with stubs for
`gh`, `npm` and `docker`.

## Audit and upgrade

`scripts/base-audit.mjs` and `scripts/base-upgrade.mjs` run in the plugin, in the
version the plugin has. Both use the same steps:

1. Clone the target tag of `baseRepo` into a temporary directory.
2. Run **the `init-template.mjs` of that tag** there, with the values from the
   plugin's `plugin.config.json`. The result contains what a new plugin would
   get, and its lock describes the target.
3. Compare three states of each entry: the plugin's lock, the plugin and the
   target. `planUpgrade()` in `scripts/lib/upgrade-plan.mjs` does this for the
   hashes of managed files and for the base's keys in `package.json`.

| Plugin compared with its lock | Target compared with the lock | Status |
| --- | --- | --- |
| any, but equal to the target | any | `unchanged` |
| unchanged | changed | `update` |
| changed | unchanged | `locally-modified` |
| changed | changed | `conflict` |
| absent, not in the lock | new | `add` |
| present, not in the lock | new | `conflict` |
| deleted | changed or unchanged | `missing` |
| unchanged | removed | `remove` |
| changed | removed | `removed-upstream` |
| present | in the tree, but no longer managed | `handed-over` |

Only `update`, `add` and `remove` change the plugin. The last row matters when a
file moves from `managed` to `seeded`: without it, the upgrade would delete a file
that plugins still need.

4. Collect what the plugin has to review by hand (`reviewPlugin()` in
   `scripts/lib/base-release.mjs`). This part only informs: a failure becomes a
   message in the report and stops nothing.
   - **Seeded files whose template changed:** fetch the tag of the plugin's
     `baseVersion` into the clone and compare the two **commits**, because the
     files of the clone are already initialized. The file classes of the target
     decide which files are seeded, for removed files those of the old release.
   - **Documents that link to changed documents:** search the plugin's own
     Markdown files for links to managed documents with the status `update` or
     `remove`. This is a plain text search, because audit and upgrade use only
     Node.js modules and run without `npm ci`.

The audit uses the newest published release as target. Without a newer one, the
target is the plugin's own lock, which leaves only the local changes.

The upgrade writes into a temporary Git worktree on a new branch and refreshes
`package-lock.json` there. If a step fails before the commit, it removes the
worktree and the branch, so the plugin's checkout never changes. The new lock is
the lock of the target, so the hashes are always those of the base
([ADR 0003](decisions/0003-upgrade-conflicts.md)).

**What older plugins rely on.** The upgrade script of an old plugin meets the
files of a new release. Keep these stable, or provide a migration note:

- the options of `init-template.mjs`; a new one needs a default value,
- `init` without installed dependencies,
- the path and format of `template-meta/file-classes.json`; later upgrades also
  read it from the tag of the old release,
- the keys of `base-lock.json`,
- one `## vX.Y.Z` heading per version in `CHANGELOG.md`; the upgrade copies these
  sections into the pull request.

## Sequence of adoption

`scripts/base-adopt.mjs` takes a plugin that was not created from the base onto
it ([ADR 0010](decisions/0010-adopt-from-base-checkout.md)). The plugin has no
base scripts yet, so the script runs from a checkout of the release tag, in the
plugin's directory. It is `baseOnly` and uses only Node.js modules, so the
checkout needs no `npm ci`. It shares its steps with the upgrade
(`scripts/lib/base-release.mjs`):

1. Stop without a change if the directory is not a Git work tree, is the base
   itself, already has `template-meta/base-lock.json`, or lacks
   `plugin.config.json` or `package.json`. Without `--dry-run`, also stop if the
   tree has uncommitted changes or the branch `base/adopt-<tag>` exists
   locally or on origin.
2. Fetch the tag that the checkout's `template-meta/base.json` names and
   initialize it with the plugin's values, as the upgrade does.
3. Compare the plugin with the release from an **empty lock**: every managed
   file and `package.json` entry is `unchanged`, `add` or `conflict`.
4. List the plugin's tracked files that the release does not contain, and the
   release's seeded files that the plugin lacks. Seeded directories such as
   `src/` count as the plugin's and appear in neither list.
5. Print the report. With `--dry-run`, stop here.
6. Apply the plan on a new branch in a temporary worktree, refresh
   `package-lock.json` and write the release's lock, commit once, push and open
   a pull request, exactly as the upgrade does. Seeded files are never written.

The changelog of the base is not part of the report: the plugin had none of the
base's files, so no migration note applies to it.

## Extension points

A plugin adapts the managed files through its own files, so that it does not
change them:

| Need | Where the plugin states it |
| --- | --- |
| Files in the ZIP, translation sources, root documents | `plugin.config.json`: `packageFiles`, `packageDirs`, `requiredPackageEntries`, `i18nUseMap`, `docsRootFiles` |
| Tests of its own scripts | `scripts/*.test.mjs` next to `ci.test.mjs`; `test:ci` runs them |
| Traceability and coverage | `docs/traceability.md`, `docs/testing/coverage.md`; `check:docs` checks them when they exist |
| Agent rules of its own, and exceptions to the managed ones | its `AGENTS.md`; the managed `docs/development/agent-rules.md` points there ([ADR 0013](decisions/0013-managed-agent-rules.md)) |
| Roles of its own kinds of documents | the section "Plugin-specific documents" of `docs/index.md`; the managed policy points there |
| More CI triggers or jobs | a workflow file of its own ([CI](../docs/operations/ci.md#workflows-of-the-plugin), [ADR 0012](decisions/0012-managed-workflows.md)) |
| A higher WordPress or PHP minimum | its header and `composer.json`, at or above `.wp-env.minimum.json` ([ADR 0011](decisions/0011-plugin-platform-minimum.md)) |

## Accepted values

| Value | Rule | Reason |
| --- | --- | --- |
| slug, text domain | lowercase words joined by single dashes, first character a letter | PHP identifiers, block name and CSS classes are derived from the slug |
| prefix, namespace | valid identifier with at least three characters | shorter prefixes fail the WordPress coding standard |
| name, author | one line without `<`, `>`, `\`, `*/` or double braces | they appear in PHP comments, Markdown, JSON and XML |

Quotes, apostrophes and `&` are allowed in names.

---
scope: project
---

# Adopt wp-plugin-base in an existing plugin

<a id="adopt-001"></a>

This guide takes a plugin that was not created from wp-plugin-base onto the
base, so that base releases reach it through upgrades. For a new plugin, see
[build](build.md).

The adoption opens a pull request that adds the files and `package.json`
entries that the base manages, and `template-meta/base-lock.json`. It changes no
file the plugin already has: slug, text domain, block name, PHP prefixes and
your own code stay as they are.

## 1. Prepare

You need `git`, `npm` and a logged-in `gh`. Start from an up-to-date `main`
without uncommitted changes. The plugin needs a `package.json`.

Write `plugin.config.json` in the plugin's root and commit it. The schema in
the base, `template-meta/plugin.config.schema.json`, describes every key. Use
the values that the plugin already has: changing the slug, the text domain or
a prefix of a published plugin breaks what sites have stored. List what the
release ZIP ships in `packageFiles` and `packageDirs`; the base's packaging and
delivery checks read these lists.

## 2. Look at the report

Clone the release next to the plugin and run its adoption script in the
plugin. Releases up to v0.4.1 lack the script.

```bash
git clone --quiet --depth 1 --branch <tag> https://github.com/quasipapa/wp-plugin-base.git wp-plugin-base-<tag>
cd my-plugin
node ../wp-plugin-base-<tag>/scripts/base-adopt.mjs --dry-run
```

`--dry-run` only prints the report and works with uncommitted changes. The
report has these sections:

| Section | What the adoption does | What you do |
| --- | --- | --- |
| Conflicts | keeps your version of a managed file or `package.json` entry | decide per entry: take the base's version or keep yours |
| Added | adds the managed file or entry | nothing |
| Not known to the base | nothing; the file stays yours | remove what the base now provides under another name, with the `package.json` scripts that call it |
| Seeded files that the plugin does not have | nothing; seeded files belong to the plugin | copy those you need from the clone and fill in its placeholders, such as the slug |

Identical files are not listed.

## 3. Adopt

```bash
node ../wp-plugin-base-<tag>/scripts/base-adopt.mjs
```

The script fetches the release, fills in the values from `plugin.config.json`,
commits the result to the new branch `base/adopt-<tag>`, pushes it and opens a
pull request with the report. Your checkout stays on its branch. The clone is
no longer needed afterwards.

## 4. Review the pull request

1. Check out the branch with `git switch base/adopt-<tag>` and run `npm ci`.
2. For each conflict, compare your version with the base's. To take the base's
   version, copy it from the clone and fill in its placeholders. A version you
   keep is reported by every audit as `locally-modified`, as the
   [upgrade guide](upgrade.md#statuses) describes.
3. Handle the files the report lists as not known to the base or missing.
4. Run `npm run check` and push your corrections. The base's checks now apply
   to the whole plugin; for example, `check:docs` requires a `scope` marker in
   every Markdown file. Merge when the **CI gate** is green.

From then on, `node scripts/base-audit.mjs` and `node scripts/base-upgrade.mjs`
work as the [upgrade guide](upgrade.md) describes.

## When the adoption stops

In these cases nothing has changed, neither locally nor on GitHub:

| Message | What to do |
| --- | --- |
| `base-lock.json` exists | The plugin already uses the base. Use the [upgrade](upgrade.md). |
| `plugin.config.json` or `package.json` is missing | Write it first (step 1). |
| `init-template.mjs` fails | The release does not accept a value in `plugin.config.json`. The message names it. |
| uncommitted changes | Commit or stash them. |
| branch already exists | Merge the open adoption, or delete the branch locally and on GitHub. |
| `npm install` fails | A dependency you keep contradicts the base's versions. Align it in `package.json`, then repeat. |

If only the push or the pull request fails, the commit is kept on the local
branch, and the message names the two commands that finish the adoption. To
give up an adoption, close the pull request and delete the branch:

```bash
git branch -D base/adopt-<tag>
git push origin --delete base/adopt-<tag>
```

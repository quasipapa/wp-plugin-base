---
scope: project
---

# Absorb wp-plugin-base updates

<a id="upgrade-001"></a>

A base release reaches your plugin through a pull request. The upgrade never
overwrites a file that you changed. `template-meta/file-classes.json` names the
owner of each file:

- `managed` — owned by the base, replaced by upgrades.
- `seeded` — copied once when the project was created, yours since then.
- `baseOnly` — exists only in the base repository.

The paths are those of the base repository: `plugin-main.php` is your
`{{SLUG}}.php`, and `template-meta/project/` is your project root.

`package.json` is yours, except for the base's own entries in `scripts`,
`devDependencies`, `overrides` and `engines`. Upgrades maintain those one by one.

## Audit

```bash
node scripts/base-audit.mjs         # add --json for machine-readable output
```

The audit changes nothing. It looks for the newest base release, including
pre-releases, and lists what an upgrade to it would do. The first lines tell you
the result of that search:

| Output | Meaning |
| --- | --- |
| `Up to date` | There is no newer release. The list shows only your own changes. |
| `Upgrade available` | There is a newer release. The list compares your project with it. |
| `Could not check` | GitHub was not reachable or `gh` is not logged in. There may be a newer release. |

The exit code is 0 in all three cases.

## Files to review yourself

An upgrade never writes your own files, but a base release can make them
outdated. Audit and upgrade therefore list, for the releases between your base
version and the new one:

| Section | Key in `--json` | Content |
| --- | --- | --- |
| Seeded files whose template changed | `seededFiles` | Seeded files that differ between the two releases, with the path they have in your plugin and a link to the comparison on GitHub |
| Your documents that link to changed documents | `linkingDocuments` | For each managed document that the upgrade updates or removes, your Markdown files that link to it |

- A section without entries is left out. `Could not compare` means that the
  comparison failed, for example because the tag of your base version could not
  be fetched; there may be changes. The rest of the report is still complete.
- The first section leaves out `package.json` and the lockfiles, and changed
  templates of files that your plugin does not have.
- The second section leaves out `docs/audits/`, because dated records are not
  updated.
- In `--json`, each key holds `entries` or `error`. It is `null` if the audit
  did not compare your project with a newer release.

## Statuses

The same comparison decides what the upgrade does. It applies to each managed
file and to each `package.json` entry of the base.

| Status in `--json` | Situation | What the upgrade does |
| --- | --- | --- |
| `unchanged` | identical to the base | nothing |
| `update` | changed only by the base | replaces it |
| `add` | new in the base | adds it |
| `remove` | removed by the base, unchanged in your plugin | removes it |
| `locally-modified` | changed only by you | keeps your version |
| `conflict` | changed by you and by the base, or new in the base while you already have another version | keeps your version and reports it |
| `missing` | deleted by you | does not restore it and reports it |
| `removed-upstream` | removed by the base, changed by you | keeps it and reports it; it is yours from now on |
| `handed-over` | still in the base, but no longer managed | keeps it and reports it; it is yours from now on |

## Upgrade

You need `git`, `npm` and a logged-in `gh`. Start from an up-to-date `main`
without uncommitted changes, because the new branch starts at your current
commit:

```bash
node scripts/base-upgrade.mjs --to v1.2.0 --dry-run   # only shows the report
node scripts/base-upgrade.mjs --to v1.2.0
```

The upgrade

1. fetches the release and fills in the values from `plugin.config.json`,
2. compares it with your project and prints the report,
3. commits the changes to the new branch `base/upgrade-v1.2.0` and refreshes
   `package-lock.json` if dependencies changed,
4. pushes the branch and opens a pull request with the report and the changelog
   of the base since your current version.

Your checkout stays on its branch. You can skip releases. `--dry-run` creates no
branch, commit or pull request and also works with uncommitted changes.

## Review the pull request

1. Read the changelog for migration notes and go through the
   [files to review yourself](#files-to-review-yourself). Changes to seeded
   files, including `composer.json`, never arrive by themselves.
2. Check out the branch with `git switch base/upgrade-v1.2.0` and run `npm ci`.
3. For each conflict, compare your version with the one in the base repository at
   the new tag. Take over what you need. Placeholders such as the slug are not
   filled in there.
4. Run `npm run check` and push your corrections. Merge when the **CI gate** is
   green.

A file that stays different from the base is listed by every audit, and becomes a
conflict again whenever the base changes it. If the change is useful for other
plugins, propose it to the base. Do not edit `template-meta/base-lock.json`: it
records the state of the base, not that of your project.

## When the upgrade stops

In these cases nothing has changed, neither locally nor on GitHub:

| Message | What to do |
| --- | --- |
| uncommitted changes | Commit or stash them. |
| branch already exists | Merge the open upgrade, or delete the branch locally and on GitHub. |
| not newer than the current base version | Choose a newer release. Downgrades are not supported. |
| `git clone` fails | Check the tag and your connection. |
| `git ls-remote` fails | `origin` is missing or not reachable. |
| `init-template.mjs` fails | The release does not accept a value in `plugin.config.json`. The message names it. |
| `npm install` fails | One of your dependencies contradicts the new versions. Adjust `package.json` first, then repeat the upgrade. |
| `git commit` fails | Check your Git identity and commit hooks. |

If only the push or the pull request fails, the commit is kept on the local
branch. The message names the two commands that finish the upgrade. The printed
report is the description for the pull request.

To give up an upgrade, close the pull request and delete the branch:

```bash
git branch -D base/upgrade-v1.2.0
git push origin --delete base/upgrade-v1.2.0
```

To undo a merged upgrade, revert its merge commit. This also restores the old
`base-lock.json`, so the same upgrade can be repeated later.

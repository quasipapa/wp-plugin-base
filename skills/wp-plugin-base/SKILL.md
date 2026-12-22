---
name: wp-plugin-base
description: "Use to create a WordPress plugin from a release of quasipapa/wp-plugin-base (create), to take an existing plugin onto wp-plugin-base (adopt), or to audit or upgrade the base-owned files of a plugin built on wp-plugin-base (audit, upgrade)."
compatibility: "Agent Skills 1.0. Needs git, a logged-in gh, Node.js and npm in the versions the release requires, and a running Docker."
---

# wp-plugin-base

Lifecycle of WordPress plugins built on
[quasipapa/wp-plugin-base](https://github.com/quasipapa/wp-plugin-base). The
base repository is the authoritative source. For generic WordPress knowledge
use [WordPress/agent-skills](https://github.com/WordPress/agent-skills).

## Create

Creates a plugin from a base release and publishes it as a new GitHub
repository. Run it from the directory that should contain the plugin:

```bash
node <this skill's directory>/scripts/create.mjs --name "My Plugin" --slug my-plugin --dry-run
```

| Option | Meaning |
| --- | --- |
| `--name`, `--slug` | plugin name and slug (required) |
| `--repo` | `owner/name` or `name`; default: `<gh login>/<slug>` |
| `--author` | plugin author; default: the `gh` login |
| `--base` | release tag, `v0.2.0` or later; default: the newest release |
| `--dir` | target directory; default: `./<repository name>` |
| `--nested` | allow a target inside another Git work tree, such as a clone of the base |
| `--public` | public repository; default: private |
| `--dry-run` | stop before the GitHub repository is created |
| `--text-domain`, `--namespace`, `--prefix`, `--license` | passed to `init-template.mjs` |
| `--help` | show the options |

The command checks everything first: the tools, Docker, the git identity, the
`gh` login, the tag, that the repository and the directory do not exist yet,
that the parent directory exists and is writable, and that the release's
`init-template.mjs` accepts the values. If the `gh` login fails, the message
says whether `gh` is not logged in or GitHub could not be reached. Then it
fetches the release, initializes it, runs `npm ci`, `npm run composer:install`,
`npm run format` and `npm run i18n:generate`, and commits everything on `main`.
Without `--dry-run` it finally creates the repository and pushes. If a step
fails, the directory stays and the message lists the remaining steps. Up to the
last step nothing exists on GitHub; if the push fails after the repository was
created, the message says how to push.

The command stops if the target lies inside another Git work tree, such as a
clone of the base or the project the skill is installed in. Run it from another
directory, choose another `--dir`, or pass `--nested` if the user wants the
plugin there.

Ctrl+C or SIGTERM up to the initialization leaves nothing behind. Later, the
directory stays, and the message lists the remaining steps.

Before a run without `--dry-run`, confirm the repository name and visibility
with the user: it creates a GitHub repository. Prefer a dry run first.

The new repository starts with open Dependabot alerts that the base cannot fix.
Tell the user in the final report, and point to the plugin's
`docs/using-the-base/known-alerts.md`: it lists the alerts and how to dismiss
them. Releases up to v0.4.0 lack that file; use the
[base's list](https://github.com/quasipapa/wp-plugin-base/blob/main/docs/using-the-base/known-alerts.md)
instead. Do not dismiss alerts without the user's decision.

## Audit and upgrade

Inside a plugin:

```bash
node scripts/base-audit.mjs                          # changes nothing
node scripts/base-upgrade.mjs --to vX.Y.Z --dry-run  # shows the report
node scripts/base-upgrade.mjs --to vX.Y.Z            # opens a pull request
```

The audit compares the plugin with its base release and the newest release.
The upgrade applies a release on a branch, keeps every file the plugin
changed, reports conflicts and opens a pull request.

The plugin's own `docs/using-the-base/upgrade.md` describes the statuses,
conflicts and recovery of the plugin's base version
([current version](https://github.com/quasipapa/wp-plugin-base/blob/main/docs/using-the-base/upgrade.md)).
Follow it; it takes precedence over this skill.

## Adopt

A plugin that was not created from the base adopts it with
`scripts/base-adopt.mjs` of a release, run in the plugin from a clone of the tag
(releases after v0.4.1). It needs a `plugin.config.json` written first, refuses a
plugin that already has a lock, and opens a pull request; `--dry-run` only
prints the report. Follow
[`docs/using-the-base/adopt.md`](https://github.com/quasipapa/wp-plugin-base/blob/main/docs/using-the-base/adopt.md)
of that release. Confirm with the user before a run without `--dry-run`.

## Rules of a plugin

Rules for one plugin belong in that plugin's `AGENTS.md`, not in this skill.
For base topics — file classes, audit, upgrade — the guides in the plugin's
`docs/using-the-base/` take precedence.

## Guardrails

- Change the files listed under `managed` in
  `template-meta/file-classes.json` only through an upgrade.
- Refer to the base by release tag, never by `main`.
- WordPress/agent-skills targets WordPress 7.0 and later. Check the plugin's
  `docs/development/versions.md` before applying version-specific advice.

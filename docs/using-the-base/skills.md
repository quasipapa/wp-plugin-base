---
scope: project
---

# Use the wp-plugin-base agent skill

<a id="skills-001"></a>

The skill lives in the base repository under
[`skills/wp-plugin-base/`](https://github.com/quasipapa/wp-plugin-base/tree/main/skills/wp-plugin-base)
(Agent Skills 1.0 format) and works with Codex, Vibe and other agents that
support that format. Plugins do not contain it: `create` runs before a plugin
exists, and the instructions for audit and upgrade that match your plugin's
base version are the guides in `docs/using-the-base/`.

## Install

```bash
npx skills add https://github.com/quasipapa/wp-plugin-base/tree/<tag>/skills/wp-plugin-base
```

`<tag>` is the newest [release](https://github.com/quasipapa/wp-plugin-base/releases);
the skill is part of releases from v0.3.0 on. Alternatively, copy the folder `skills/wp-plugin-base` of that release into
your agent's skill directory, for example `.agents/skills/`.

## Commands

| Command | What it does |
| --- | --- |
| `create` | Creates a plugin from a base release, commits it and publishes it as a new GitHub repository; `--dry-run` stops before that. See [build](build.md). |
| `audit` | Runs the base audit (see [upgrade guide](upgrade.md)): your changes, the newest base release and what it would change. |
| `upgrade` | Applies a base release on a branch, keeps the files you changed and opens a PR. |

An existing plugin adopts the base with a script of the release, not with the
skill; see [adopt](adopt.md).

`create` needs git, a logged-in `gh`, Node.js and npm in the versions of the
release, and a running Docker. It checks all of them, the tag, and that
neither the repository nor the directory exists before it writes anything. If a
later step fails, the directory stays, and the message lists the remaining
steps. Only the last step reaches GitHub; if its push fails after the
repository was created, the message says how to push.

Run `create` outside other Git repositories: it creates the plugin in the
current directory and stops if that lies inside a Git work tree, for example a
clone of the base. `--nested` allows it. Ctrl+C before the initialization ends
leaves nothing behind.

## Rules of your plugin

Agent rules for your plugin belong in its `AGENTS.md`, not in the skill. The
rules that apply to every plugin are the managed
[agent rules](../development/agent-rules.md). For base topics — file classes,
audit, upgrade — the guides in `docs/using-the-base/` take precedence over
`AGENTS.md` and over the skill.

## Relationship to WordPress/agent-skills

The skill covers only the **base lifecycle** (create/audit/upgrade). Generic
WordPress development knowledge — blocks, plugins, wp-env, REST, Plugin
Directory guidelines — comes from the upstream
[WordPress/agent-skills](https://github.com/WordPress/agent-skills), which the
[agent rules](../development/agent-rules.md) reference. Note that the upstream
skills target WordPress 7.0+; check your own version matrix
(`docs/development/versions.md`) before applying version-specific advice.

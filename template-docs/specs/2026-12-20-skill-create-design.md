---
scope: base
---

# Design: the `create` skill in the base repository (WP5)

Status: draft for approval. Work package WP5 of
[#6](https://github.com/quasipapa/wp-plugin-base/issues/6).

## Intent

A new plugin is created from a **published base release** (ADR 0005) in one
command, by an agent or a person. The result is formatted, has its own
translation catalogs, is committed and is pushed to a new GitHub repository.
WP7 must be able to follow the skill and the guides as written, without
workarounds, and create a plugin from v0.2.0.

## Problems in the current skill

`quasipapa/wp-plugin-base-skill`, `skills/wp-plugin-base/scripts/create.mjs`:

- `gh repo create --template=quasipapa/wp-plugin-base@v0.1.0` names a
  repository that does not exist; the template function copies a branch, not a
  tag.
- `run()` ignores its third argument, so `init` and `npm install` run in the
  caller's directory. The clone is named after the repository, the later steps
  expect the slug.
- It passes `--base-version`, which `init` rejects since WP2.
- The default is the tag `v0.1.0`, which has no release. Nothing is committed,
  although `SKILL.md` says so.
- `SKILL.md` describes the audit and upgrade before WP3 (`managed-files.txt`,
  three statuses, `--base`).

The guides have a related defect: `README.md` and
`docs/using-the-base/build.md` use `gh repo create --template`, which copies
`main`, not a release.

## Goals

- `create` from the newest release by default, or from a given tag ≥ v0.2.0.
- Repository name and slug may differ.
- Every check that can fail runs before anything is written; nothing exists on
  GitHub before the last step.
- `--dry-run` stops before the remote repository is created and leaves a
  committed local plugin.
- The skill lives next to the code it describes, so `check:docs` and the base
  CI catch drift.

## Non-goals

- No scenario runner for the evaluation scenarios. They stay specifications for
  agent evaluations.
- No `create` in the tags themselves: v0.2.0 cannot contain it, and WP7 needs
  it.
- No ruleset or CI setup in the new repository (open in WP6).

## Anti-goals

- A half-created plugin on GitHub after a failed step.
- A skill that repeats the audit and upgrade guides and contradicts the version
  a plugin actually has.

## Approaches

1. **Keep two repositories.** The skill releases independently. But
   `SKILL.md` already drifted after WP3, its tests would need a second harness
   and CI, and every change needs two PRs.
2. **Skill in the base, `managed`.** Every plugin gets a copy that matches its
   scripts. Extending it locally leads to conflicts on every upgrade, and
   plugins do not need `create`.
3. **Skill in the base, `baseOnly`** (chosen). One repository, one PR, one CI;
   the existing lifecycle harness tests `create`. Version-specific knowledge
   stays in the managed guides of each plugin (`docs/using-the-base/`), which
   the skill links instead of repeating. Plugin-specific agent rules live in the
   plugin's own `AGENTS.md` (seeded). The maintainer chose this on 2026-12-20.

## Decided

### Layout

| Path | Class | Content |
| --- | --- | --- |
| `skills/wp-plugin-base/SKILL.md` | baseOnly | create, pointers to audit and upgrade, guardrails |
| `skills/wp-plugin-base/scripts/create.mjs` | baseOnly | the command |
| `skills/wp-plugin-base/eval/scenarios/*.json` | baseOnly | agent evaluation scenarios |
| `template-tests/create.test.mjs` | baseOnly (via `template-tests/`) | tests |

`skills/` is added to `baseOnly` in `template-meta/file-classes.json`.
After the merge the maintainer deletes `quasipapa/wp-plugin-base-skill`. Its
only release never worked, and the maintainer expects no other users. GitHub
can restore a deleted repository for 90 days.

### Skill content

- `create`: the command, its options and what it does.
- Audit and upgrade: one paragraph each and a link to the plugin's own
  `docs/using-the-base/upgrade.md`. No list of statuses or options.
- Precedence: for base topics the plugin's managed guides apply. Plugin-specific
  agent rules belong in the plugin's `AGENTS.md`, not in the skill.

`template-meta/project/AGENTS.md` gets the counterpart: plugin-specific rules
belong in this file; for base topics, the guides in `docs/using-the-base/`
take precedence.

### Command

```text
node skills/wp-plugin-base/scripts/create.mjs --name "My Plugin" --slug my-plugin
  [--repo owner/name] [--author <author>] [--base vX.Y.Z] [--dir <path>]
  [--public] [--dry-run]
  [--text-domain …] [--namespace …] [--prefix …] [--license …]
```

| Option | Default |
| --- | --- |
| `--repo` | `<gh login>/<slug>` |
| `--author` | `gh` login |
| `--base` | newest release by version order, pre-releases included, drafts excluded |
| `--dir` | `./<repository name>` |
| visibility | private; `--public` makes it public |

The init options are passed through unchanged. Unknown options are errors.

### Sequence

1. **Checks, nothing written:** `git`, `npm`, `node` and `docker` are present
   and Docker is running; `git` has a user name and email; `gh` is logged in
   (unless `--dry-run`); the tag exists and is ≥ v0.2.0; the repository does
   not exist (unless `--dry-run`); the target directory does not exist.
2. **Fetch and initialize in a temporary directory** next to the target:
   shallow clone of the tag, remove `.git`, run the tag's own
   `scripts/init-template.mjs`. It validates the values; on failure the
   temporary directory is removed and its message is shown. Check the Node.js
   and npm versions against the tag's `engines`.
3. **Move** the temporary directory to the target.
4. `npm ci`, `npm run format`, `npm run i18n:generate`.
5. `git init -b main`, commit everything as
   `Create <name> from wp-plugin-base vX.Y.Z`.
6. `--dry-run` ends here and prints the next steps.
7. `gh repo create <repo> --private|--public --source=. --push`.

A failure from step 4 on keeps the directory and names the step that failed and
how to continue. Nothing has reached GitHub at that point.

`create.mjs` uses only Node.js built-ins, because an installed skill has no
`node_modules`. It does not import from `scripts/`. The base repository is
`https://github.com/quasipapa/wp-plugin-base.git`; tests redirect it with
`url.<base>.insteadOf`, as `template-tests/upgrade.test.mjs` does.

### Tests (written first)

`template-tests/create.test.mjs`, with the fixture of the lifecycle test (local
base repository with tags, `gh` stub) plus stubs for `npm` and `docker` that
record their calls:

- default is the newest release by version order (`v0.10.0` after `v0.9.0`,
  pre-releases included);
- `--base` selects a tag; a tag below v0.2.0 or an unknown tag is rejected;
- `--repo owner/other-name --slug my-plugin`: directory `other-name`,
  `plugin.config.json` with slug `my-plugin` and repo `owner/other-name`;
- invalid slug, existing directory, existing repository, missing tool: exit
  code ≠ 0, no directory, no `gh repo create`;
- `--dry-run`: one commit on `main`, no `gh repo create`;
- failing `npm` step: directory kept, no `gh repo create`;
- without `--dry-run`: `gh repo create` with `--source` and visibility;
- the created plugin: `base-audit.mjs` reports no drift, no `{{…}}` token.

The tests run in the existing **Documentation** job.

### Verification by hand (done-when of WP5)

From v0.2.0 with differing repository name and slug: `create --dry-run`, then
`node scripts/base-audit.mjs` without drift and `npm run check` green. Record
the result in the PR.

### Documentation

- `docs/using-the-base/skills.md`: install from this repository, commands,
  where plugin-specific rules go.
- `README.md` and `docs/using-the-base/build.md`: the skill as the recommended
  way; the manual alternative clones a release tag instead of
  `gh repo create --template`.
- `AGENTS.md` (base): the skill and its file class.
- `template-meta/project/AGENTS.md`: precedence sentence (seeded, so new
  plugins only; migration note).
- `template-docs/architecture.md`: `skills/` and the `create` sequence.
- ADR 0008: the skill lives in the base and is `baseOnly`.
- `CHANGELOG.md`: new `## Unreleased` section.
- Issue #6: comment with the deviations (one repository instead of two; the
  skill is released with the base, first in v0.3.0).

## Left to the builder

- The exact install command for a skill in a subfolder (`npx skills add` with a
  path or a `/tree/<tag>/skills/wp-plugin-base` URL); verify with `--list`.
  Otherwise document copying the folder.
- Whether shared parts of the test fixture move into `template-tests/helpers.mjs`.
- Wording of the messages and the next-steps output.

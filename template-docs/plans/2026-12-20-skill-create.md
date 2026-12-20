---
scope: base
---

# Skill `create` in the base repository — implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use
> superpowers:subagent-driven-development or superpowers:executing-plans to
> implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for
> tracking.

**Goal:** `create` builds a plugin from a base release tag, commits it and
publishes it as a new GitHub repository, from a skill that lives in this
repository.

**Architecture:** One self-contained Node.js script,
`skills/wp-plugin-base/scripts/create.mjs`, that only shells out (`git`, `gh`,
`npm`, `docker`) and runs the tag's own `init-template.mjs`. Every check runs
before anything is written; the plugin is built in a temporary directory next
to the target and moved there after `init` succeeds. Tests drive the script as a
black box against a local fixture repository with stubbed `gh`, `npm` and
`docker`.

**Tech Stack:** Node.js ≥ 24.22.3 built-ins only (`node:child_process`,
`node:fs`, `node:util` `parseArgs`), `node --test`.

**Spec:** [`template-docs/specs/2026-12-20-skill-create-design.md`](../specs/2026-12-20-skill-create-design.md)

## Global constraints

- `create.mjs` imports nothing outside Node.js built-ins and nothing from
  `scripts/`.
- Base repository URL: `https://github.com/quasipapa/wp-plugin-base.git`;
  releases from `repos/quasipapa/wp-plugin-base/releases`.
- Oldest accepted tag: `v0.2.0`. Only tags matching `^v\d+\.\d+\.\d+$` count.
- Commit message: `Create <name> from wp-plugin-base <tag>`, on branch `main`.
- Nothing reaches GitHub before the final `gh repo create`; private unless
  `--public`.
- English for code, comments, docs; new files go into
  `template-meta/file-classes.json` (here: `skills/` under `baseOnly`).
- Raw-template tests: `node --test template-tests/*.test.mjs`. Full gate only in
  a throwaway clone: `npm ci && npm run init:example && npm run check`.
- Every PR adds to `## Unreleased` in `CHANGELOG.md`.

## Review focus

- `--dir` whose parent does not exist: stop before anything, no temporary
  directory (test in Task 1).
- A failure between clone and move leaves no `.wppb-create-*` directory behind
  (test in Task 2).
- `--repo name` without an owner: owner is the `gh` login (test in Task 1).
- Release list unavailable (`gh` offline) and no `--base`: clear error that
  names `--base` (test in Task 1).
- Names with `"` and `&` reach `init` unchanged (no shell anywhere; test in
  Task 2).

---

### Task 1: Options and checks before anything is written

**Files:**

- Create: `skills/wp-plugin-base/scripts/create.mjs`
- Create: `template-tests/create.test.mjs`
- Modify: `template-meta/file-classes.json` (add `"skills/"` to `baseOnly`)

**Interfaces:**

- Produces (CLI): `node create.mjs --name <n> --slug <s> [--repo [owner/]name]
  [--author <a>] [--base vX.Y.Z] [--dir <path>] [--public] [--dry-run] [--help]
  [--text-domain …] [--namespace …] [--prefix …] [--license …]`. Exit 0 on
  success, 1 on any failure with the reason on stderr. `--help` prints the usage
  (one option per line, `--option` first) and exits 0.
- Produces (test fixture in `create.test.mjs`, used by Tasks 2–3):
  `setup()` builds a local base repository from `copyTemplate()` and tags it
  `v0.1.1`, `v0.5.0` (with `engines.node` `>=99.0.0`), `v0.9.0`, `v0.10.0`
  (each with `template-meta/base.json` version = tag); environment with
  `GIT_*` identity, `GIT_CONFIG_GLOBAL=/dev/null` and
  `url.<fixture>.insteadOf=https://github.com/quasipapa/wp-plugin-base.git`.
  `createRun( t, { offline, existing, failNpm, noDocker } )` returns
  `{ dir, run( ...args ), calls() }`: a fresh parent directory, stubs for
  `gh`, `npm`, `docker` in a `bin/` on `PATH`, and the recorded calls as
  `{ tool, args, cwd }[]`.
- Stub behaviour: `gh api …releases…` prints `v0.9.0\nv0.10.0\nv0.5.0\n` (fails
  when `offline`); `gh api user` prints `octocat`; `gh auth status` fails when
  `offline`; `gh repo view <r>` exits 0 if `<r>` is in `existing`, else 1 with
  `Could not resolve to a Repository`; `gh repo create` records and exits 0.
  `npm --version` prints `11.16.0`; `npm <other>` records, exits 1 if its
  `run` script equals `failNpm`. `docker info` exits 1 when `noDocker`.

- [ ] **Step 1: Write the failing tests** in `describe( 'create stops before writing anything' )`. Each asserts exit code 1, a stderr
  match, that the parent directory contains no entries besides `bin/`, and
  that no `gh repo create` call was recorded:

  | Test | Arguments | stderr matches |
  | --- | --- | --- |
  | unknown option | `--name X --slug x --colour red` | `/--colour/` |
  | missing name or slug | `--slug x` | `/--name/` |
  | Docker not running | `noDocker` | `/Docker/` |
  | tag older than v0.2.0 | `--base v0.1.1` | `/v0\.2\.0/` |
  | unknown tag | `--base v9.9.9` | `/v9\.9\.9/` |
  | no release list | `offline`, `--dry-run`, no `--base` | `/--base/` |
  | repository exists | `existing: ['octocat/my-plugin']` | `/octocat\/my-plugin/` |
  | directory exists | target dir created beforehand | `/exists/` |
  | parent missing | `--dir <parent>/missing/deeper` | `/missing/` |
  | not logged in | `offline`, no `--dry-run`, `--base v0.9.0` | `/gh auth login/` |

  Plus `--help` exits 0 and prints `--dry-run`.

- [ ] **Step 2: Run and see them fail**

  Run: `node --test template-tests/create.test.mjs`
  Expected: FAIL, `create.mjs` does not exist.

- [ ] **Step 3: Implement option parsing and checks** in `create.mjs`:
  `parseArgs` with `strict: true`; resolve the login lazily via
  `gh api user --jq .login` only when `--author` or the repository owner is
  missing; `--repo name` becomes `<login>/name`; `--dir` defaults to
  `./<repository name>` resolved against the working directory. Order of checks:
  tools (`git --version`, `npm --version`, `docker info`), git identity with
  `git var GIT_COMMITTER_IDENT`, `gh auth status` unless `--dry-run`, tag
  (default: newest of the release list by numeric version; given: must match
  the tag pattern, be ≥ v0.2.0 and exist per
  `git ls-remote --exit-code --tags <url> refs/tags/<tag>`), repository absent
  unless `--dry-run` (`gh repo view` exit 1 with `Could not resolve` means
  absent; any other failure stops with "could not check"), target absent and
  its parent present. Every child process via `execFileSync` without a shell.

- [ ] **Step 4: Run the tests until they pass**

  Run: `node --test template-tests/create.test.mjs`
  Expected: PASS. Also `node --test template-tests/*.test.mjs` stays green
  (file classes test now sees `skills/`).

- [ ] **Step 5: Commit** `feat(skill): check every precondition before create writes anything`

### Task 2: Build the plugin locally (`--dry-run`)

**Files:**

- Modify: `skills/wp-plugin-base/scripts/create.mjs`
- Test: `template-tests/create.test.mjs`

**Interfaces:**

- Consumes: fixture and stubs from Task 1.
- Produces: after a successful run the target directory is a git repository on
  `main` with exactly one commit and a clean status; stdout ends with the next
  steps (`cd <dir>`, and for `--dry-run` the `gh repo create` command that
  publishes it).

- [ ] **Step 1: Write the failing tests** in `describe( 'create builds the plugin' )`:
  - `newest release by version order`: `--name "My Plugin" --slug my-plugin --dry-run` → `template-meta/base-lock.json` has `baseVersion` `v0.10.0`.
  - `given tag`: `--base v0.9.0` → `baseVersion` `v0.9.0`.
  - `repository name differs from slug`: `--name 'My "Quoted" & Plugin' --slug my-plugin --repo octocat/other-name --dry-run` → directory `other-name`; `plugin.config.json` has `slug` `my-plugin`, `repo` `octocat/other-name`, `name` with the quotes and `&`; `my-plugin.php` exists.
  - `one commit on main`: `git log --format=%s` is exactly `Create My Plugin from wp-plugin-base v0.10.0`; branch `main`; `git status --porcelain` empty.
  - `npm steps in order`: recorded npm calls are `ci`, `run format`, `run i18n:generate`, each with `cwd` = target (stub records `process.cwd()`).
  - `invalid slug`: `--slug 3d-viewer` → exit 1, stderr matches `/--slug/`, parent contains only `bin/` (no target, no `.wppb-create-*`).
  - `engines not met`: `--base v0.5.0` → exit 1, stderr matches `/>=99\.0\.0/`, parent contains only `bin/`.
  - `failing npm step keeps the directory`: `failNpm: 'format'` → exit 1, stderr names `npm run format` and the directory, target exists, no `gh repo create`.
  - `clean audit`: in the result, `node scripts/base-audit.mjs --json` (gh stub on `PATH`, releases offline is fine) reports every file `unchanged`; `git grep -lE '(^|[^$])\{\{[A-Z_]+\}\}'` lists exactly `docs/using-the-base/build.md` and `scripts/init-template.mjs` (as in `upgrade.test.mjs`).

- [ ] **Step 2: Run and see them fail**

  Run: `node --test template-tests/create.test.mjs`
  Expected: the new tests FAIL; Task 1 tests still PASS.

- [ ] **Step 3: Implement the build** in `create.mjs`: `mkdtempSync( join( parent, '.wppb-create-' ) )`; `git clone --quiet --depth=1 --branch=<tag> --config=advice.detachedHead=false <url> <tmp>/plugin`; remove `.git`; run `node scripts/init-template.mjs` with `--name`, `--slug`, `--author`, `--repo` and the given init options, `cwd` there, stderr shown on failure; compare `process.version` and `npm --version` with `engines` of the tag's `package.json` (only the form `>=X.Y.Z`; other forms are not checked); `renameSync` to the target; remove the temporary directory in a `finally`. Then `npm ci`, `npm run format`, `npm run i18n:generate` with `stdio: 'inherit'`; on failure print the step, the directory and "nothing was created on GitHub". Then `git init --quiet -b main`, `git add -A`, `git commit --quiet -m …`. With `--dry-run` print the next steps and exit 0.

- [ ] **Step 4: Run the tests until they pass**

  Run: `node --test template-tests/create.test.mjs`
  Expected: PASS.

- [ ] **Step 5: Commit** `feat(skill): build, format and commit the plugin from a release tag`

### Task 3: Publish to GitHub

**Files:**

- Modify: `skills/wp-plugin-base/scripts/create.mjs`
- Test: `template-tests/create.test.mjs`

- [ ] **Step 1: Write the failing tests**:
  - `private by default`: without `--dry-run` the last recorded call is `gh repo create octocat/my-plugin --private --source=<target> --remote=origin --push`.
  - `--public`: same with `--public`.
  - `dry run publishes nothing`: no `gh repo create`, no `gh repo view`, no `gh auth status`.

- [ ] **Step 2: Run and see them fail.** Expected: `private by default` and `--public` FAIL.

- [ ] **Step 3: Implement** the final `gh repo create` call and the success message (repository URL, `cd <dir>`, `npm run env:start`, `npm run check`).

- [ ] **Step 4: Run the tests until they pass.** Run: `node --test template-tests/*.test.mjs`. Expected: PASS.

- [ ] **Step 5: Commit** `feat(skill): publish the new plugin as the last step`

### Task 4: Skill text, scenarios and drift check

**Files:**

- Create: `skills/wp-plugin-base/SKILL.md` (from the old repository, rewritten)
- Create: `skills/wp-plugin-base/eval/scenarios/create-then-audit.json`,
  `audit-detects-drift.json`, `upgrade-keeps-conflict.json`
- Modify: `scripts/check-docs.mjs` (add `skills` to the Markdown roots when it
  exists, like `template-docs`; no scope marker expected there)
- Test: `template-tests/create.test.mjs`

- [ ] **Step 1: Write the failing test** `SKILL.md documents exactly the options of create`: the set of `--options` in the usage that `create.mjs --help` prints equals the set of `--options` in the `create` section of `SKILL.md`; `SKILL.md` contains neither `managed-files.txt` nor `--base-version`.
- [ ] **Step 2: Run and see it fail** (no `SKILL.md`).
- [ ] **Step 3: Write `SKILL.md`**: frontmatter `name: wp-plugin-base`, a `description` that covers create, audit and upgrade, `compatibility` (git, gh, node, npm, Docker). Sections: create (command run from this skill's directory, options, what it does, `--dry-run`); audit and upgrade (one paragraph each, commands, link to `https://github.com/quasipapa/wp-plugin-base/blob/main/docs/using-the-base/upgrade.md` and the note that inside a plugin `docs/using-the-base/upgrade.md` describes the plugin's own version and takes precedence); where plugin-specific agent rules go (the plugin's `AGENTS.md`, not this skill); guardrails (managed files only via upgrade, base by tag, WordPress/agent-skills targets 7.0+).
- [ ] **Step 4: Scenarios**: `create-then-audit` uses `--slug eval-plugin --repo octocat/eval-repo --base v0.2.0 --dry-run` and expects every status `unchanged`; `audit-detects-drift` unchanged except the path in `steps`; `upgrade-keeps-conflict` (new; the upgrade has no `--json`) creates `eval-plugin` from `v0.2.0`, appends to `.editorconfig`, commits, runs `node scripts/base-upgrade.mjs --to v0.3.0 --dry-run` and expects the report to list `.editorconfig` under conflicts and the file to keep the local line; it carries `"requires": "v0.3.0"`, because it can only run once WP6 has published that release.
- [ ] **Step 5: Run** `node --test template-tests/*.test.mjs` and `npm run check:docs`. Expected: PASS.
- [ ] **Step 6: Commit** `feat(skill): move the skill text and scenarios into the base`

### Task 5: Guides for creating a plugin

**Files:**

- Modify: `README.md`, `docs/using-the-base/build.md`,
  `docs/using-the-base/skills.md`, `docs/index.md`
- Test: `template-tests/init-template.test.mjs` (`documented steps`)

- [ ] **Step 1: Update the test first**: README heading `Create it by hand`, build guide heading `2. Create it by hand`; skip commands matching `/^(?:gh|cd|git) |:generate$/`; `executed` becomes `[ 'rm -rf .git', 'node scripts/init-template.mjs --name', 'npm run format' ]`; replace `<tag>` with `v0.2.0` like `<you>`.
- [ ] **Step 2: Run and see it fail.** Run: `node --test template-tests/init-template.test.mjs`.
- [ ] **Step 3: Rewrite the guides.** README: `## Create a plugin` (skill command, link to the skills guide), `## Create it by hand` with this block, identical in `build.md` under `## 2. Create it by hand` (`## 1. Create the plugin` describes the skill; later sections renumbered):

  ```bash
  git clone --quiet --depth 1 --branch <tag> https://github.com/quasipapa/wp-plugin-base.git my-plugin
  cd my-plugin
  rm -rf .git
  node scripts/init-template.mjs --name "My Plugin" --slug my-plugin \
    --author <you> --repo <you>/my-plugin
  npm ci
  npm run format         # wraps lines that long names make too long
  npm run i18n:generate  # needs Docker; writes the catalogs for your plugin
  git init --quiet -b main && git add -A
  git commit --quiet -m "Create My Plugin from wp-plugin-base <tag>"
  gh repo create <you>/my-plugin --private --source=. --remote=origin --push
  ```

  `<tag>` is the newest release (link to the releases page). `skills.md`:
  install from `quasipapa/wp-plugin-base` (verified command, see Task 7),
  commands, where plugin rules go. `docs/index.md`: no reference to the old
  repository. Fix links to renamed anchors (`grep -rn 'build.md#'`).
- [ ] **Step 4: Run** `node --test template-tests/*.test.mjs` and `npm run check:docs`. Expected: PASS.
- [ ] **Step 5: Commit** `docs: create plugins with the skill or by hand from a release tag`

### Task 6: Base documentation and decisions

**Files:**

- Create: `template-docs/decisions/0008-skill-in-base.md`
- Modify: `template-docs/decisions/README.md`,
  `template-docs/decisions/0005-create-from-release-tag.md` (status
  implemented; the manual way clones a tag), `template-docs/architecture.md`
  (`skills/`, `create` sequence), `AGENTS.md` (skill location and class, test
  command row), `template-meta/project/AGENTS.md` (plugin-specific agent rules
  belong here; for base topics `docs/using-the-base/` takes precedence),
  `CHANGELOG.md` (`## Unreleased`: Added — skill in the base, `create` from a
  release; Changed — manual creation clones a tag; migration note: existing
  plugins may add the `AGENTS.md` sentence, the old skill repository is gone)

- [ ] **Step 1: Write the documents.**
- [ ] **Step 2: Run** `npm run check:docs` and `npm run format:check`. Expected: PASS.
- [ ] **Step 3: Commit** `docs: record the skill in the base and its create sequence`

### Task 7: Verify, publish the branch, hand over

- [ ] **Step 1: Throwaway clone gate:** `git clone . <scratch>/gate && cd <scratch>/gate && npm ci && node --test template-tests/*.test.mjs && npm run init:example && npm run check`. Expected: all green.
- [ ] **Step 2: Real dry run from v0.2.0** in the scratch directory: `node <repo>/skills/wp-plugin-base/scripts/create.mjs --name "Eval Plugin" --slug eval-plugin --repo quasipapa/eval-repo --base v0.2.0 --dry-run`, then in `eval-repo`: `node scripts/base-audit.mjs` (no drift) and `npm run check` (green). Record the output for the PR.
- [ ] **Step 3: Push the branch**, then verify the install command in a scratch directory: `npx skills add https://github.com/quasipapa/wp-plugin-base/tree/feature/skill-create/skills/wp-plugin-base --list`. If it lists the skill, document the `/tree/<tag>/…` form; otherwise document copying the folder. Amend Task 5's `skills.md` accordingly.
- [ ] **Step 4: Open the PR** with the PR template answered, the dry-run record, and the follow-ups for the maintainer (delete `quasipapa/wp-plugin-base-skill`; skill ships with v0.3.0).
- [ ] **Step 5: After the merge:** tick WP5 in #6 and comment the deviations; remove `~/dev/wp-plugin-base-skill`.

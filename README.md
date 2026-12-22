---
scope: base
---

# wp-plugin-base

A reusable foundation for WordPress plugins: a GitHub **template repository**
with a pinned quality gate (CI with change classes, PHP + JavaScript unit
tests, Playwright browser tests, Plugin Check), reproducible release packaging
(ZIP + SHA-256 + GitHub Release), an i18n pipeline and a documentation policy
with stable IDs, ADRs and traceability.

Generated projects keep only their plugin-specific code (bootstrap, blocks,
classes, content); the shared machinery stays base-owned and is upgraded in a
controlled way.

## Create a plugin

The agent skill in `skills/wp-plugin-base/` creates a plugin from the newest
release, commits it and publishes it as a private GitHub repository:

```bash
node skills/wp-plugin-base/scripts/create.mjs --name "My Plugin" --slug my-plugin --dry-run
```

`--dry-run` stops before the repository is created. The
[skills guide](docs/using-the-base/skills.md) shows how to install the skill
and lists its options.

## Create it by hand

```bash
git clone --quiet --depth 1 --branch <tag> https://github.com/quasipapa/wp-plugin-base.git my-plugin
cd my-plugin
rm -rf .git
node scripts/init-template.mjs --name "My Plugin" --slug my-plugin \
  --author <you> --repo <you>/my-plugin
npm ci
npm run composer:install  # needs Docker; PHP tools for npm run check
npm run format         # wraps lines that long names make too long
npm run i18n:generate  # needs Docker; writes the catalogs for your plugin
git init --quiet -b main && git add -A
git commit --quiet -m "Create My Plugin from wp-plugin-base <tag>"
gh repo create <you>/my-plugin --private --source=. --remote=origin --push
```

`<tag>` is the newest [release](https://github.com/quasipapa/wp-plugin-base/releases),
for example `v0.2.0`. The slug must start with a letter.

Then read [docs/using-the-base/build.md](docs/using-the-base/build.md) to build
your plugin, [docs/using-the-base/upgrade.md](docs/using-the-base/upgrade.md)
to absorb base updates and [docs/using-the-base/skills.md](docs/using-the-base/skills.md)
for the agent skill.

## Adopt it in an existing plugin

A plugin that was not created from the base takes it over through a pull
request from a clone of the release (releases after v0.4.1); its own files stay.
Write its `plugin.config.json` first, then follow
[docs/using-the-base/adopt.md](docs/using-the-base/adopt.md):

```bash
git clone --quiet --depth 1 --branch <tag> https://github.com/quasipapa/wp-plugin-base.git wp-plugin-base-<tag>
cd my-plugin
node ../wp-plugin-base-<tag>/scripts/base-adopt.mjs --dry-run
```

For generic WordPress development knowledge (blocks, plugins, wp-env, Plugin
Directory guidelines), use the upstream
[WordPress/agent-skills](https://github.com/WordPress/agent-skills) — this
template intentionally does not duplicate them.

## Layout

- `template-docs/` — **base-scope documentation** (this template's own
  architecture, ADRs, changelog). Not copied into derived plugins.
- `template-meta/project/` — project-scope skeletons for the root `README.md`,
  `AGENTS.md` and `CHANGELOG.md` of derived plugins.
- `docs/` — **project-scope documentation skeleton** inherited by derived
  plugins (policy first, including the `using-the-base/` guides).
- `template-meta/` — schemas, the base version and its release check, the
  [owner of every file](template-docs/architecture.md#file-classes) and the base
  lock of the generated project.
- `template-tests/` — tests of the raw template, removed by `init`.
- `skills/wp-plugin-base/` — the agent skill (`create`, `audit`, `upgrade`),
  removed by `init`.
- `scripts/` — build, CI, documentation, i18n and delivery checks plus
  `init-template.mjs`, and `base-adopt.mjs`, which `init` removes.
- `.github/workflows/` — CI gate, the plugin release (`release.yml`) and the
  base release (`base-release.yml`, removed by `init`).
- `src/`, `plugin-main.php`, `readme.txt` — a minimal example block that is
  replaced by your own plugin code.

Every Markdown file carries a `scope: base` or `scope: project` frontmatter
marker; `npm run check:docs` enforces it.

## License

GPL-2.0-or-later.

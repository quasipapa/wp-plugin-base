---
scope: project
---

# Agent rules

Rules for coding agents in every plugin built on wp-plugin-base. The base owns
this file, and upgrades replace it. The plugin's values, its own rules and any
exceptions to this document are in [AGENTS.md](../../AGENTS.md). If the two
differ, `AGENTS.md` applies, except for base topics (file classes, audit,
upgrade): there the guides in `docs/using-the-base/` take precedence.

## Before a change

1. Follow the path of the role you perform in the
   [reading guide](../reading-guide.md#start-by-role).
2. Apply the [documentation policy](../documentation-policy.md). It is binding
   for every change, including those made by agents.
3. Identify the requirements, interfaces and decisions that the change affects.

## Working rules

- **Development host:** run Git, Node.js, npm and Docker only on the Linux
  [development host](setup.md#prerequisites) that stores the repository, and
  without `sudo`.
- **Managed files:** the files listed under `managed` in
  `template-meta/file-classes.json` change only through a
  [base upgrade](../using-the-base/upgrade.md). A change that one of them needs
  goes to wp-plugin-base first. Never edit `template-meta/` by hand.
- **Files of the plugin:** all other files belong to the plugin. In
  `package.json`, the entries recorded in `template-meta/base-lock.json` follow
  the base.
- **Generated files:** never edit `node_modules/`, `vendor/`, `build/`, `dist/`
  or the generated translation catalogs. Change the
  [sources](workflow.md#source-changes), or the manifest together with its
  lockfile ([dependency updates](../operations/maintenance.md#dependency-updates)).
- **Tests:** no change of behavior without tests, and existing tests stay green.
  Choose the layer with the [test strategy](../testing/strategy.md).
- **WordPress conventions:** follow the WordPress Coding Standards
  (`phpcs.xml.dist`). Sanitize input, escape output, and check nonces and
  capabilities wherever input is processed.
- **Documentation:** update it in the same change, following the
  [document update rules](../documentation-policy.md#document-update-rules).
- **Single source:** write each fact in its owning document and link to it from
  everywhere else, code comments included
  ([single source](../documentation-policy.md#single-source)).
- **Versions:** change the version in every place listed under
  [versions](../operations/releases.md#versions).
- **Changelog:** add user-visible and developer changes under `## Unreleased` in
  `CHANGELOG.md`, in the [changelog format](../operations/releases.md#changelog).
- **Translations:** use the text domain of `plugin.config.json`, and commit PO
  files together with the [generated catalogs](workflow.md#translations).
- **Security:** put no secrets, tokens or personal data in commits, issues or
  pull requests. Report vulnerabilities only as
  [SECURITY.md](../../SECURITY.md) describes, never as public issues.
- **Git:** work on a feature branch and open a pull request
  ([branches and pull requests](workflow.md#branches-and-pull-requests)). Never
  force-push, and never commit directly on `main`. The maintainer approves a
  release by pushing its [tag](../operations/releases.md#publish).

## Commands

| Task | Command | Details |
| --- | --- | --- |
| Install dependencies | `npm ci` and `npm run composer:install` | [Project dependencies](setup.md#project-dependencies) |
| Start the development site | `npm run env:start` | [WordPress environments](setup.md#wordpress-environments), with address and login |
| Check format and style | `npm run format:check`, `npm run lint:js`, `npm run lint:css`, `npm run lint:php` | [Quality gates](workflow.md#quality-gates) |
| Run unit tests | `npm run test:php`, `npm run test:js`, `npm run test:js:browser` | [Test strategy](../testing/strategy.md) |
| Check the documentation | `npm run check:docs` | [Policy](../documentation-policy.md#verification-and-release-reconciliation) |
| Run the source gate | `npm run check` | [Quality gates](workflow.md#quality-gates) |
| Run the complete local gate | `npm run test:local` | [Quality gates](workflow.md#quality-gates) |
| Run the minimum lane | `npm run test:minimum` | [Quality gates](workflow.md#quality-gates) |
| Run the browser tests | `npm run test:browser` | [Browser for automated testing](setup.md#browser-for-automated-testing) |
| Build production assets | `npm run build` | [Source changes](workflow.md#source-changes) |
| Update the translation catalogs | `npm run i18n:generate`, `npm run i18n:check` | [Translations](workflow.md#translations) |
| Check for base updates | `node scripts/base-audit.mjs` | [Upgrade guide](../using-the-base/upgrade.md#audit) |

## Definition of done

1. `npm run check` is green, and so are the further
   [quality gates](workflow.md#quality-gates) that the kind of change requires.
2. The documentation is updated as the
   [documentation policy](../documentation-policy.md) requires.
3. The pull request answers the documentation questions of the
   [template](../../.github/pull_request_template.md).
4. The commit message explains _why_, not just _what_.
5. The pull request has a green [CI gate](../operations/ci.md#final-gate-and-full-override).

Generic WordPress development knowledge is in
[WordPress/agent-skills](https://github.com/WordPress/agent-skills). It targets
WordPress 7.0 and later; check the [version matrix](versions.md) before applying
version-specific advice.

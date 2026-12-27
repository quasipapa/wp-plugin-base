---
scope: project
---

# Reading guide

Where to start for each role, which source answers which question, and the
documents that wp-plugin-base manages. The base owns this file, and upgrades
replace it. The [documentation index](index.md) belongs to the plugin and lists
the plugin's own documents.

## Start by role

Read the starting documents in the listed order, then select further reading for
your task. A person may follow more than one path. Some roles need documents that
only certain plugins have; the [documentation index](index.md) lists them.

| Role | Start here | Further reading |
| --- | --- | --- |
| WordPress editor | The plugin's documents in `docs/user/` | [Support process](operations/maintenance.md#support-process) |
| WordPress website administrator | [Supported platforms](operations/maintenance.md#supported-platforms), then the plugin's site configuration in `docs/operations/` | Verify the site with [manual acceptance](testing/manual-acceptance.md); report problems through the [support](operations/maintenance.md#support-process) and [security](operations/maintenance.md#security-process) processes |
| WordPress theme and integration developer | The plugin's contracts in `docs/integrations/` | [Architecture](architecture/overview.md), [requirements](requirements/product.md) and [coverage](testing/coverage.md) |
| Plugin developer | [Setup](development/setup.md), [workflow](development/workflow.md), [architecture](architecture/overview.md) | The affected requirements and decisions through [traceability](traceability.md), [test strategy](testing/strategy.md), [version matrix](development/versions.md), [build a plugin on the base](using-the-base/build.md) |
| Plugin tester | [Test strategy](testing/strategy.md), [coverage](testing/coverage.md) | [Automated suites](testing/automated.md), [manual cases](testing/manual-acceptance.md); results are in the [audits](audits/index.md) |
| Plugin maintainer / release owner | [CI](operations/ci.md), [releases](operations/releases.md), [maintenance](operations/maintenance.md) | [Base updates](using-the-base/upgrade.md), [known Dependabot alerts](using-the-base/known-alerts.md), coverage gaps in the [coverage matrix](testing/coverage.md), [roadmap](roadmap.md) |
| Plugin product owner | [Product requirements](requirements/product.md), [quality requirements](requirements/quality.md), [roadmap](roadmap.md) | [Ideas](ideas.md), [traceability](traceability.md) and [audit findings](audits/index.md) when deciding scope or accepting risk |

AI agents start with [AGENTS.md](../AGENTS.md) and the
[agent rules](development/agent-rules.md), then follow the path of the role they
perform.

## Sources of truth

| Question | Authoritative source |
| --- | --- |
| What must the product do? | `docs/requirements/` |
| How do editors use the plugin? | `docs/user/`, if the plugin has it |
| Which public interfaces can developers integrate with? | `docs/integrations/`, if the plugin has it |
| How is the system structured and why? | `docs/architecture/` and its ADRs |
| How is a change built and verified? | `docs/development/` and `docs/testing/` |
| Which platform, tool and test versions are current? | [Version matrix](development/versions.md) |
| How do CI, packaging, release and maintenance work? | `docs/operations/` |
| Where are dated findings and evidence recorded? | `docs/audits/` |
| Which files does wp-plugin-base manage? | `template-meta/file-classes.json` and `template-meta/base-lock.json` |
| What might or will be developed next? | [Ideas](ideas.md) and [roadmap](roadmap.md) |
| What work is currently actionable? | GitHub issues and milestones |
| What changed in each release? | `CHANGELOG.md` |
| What was actually shipped? | Git tags and GitHub releases |
| What code is currently executed? | The source tree and the production build generated from it |

Documentation describes required behavior, stable contracts and architectural
intent. Source code is the authoritative implementation. When the two disagree,
resolve the discrepancy explicitly; neither silently supersedes the other.

## Documents managed by the base

Every plugin on wp-plugin-base has these documents, and upgrades keep them
current.

- [Documentation policy](documentation-policy.md) — document roles, single
  source, identifiers, statuses and update rules; binding for every change.

### Development

- [Setup](development/setup.md) — development host, tools and local WordPress
  environments.
- [Workflow](development/workflow.md) — branches, pull requests, quality gates
  and translations.
- [Versions](development/versions.md) — matrix of supported platforms and tools.
- [Agent rules](development/agent-rules.md) — rules, commands and definition of
  done for coding agents.

### Testing

- [Test strategy](testing/strategy.md) — layers, runners and coverage status.

### Operations

- [CI](operations/ci.md) — change classes, jobs, gate and merging.
- [Releases](operations/releases.md) — versions, changelog, acceptance and
  publication.
- [Maintenance](operations/maintenance.md) — supported platforms, support,
  security, base and dependency updates.

### Using the base

- [Build a plugin on the base](using-the-base/build.md) — project setup,
  replacing the example block, quality gate.
- [Adopt the base](using-the-base/adopt.md) — take an existing plugin onto the
  base.
- [Absorb base updates](using-the-base/upgrade.md) — audit and controlled
  upgrades.
- [Use the agent skill](using-the-base/skills.md) — `create`, `audit` and
  `upgrade` with the skill of the base repository.
- [Known Dependabot alerts](using-the-base/known-alerts.md) — alerts of the base
  toolchain that the base cannot fix, and how to dismiss them.

## Outside this repository

- Documentation about the base itself, such as its architecture, ADRs and
  changelog, is in the
  [wp-plugin-base repository](https://github.com/quasipapa/wp-plugin-base/tree/main/template-docs).
- Generic WordPress development knowledge is in
  [WordPress/agent-skills](https://github.com/WordPress/agent-skills).

---
scope: project
---

# Documentation policy

This policy defines how project knowledge is recorded and kept current. It
applies to product code, documentation, development tooling, tests and
operations.

## Documentation scopes

Projects generated from wp-plugin-base distinguish two scopes:

- **project scope** — this `docs/` tree and the project's root files. It is
  the authoritative documentation of _this_ plugin and carries
  `scope: project` frontmatter.
- **base scope** — documentation of wp-plugin-base itself (architecture,
  ADRs, changelog). It lives in the base repository under `template-docs/` and
  is referenced by link, never copied here; it carries `scope: base`.

`npm run check:docs` enforces the scope markers. `docs/using-the-base/` is the
exception: those guides are project-scope and base-managed, so base upgrades
refresh them automatically.

## Audience and objective

Documentation must enable a human or AI system to:

1. find the authoritative statement for a topic;
2. trace an idea or roadmap outcome through requirements, decisions, work,
   verification and a release;
3. reproduce development, test, build, package and release workflows;
4. design a functionally equivalent implementation that satisfies documented
   functional and non-functional requirements.

Functionally equivalent does not mean byte-for-byte source recovery. The docs
describe stable contracts, constraints, observable behavior and rationale. Code
that merely happens to exist is not automatically a requirement.

## Document roles

- `requirements/` contains accepted, testable obligations.
- `architecture/` describes boundaries, components, flows and decisions.
- `user/` serves editors: visible controls, their location, effects and messages.
  Create it when the plugin has editor-facing controls beyond the block itself.
- `integrations/` owns public contracts for theme and adapter developers:
  attributes, CSS properties, PHP filters and JavaScript events. Create it when
  the plugin offers such a contract.
- Site configuration in `operations/` serves website administrators.
- `development/` contains reproducible setup and contribution procedures.
  `development/agent-rules.md` holds the rules for coding agents that apply to
  every plugin; the root `AGENTS.md` holds the plugin's values, its own rules
  and its exceptions.
- `testing/strategy.md` defines verification layers, their purpose and the
  coverage status values.
- `testing/coverage.md` owns requirement-to-test mapping, coverage status and
  known verification gaps.
- `testing/automated.md` inventories automated suites and technical limits.
- `testing/manual-acceptance.md` defines reusable manual cases, not their
  execution results.
- `audits/` contains dated investigations and evidence, not current policy.
- `operations/` describes CI, releases, support and maintenance.
- `ideas.md` preserves uncommitted possibilities and open questions.
- `roadmap.md` describes desired outcomes and sequencing, not task checklists.
- `traceability.md` is a navigation index; linked source documents remain
  authoritative.
- `reading-guide.md` contains the reading paths by role, the sources of truth
  and links to all documents that the base manages.
- `index.md` lists the plugin's own documents. It links to the reading guide
  instead of repeating it.
- GitHub issues are the actionable backlog, milestones are mutable release
  scope, and GitHub releases are immutable evidence of delivery.

Every other document listed here exists from the start, at least as a short
skeleton.

A plugin's own kinds of documents, such as agent procedures or a project
history, get their role in the section "Plugin-specific documents" of the
[documentation index](index.md), not here: this policy is managed by the base
and replaced by its upgrades.

## Single source

Each rule, procedure, interface, decision and list of facts (versions,
alerts, settings, paths) has exactly one owning document, chosen by the
document roles above. Other documents give at most a sentence of context and
link to the owner. A change is then a one-place edit.

Before you write such content, search the repository for its key terms, such
as a package name, an advisory ID or a setting. If an owner exists, change the
owner and link to it.

When you move content to a new owner, the same change replaces every old copy
with a link. The new owner and the old copy never ship side by side.

A document of the plugin does not describe what managed files do. It links to
the managed document that does, because a base upgrade changes the file and its
managed document together, but never the plugin's description. Managed are the
workflows, scripts, configuration files and documents listed under `managed` in
`template-meta/file-classes.json`. The plugin's documents describe only what the
plugin adds or does differently, such as its own test suites or a deliberate
local change to a managed file.

Executable configuration, such as workflows, scripts and configuration files,
is authoritative for what runs. Its owning document describes the contract.
Code comments link to that document instead of restating the rule.

These are not duplicates:

- Dated records in `audits/` keep the facts and values of their date, even
  after the current rule changes.
- Requirements, ADRs and audits may keep exact version values as defined under
  [required reconstruction detail](#required-reconstruction-detail).
- The pull request template is the executable form of the pull request
  questions under [change workflow and ownership](#change-workflow-and-ownership).

When you find a duplicate, consolidate it into the owning document, replace
the copies with links and leave dated records unchanged.

## Stable identifiers

Use identifiers that are never reassigned:

- `RM-NNN` for roadmap outcomes;
- `IDEA-NNN` for ideas;
- `FR-NNN` for functional requirements;
- `NFR-NNN` for general non-functional requirements;
- `NFR-PRIV-NNN` for privacy requirements;
- `NFR-A11Y-NNN` for accessibility requirements;
- `MAN-NNN` for reusable manual acceptance cases;
- four-digit filenames for ADRs.

Place an explicit HTML anchor immediately before each identified heading, for
example `<a id="fr-nnn"></a>`. Links use the stable anchor and remain valid if
the title changes.

## Scope and status

Ideas, roadmap entries, requirements and decisions state a scope when it is not
obvious: `product`, `documentation`, `development`, `testing` or `operations`.
Cross-scope links are expected.

Idea statuses are `idea`, `evaluating`, `formalized`, `deferred` or `rejected`.
Roadmap statuses are `planned`, `in progress`, `delivered`, `deferred` or
`cancelled`. Requirements are `accepted`, `deprecated` or `retired`. ADRs use
`proposed`, `accepted`, `superseded` or `rejected`; decisions reconstructed from
evidence say `Accepted – documented retrospectively`. When a later ADR replaces
only part of an earlier one, the earlier ADR keeps its status and names the
replaced part, for example `Accepted; the WordPress minimum is superseded by
ADR 0004`. Record one decision per ADR so that partial supersession stays rare.

Do not delete an idea when it is formalized or rejected. Keep a short record and
link its outcome. Large inactive collections may move to an archive while their
IDs and anchors remain resolvable.

## Architecture decision records

Each ADR is one file, `architecture/decisions/NNNN-<short-title>.md`, with this
structure:

```markdown
---
scope: project
---

# ADR NNNN: The decision in one line

- Status: Accepted
- Date of decision: YYYY-MM-DD
- Evidence: issues, commits, measurements or the person who decided
- Affected requirements: [NFR-NNN](../../requirements/quality.md#nfr-nnn)

## Context

The problem, the constraints and the facts known at the date of decision.

## Decision

What applies from now on, precise enough to check a change against it.

## Alternatives considered

- Each alternative and why it was not chosen.

## Consequences

What becomes easier, what becomes harder and which risks remain.
```

- The status values are defined under [scope and status](#scope-and-status).
- An ADR that replaces an earlier one, or a part of it, has the additional line
  `- Supersedes:` after the date, with a link to it.
- `architecture/overview.md` is the index: it links every ADR by its file name.
  `npm run check:docs` fails if a link is missing or a number is used twice.

## Relationship rules

- An idea links its origin, related roadmap outcomes and requirements that
  formalize it.
- A roadmap outcome links related ideas, accepted requirements, issues,
  milestones and releases.
- A requirement links its origin, relevant ADRs, implementation issue and
  verification where these exist.
- The coverage matrix owns the detailed mapping from requirements to automated
  evidence, manual cases, coverage status and known gaps.
- A manual case links the requirements it verifies. Automated suite ownership
  is summarized in `testing/automated.md` and linked from the coverage matrix.
- An ADR links evidence and affected requirements or architecture documents.
- A planned release links a GitHub milestone. After publication, also link the
  actual GitHub release.
- An uncommitted idea has no promised target release.

The same relationship may be shown in both directions for navigation. The
identified source entry owns its meaning. `traceability.md` summarizes lifecycle
and delivery relationships; it links to `testing/coverage.md` rather than
repeating test assignments.

## Required reconstruction detail

Architecture documentation records system and trust boundaries, external
dependencies, component responsibilities, public interfaces, invariants and
important data, state and event flows. Exact values are stated where required,
including minimum versions, event names, persistent keys and packaged files.

Workflow documentation records prerequisites, executable commands, triggers,
permissions, dependencies, inputs, outputs, artifacts, failure behavior and
manual approvals. A reader must not need to reverse engineer workflow YAML to
understand its contract.

Requirements describe observable behavior and constraints. Automated and manual
tests link back to the behavior they verify. Implementation details that can
change without altering a contract belong in code, not duplicated prose.

Current platform, tool and test versions are summarized in the
[project version matrix](development/versions.md). Executable configuration is
authoritative and the documentation check verifies the matrix against it.
Requirements and ADRs may retain exact values that define a contract or recorded
decision. Audit records may retain dated values. Other documents link to the
matrix instead of copying current version numbers.

## Change workflow and ownership

The product owner decides product intent, priority, release commitments, legal
assessment and acceptance of significant trade-offs. An AI agent or another
contributor may inventory changes, draft requirements and ADRs, update links,
maintain traceability, identify drift and prepare verification. Significant
product or architecture decisions remain subject to human review.

Every pull request answers:

- Does observable behavior or a public interface change?
- Is a requirement added, changed, deprecated or retired?
- Is an architectural decision added or superseded?
- Does the change affect an idea, roadmap outcome or target release?
- Do setup, tests, operations or user guidance change?
- Does the change restate a rule or list that another document owns, or leave
  an old copy behind? If so, link to the owner instead
  ([single source](#single-source)).
- If no documentation changes are needed, why not?

Documentation changes ship with the code or workflow change they describe. A
separate docs-only pull request is appropriate for restructuring, corrections
or retrospective records that do not change behavior.

## Document update rules

Review the indicated documents when a change occurs. A review may conclude that
no edit is necessary, but that conclusion should be explicit in the pull
request.

Manual cases use a stable ID, requirement links, test objective, prerequisites,
procedure and observable expected results. State any material limitation of the
case. Coverage status describes the available verification methods, not whether
a particular release passed them.

| Change                                             | Documents to review or update                                                                               |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Observable product or integration behavior         | Requirements, affected editorial guidance or integration contracts, architecture, coverage and traceability |
| Requirement added, changed, deprecated or retired  | Requirement source, coverage and traceability                                                               |
| Architectural boundary or consequential decision   | Architecture overview or runtime, ADRs, affected requirements and traceability                              |
| Automated suite or verification responsibility     | Automated testing inventory, coverage and development workflow when commands change                         |
| Manual acceptance scope or expected result         | Manual acceptance cases and coverage                                                                        |
| Known verification gap opened or closed            | Coverage, related idea or issue, and affected requirement where its claim changes                           |
| Setup, tool, platform or test-environment version  | Executable configuration, version matrix, setup and affected operations documentation                       |
| CI, packaging or release process                   | Development architecture, operations documentation and affected ADRs                                        |
| Release candidate accepted or published            | Release audit, roadmap delivery link, traceability and release notes                                        |
| Dated investigation or risk decision               | Audit record and the current policy or procedure that links to it                                           |
| Idea accepted, rejected or scheduled               | Idea register, roadmap, related requirements and traceability                                               |
| Issue, milestone or delivery relationship changes  | Traceability and the owning idea, roadmap or requirement entry                                              |
| Support or security process changes                | Maintenance, SECURITY.md and affected user or release guidance                                              |
| Document added, moved, renamed or retired          | Documentation index, affected links and document roles (this policy or the index)                           |
| Document audience or entry point changes           | Documentation index; the reading guide changes only in the base                                             |
| Historical fact corrected                          | Dated record or project history with the correction's source; preserve the original scope and date          |
| Documentation ownership or validation rules change | This policy, documentation checks and affected contribution guidance                                        |

Actual test executions, failures, waivers and accepted residual risks belong in
a dated audit record. Reusable testing documents contain procedures and expected
results only.

## Verification and release reconciliation

For documentation changes, check Markdown structure, internal paths, stable
anchors and traceability references with `npm run check:docs`. The documentation
job runs in every CI class, including full product checks. See the
[CI contract](operations/ci.md).

Before a release, reconcile:

```text
milestone → closed issues → requirements and ADRs → tests → roadmap → release notes
```

At least quarterly, and before every release, review stale roadmap targets,
formalized ideas, minimum platform statements, external dependencies, manual
acceptance records and links to source or release artifacts.

## Reuse and OpenSpec

This documentation schema originates from the
[wp-plugin-base](https://github.com/quasipapa/wp-plugin-base) template. Do not
introduce a second requirement source (e.g. OpenSpec) without a dedicated ADR.

## Audience and content placement

The [reading guide](reading-guide.md) provides reading paths for WordPress
editors, WordPress website administrators, WordPress theme and integration
developers, plugin developers, plugin testers, plugin maintainers / release
owners and plugin product owners. Use these qualified names when identifying an
audience. Each path states reading priority and links to the owning documents.
Document purposes remain defined under Document roles; technical content remains
in its owning document.
The [documentation index](index.md) names the plugin's own documents that a role
needs in addition. AI assistance follows the path of the role it performs and the
[agent rules](development/agent-rules.md).

Explain editor tasks using visible interface labels in `user/`. Keep code,
serialized attribute schemas and event payloads in `integrations/`. Architecture
explains implementation mechanisms and decisions, linking to the public contracts.
Administration instructions own site-wide configuration and responsibilities.

Place content according to the [single source](#single-source) rule. Test
instructions belong in `testing/`; execution results belong in `audits/`. When splitting or
moving content, preserve technical details, update inbound links and consolidate
overlapping checks into the existing manual cases. Changes to UI labels require
review of editorial instructions; changes to public interfaces require review
of their integration contracts and architectural references.

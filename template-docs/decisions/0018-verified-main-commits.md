---
scope: base
---

# ADR 0018: Pull requests are up to date and every main commit is verified

- Status: Accepted – documented retrospectively
- Date of decision: 2026-11-21 in youtube-player; in the base since 2026-12-20
- Origin: youtube-player's
  [ADR 0010](https://github.com/quasipapa/youtube-player/blob/main/docs/architecture/decisions/0010-verified-main-commits.md)
- Evidence: in the base [#7](https://github.com/quasipapa/wp-plugin-base/pull/7)
  (Dependabot groups), [#9](https://github.com/quasipapa/wp-plugin-base/pull/9)
  (ruleset) and [#16](https://github.com/quasipapa/wp-plugin-base/pull/16)
  (concurrency)
- Affected requirements: [NFR-005](../../docs/requirements/quality.md#nfr-005)

## Context

Often several pull requests are open at the same time, most of them Dependabot
updates that all change `package-lock.json`. youtube-player observed three
effects:

- After each merge, the remaining pull requests conflicted in the lockfile.
- **CI gate** did not have to run on the current `main`. Two changes could each
  pass and still fail together.
- All runs of a branch shared one concurrency group, also on `main`. A second
  merge cancelled the run of the first, whose commit was never verified.

A merge queue would test waiting pull requests in order, but is not available
for repositories that belong to a user account.

## Decision

- The `Protect main` ruleset requires a branch to be up to date before it is
  merged. A pull request that falls behind is updated and passes **CI gate**
  again.
- CI cancels outdated runs only for pull requests. Every push to `main` and every
  manual dispatch has its own concurrency group per commit.
- Dependabot groups npm minor and patch updates, packages that depend on each
  other, and GitHub Actions. Other npm major updates stay separate.

Concurrency and Dependabot groups are in managed files. A ruleset is a
repository setting, so each plugin
[sets it up itself](../../docs/operations/ci.md#protecting-main).

## Alternatives considered

- **Merge queue:** technically preferred, but not available.
- **Only require up-to-date branches:** merge commits stay unverified when merges
  follow each other quickly.
- **One Dependabot pull request per package:** most lockfile conflicts, each of
  which costs another CI run because of the up-to-date rule.

## Consequences

- Merging is serial: after each merge, the other pull requests are updated and
  wait for CI again. The
  [CI guide](../../docs/operations/ci.md#merging-and-main-verification) describes
  the procedure.
- A failure on `main` belongs to one merge commit.
- If a grouped Dependabot pull request fails, the group has to be split or fixed
  in a further commit.

---
scope: project
---

# Releases

A `v*` tag publishes the plugin as a GitHub release with an installable ZIP and
its SHA-256 checksum.

## Versions

The version appears in five places, which must agree:

- `version` in `package.json` and `src/block.json`;
- `Version:` in the plugin header and the `…_VERSION` constant of the main PHP
  file;
- `Stable tag:` in `readme.txt`.

`npm run check:versions` compares them. With `RELEASE_TAG=vX.Y.Z` set, it also
compares them with the tag.

## Changelog

`CHANGELOG.md` is the only changelog. It ships in the ZIP and holds every
release; `readme.txt` shows only the current one, as the
[readme guide](https://developer.wordpress.org/plugins/wordpress-org/how-your-readme-txt-works/)
recommends for long changelogs.

```markdown
## Unreleased

- Changes since the last release.

## 1.2.0

- A change that users notice. Continuation lines are indented by two
  spaces.

### For developers

- A change that only developers need, such as a tool update.
```

- `## Unreleased` collects the changes until the next release. Release
  sections are headed `## <version>`, newest first.
- A release section holds list items for users and, optionally, the
  subsection `### For developers`. Other subsections and text outside lists
  fail the check.

`npm run changelog:readme` writes the section of the `Stable tag` version into
`== Changelog ==` of `readme.txt`: `= <version> =` and the list items for users
with `*`, without the developer entries. A release with developer entries only
says "No changes for users.". `npm run check:docs` fails when `readme.txt`
differs or `CHANGELOG.md` has no section for the `Stable tag`.

## Build locally

```bash
npm ci
npm run plugin:zip
npm run check:package
```

`plugin:zip` writes `dist/<slug>.zip` and `dist/<slug>.zip.sha256`, with the slug
from `plugin.config.json`. The ZIP contains one directory named after the slug,
with the files of `packageFiles` and the directories of `packageDirs` from
`plugin.config.json`. `check:package` checks the versions, the checksum, the
required entries and that no development files are included.

## Pre-release acceptance

Acceptance applies the existing test procedures to the exact release
candidate; it adds no test suite of its own. Before tagging, the maintainer:

1. checks that CI and the dry run of the release workflow (step 2 of
   [publish](#publish)) passed on the candidate commit; they run the
   [complete gate and the minimum lane](../development/workflow.md#quality-gates);
2. completes the applicable [manual acceptance](../testing/manual-acceptance.md)
   cases;
3. reconciles milestone, issues, requirements, ADRs, tests and roadmap, as the
   [documentation policy](../documentation-policy.md#verification-and-release-reconciliation)
   describes;
4. confirms that the changelog, license and documentation agree with the
   release;
5. completes the [regular review](maintenance.md#regular-review);
6. records the results, open checks and accepted residual risks in the
   [release record](#release-record);
7. approves the version number and the kind of release.

A failed or open check blocks the release, unless its residual risk is recorded
and explicitly accepted. The tag binds the recorded results to the exact
commit. A roadmap outcome links its milestone and, after publication, the
GitHub release.

### Release record

Each release has a dated record in `docs/audits/releases/<version>.md`, for
example `1.2.0.md`, because a release is looked up by its version. It starts
with the date of acceptance and has these sections:

| Section | Content |
| --- | --- |
| Scope | Purpose of the release, its milestone or issues, and who chose the version number |
| Release candidate | The exact commit and its CI run |
| Shipped changes | What differs from the previous release, preferably from comparing the files of both ZIPs |
| Automated evidence | Each check with its environment or run and its result, including the dry run of the release workflow |
| Regular review | The result of each item of the [regular review](maintenance.md#regular-review) |
| Manual acceptance | The [cases](../testing/manual-acceptance.md) that were run, on which platform, by whom and with which result; the applicable cases that were left out, and why |
| Publication | Who approved the release and when, the tag and its commit, the workflow run, the GitHub release and the SHA-256 checksum of the published ZIP |
| Open items and accepted risks | Every failed or open check, with who accepted its residual risk and when |

The record holds results only and links to the procedures. A section without
content says so, instead of being left out.

Commit the record before tagging. The tag may point to the commit that adds it,
if that commit differs from the candidate only in the record and the audit
index. The section on the publication is completed after the release.

## Publish

1. Run `node scripts/base-audit.mjs` and decide whether to absorb a newer base
   release first. Raise the version in all five places, run
   `npm run i18n:generate` (the translation template names the version), move
   the entries of `## Unreleased` in `CHANGELOG.md` into a section for the new
   version (see [changelog](#changelog)) and run `npm run changelog:readme`.
   Merge this through a pull request.
2. Run the release workflow as a dry run on the branch or on `main`. It runs
   every check of the release, but does not publish:

   ```bash
   gh workflow run release.yml --ref main -f release_tag=vX.Y.Z
   ```

3. After the [pre-release acceptance](#pre-release-acceptance), create an
   annotated tag on the accepted commit and push it. The tag is the approval of
   the release. The message follows the [naming](#naming) rules.

   ```bash
   git tag -a vX.Y.Z <commit> -m "Release vX.Y.Z Alpha"
   git push origin vX.Y.Z
   ```

`.github/workflows/release.yml` then runs `npm run test:local` and
`npm run test:minimum`, compares the tag
with the versions, builds and checks the ZIP, and creates the release with
generated notes and both files. Any failed check stops it before publication.
The job needs `contents: write`; the repository settings must allow this for
workflow tokens.

If the run fails because of the runner or the network, run it again with
`gh run rerun <run-id> --failed`. If the code has to change, leave the tag
without a release and publish the next PATCH version. Never move or reuse a
published tag.

## Links to releases

`README.md` links to the list of releases,
`https://github.com/<owner>/<repo>/releases`, never to one release of this
plugin (`releases/tag/v…`, `releases/download/v…`). Such a link goes stale with
the next release, and the pull request that prepares a release cannot link to it
yet. `npm run check:docs` fails otherwise. Dated records in `docs/audits/` and
the roadmap do link to the release they describe.

## Naming

The major version of the tag sets title and type of the release:

| Tag | Tag message | Release title | Release type |
| --- | --- | --- | --- |
| `v0.*` | `Release <tag> Alpha` | `<tag> Alpha` | pre-release; never the "Latest" release |
| any other `v*` | `Release <tag>` | `<tag>` | regular release |

The step **Determine release type** sets both. A dry run shows them in its log.

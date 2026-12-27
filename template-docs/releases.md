---
scope: base
---

# Releases of the base

How wp-plugin-base publishes a version. Plugins publish their own versions with
`release.yml`; see [their release guide](../docs/operations/releases.md).

## Versions

- The base version is in [`template-meta/base.json`](../template-meta/base.json)
  ([ADR 0002](decisions/0002-base-version.md)). Between two releases it names
  the last tag. The version in `package.json` belongs to the example plugin and
  is the initial version of every new plugin.
- Tags have the form `vMAJOR.MINOR.PATCH`.
- `0.x` versions are GitHub pre-releases titled `<tag> Alpha`
  ([ADR 0006](decisions/0006-pre-releases.md)). Audit and `create` find them by
  version order.
- In `0.x`, a breaking change raises MINOR and any other change PATCH. From
  `1.0.0` on, a breaking change raises MAJOR, a new feature MINOR and a fix
  PATCH.

## Breaking changes for plugins

A change is breaking if a plugin has to do more than merge the upgrade pull
request, or if the upgrade script of an older plugin can no longer process the
release. Examples:

- an option of `init-template.mjs` is removed or renamed, or a new one has no
  default value;
- `init` needs installed dependencies;
- a key of `base-lock.json` changes;
- the minimum version of Node.js, npm, PHP or WordPress rises;
- an npm script or a managed file that plugins use from their own files is
  removed or renamed;
- a heading or an anchor in a managed document is removed or renamed, because
  plugins link to it and their `npm run check:docs` fails on a missing anchor. It
  is not breaking if the old anchor stays as an explicit `<a id="…"></a>` before
  the new heading;
- a managed workflow needs a new repository setting or secret.

Changes to managed files that the upgrade applies on its own are not breaking,
and neither are new managed files or dependency updates within the same
minimum versions.

[Architecture](architecture.md#audit-and-upgrade) lists what older plugins rely
on.

## Changelog

- Every pull request adds an entry under `## Unreleased` in `CHANGELOG.md`, in
  `### Added`, `### Changed` or `### Fixed`.
- If plugins have to act, it also adds a step under
  `### Migration for derived plugins`. Write what to do, one action per item.
- Each version has exactly one `## vX.Y.Z` heading, which never changes. The
  upgrade copies these sections into its pull request, and the base release
  takes its notes from the section of its tag.

## Release steps

1. **Release pull request** on a branch `feature/release-vX.Y.Z`:
   - rename `## Unreleased` in `CHANGELOG.md` to `## vX.Y.Z`;
   - set `version` in `template-meta/base.json` to `vX.Y.Z`;
   - list the decisions on the plugins' local changes, as
     [changes from plugins](maintenance.md#changes-from-plugins) describes.
2. **Dry run** on that branch. It runs every check of the release, but does not
   publish:

   ```bash
   gh workflow run base-release.yml --ref feature/release-vX.Y.Z -f release_tag=vX.Y.Z
   gh run list --workflow base-release.yml --branch feature/release-vX.Y.Z
   gh run watch <run-id>
   ```

3. **Merge** when the dry run and the **CI gate** have passed. Wait for the CI run
   on `main`.
4. **Tag**: the maintainer creates an annotated tag on the merge commit and
   pushes it. The tag is the approval of the release.

   ```bash
   git tag -a vX.Y.Z <commit> -m "Release vX.Y.Z Alpha"
   git push origin vX.Y.Z
   ```

5. **Check** that `gh release view vX.Y.Z` shows the release, and that
   `node scripts/base-audit.mjs` in a plugin with an older base, such as the
   [test plugin](README.md#test-plugin) `quasipapa/wppb-acceptance`, reports
   `Upgrade available`.

The next pull request adds a new `## Unreleased` heading.

If the release run fails because of the runner or the network, run it again
with `gh run rerun <run-id> --failed`. If the code has to change, the tag stays
without a release: fix the problem on `main` and release the next PATCH
version. Never move, delete or reuse a tag; plugins may already reference it.

## Workflows

`.github/workflows/base-release.yml` runs on a pushed `v*` tag and on
`workflow_dispatch`. It is base-only, so `init` removes it. It

1. checks with `template-meta/release.mjs` that the tag matches `base.json`, that
   `CHANGELOG.md` has a section for the tag, and that `## Unreleased` has no
   entries;
2. runs the tests of the raw template;
3. initializes the example plugin and runs `npm run test:local`, then the
   minimum lane `npm run test:minimum`, as `release.yml` does for plugins. CI
   on `main` runs the minimum lane too, but only the release run checks the
   tagged commit itself;
4. builds and checks the ZIP of the example plugin;
5. publishes the release with the changelog section as notes, only for a pushed
   tag. Wrapped lines are joined, because GitHub shows every line break in
   release notes, and relative links are turned into links to the files at the
   tag.

The release has no files attached: `create` and the upgrade fetch the tag
itself.

`.github/workflows/release.yml` is the plugins' workflow
([ADR 0007](decisions/0007-separate-release-workflows.md)). In the base, its
first job finds `template-docs/` and skips publishing on a tag push. Dispatched
by hand, it initializes the example plugin and runs the plugin release as a dry
run. Do this after changing `release.yml`, `build-zip.sh` or
`check-delivery.mjs`. The tag is the version of the example plugin in
`package.json`:

```bash
gh workflow run release.yml --ref <branch> -f release_tag=v0.1.0
```

## History

| Tag | GitHub release | Reason |
| --- | --- | --- |
| `v0.1.0` | none | `release.yml` ran the checks on the uninitialized template and stopped with a PHP parse error at `{{SLUG}}`. |
| `v0.1.1` | none | same as `v0.1.0` |

Both tags stay as they are. The audit and `create` only consider published
releases, so they ignore them.

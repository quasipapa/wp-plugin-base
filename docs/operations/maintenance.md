---
scope: project
---

# Maintenance and support

Security reports follow [../../SECURITY.md](../../SECURITY.md) — never public
issues. Base maintenance (upgrades, drift) follows
[../using-the-base/upgrade.md](../using-the-base/upgrade.md).

## Dependency updates

`.github/dependabot.yml` proposes npm and GitHub Actions updates once a week.
New versions wait for a cooldown of seven days; security updates are not
delayed.

| Pull request | Contents |
| --- | --- |
| `wordpress-development` | all `@wordpress/*` packages |
| `markdown-tooling` | `markdownlint`, `markdownlint-cli`, `markdown-it` |
| `development-minor-and-patch` | remaining npm minor and patch updates |
| `github-actions` | all GitHub Actions |
| one per package | remaining npm major updates |

A pull request is merged only with a green **CI gate**. Development
dependencies are not part of the plugin ZIP, so an alert about one of them does
not by itself affect installed plugins. Do not run `npm audit fix --force`.

To update by hand:

| Dependency | Action |
| --- | --- |
| Direct npm dependency | `npm install --save-dev --save-exact <package>@<version>` |
| Transitive npm dependency | Update the direct dependency that brings it in. Otherwise set an exact version under `overrides`, run `npm install --package-lock-only`, and check with `npm ls --all` |
| WP-CLI image | Change `scripts/i18n.sh`, then run `npm run i18n:generate` |
| Composer image | Change `scripts/composer.sh` and the Composer version in `.github/workflows/ci.yml` |

Update the [version matrix](../development/versions.md) when a listed version
changes, then run `npm run test:local`.

wp-plugin-base maintains the toolchain versions, including its own entries in
`package.json` (see [upgrade](../using-the-base/upgrade.md)). A dependency that
you update yourself can therefore show up as a conflict in a base upgrade.
`composer.json` belongs to the plugin; the base does not update it.

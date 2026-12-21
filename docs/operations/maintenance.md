---
scope: project
---

# Maintenance and support

Security reports follow [../../SECURITY.md](../../SECURITY.md) — never public
issues.

## Base updates

```bash
node scripts/base-audit.mjs
```

The audit shows whether wp-plugin-base has a newer release and which managed
files differ from it. "Could not check" does not mean "up to date".
[Absorb wp-plugin-base updates](../using-the-base/upgrade.md) explains the report,
the upgrade pull request and how to resolve conflicts.

When to check:

- Watch the releases of the
  [base repository](https://github.com/quasipapa/wp-plugin-base) on GitHub
  (**Watch** → **Custom** → **Releases**) and run the audit when one appears.
- Run the audit before every plugin release; it is the first step of the
  [release guide](releases.md#publish).

Plan time for an upgrade: its pull request is green only after you resolve the
conflicts and follow the migration notes of the base changelog.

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
[Known alerts](../using-the-base/known-alerts.md) lists the alerts that the base
cannot fix and how to dismiss them.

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
`package.json`. If you update one of these yourself, for example by merging a
Dependabot pull request, your version stays. The next base upgrade that changes
the same entry reports a conflict, unless both versions are equal.
`composer.json` belongs to the plugin; the base does not update it.

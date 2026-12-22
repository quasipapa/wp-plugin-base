---
scope: base
---

# Sync with youtube-player, 2026-12-20

Review of `quasipapa/youtube-player` for WP6 of
[#6](https://github.com/quasipapa/wp-plugin-base/issues/6). The base was copied
on 2026-11-03. Reviewed: every commit from 2026-11-03 up to `523d69d`
(2026-12-20) that changes `scripts/`, `.github/`, `package.json`, the wp-env,
Playwright, Vitest, ESLint, PHPCS or PHPUnit configuration, Composer files or
`.gitignore`. Merge commits are left out; their changes are in the listed
commits.

| Commit | Change | Result |
| --- | --- | --- |
| `634bf30` | Declare `jsdom`, pin the Vitest toolchain | adopted in WP1 (#7) |
| `4f0ab5f`, `6fba24c`, `3590da8`, `cfd275f`, `1d9f7ad`, `c154eee`, `c05e475`, `b50acfe`, `74057ce`, `3f10c8b`, `2010c43`, `4bbb506`, `5d84b83`, `0cb6d9a`, `8f6946b` | Dependency updates | adopted in WP1 (#7) as the resulting versions and lockfile; later updates come from the base's own Dependabot |
| `a30e3bb`, `1217016`, `98f597d`, `f5afc06` | Dependabot groups, overrides, alert remediation | adopted in WP1 (#7) |
| `099e771`, `b8d8302` | Playwright server version | adopted in WP1 (#7); the base reads the version from `package.json` |
| `c3adb84` | Node.js 24.22.3 and npm 11 | adopted in WP1 (#7) |
| `dd350c8` | Pin WP-CLI | adopted in WP1 (#7) |
| `12cb5ff`, `7c8f02f` | `0.x` releases are pre-releases titled `<tag> Alpha` | adopted in WP4 (#12) |
| `c0225e4` | Require WordPress 6.6 | adopted in WP6; [ADR 0009](../decisions/0009-wordpress-6-6-minimum.md) |
| `4144a91`, `b2c767d`, `2e4a2e7` | Minimum lane | adopted in WP6 in the final form of `2e4a2e7`: Plugin Check and `tests/e2e/` only. The base adds a test for the example block, because it had no WordPress E2E test |
| `2aca56a` | Comment in `scripts/minimum-tests.sh` | adopted in WP6 with the script |
| `eeda54b` | One CI run per `main` commit; Dependabot groups | adopted in WP6; the groups came with WP1 |
| `cc24053` | Shared wp-env home, gates stop their environment after success | adopted in WP6. Not applicable: the `scripts/i18n.sh` part, because the base runs WP-CLI in its own pinned container, not through wp-env |
| `23c3c3d` | Test WordPress 7.2, declare it as tested | adopted in WP6 |
| `1dbaf1e` | Single-source rule in the policy and the PR template | adopted in WP6; the `AGENTS.md` and idea parts are product-specific |
| `3579101` | Release naming rules in one place | adopted in WP6 for the comment in `release.yml`; the base's `docs/operations/releases.md` already owns the rules |
| `1a42130` | youtube-player release 0.2.0 | not applicable |
| `dc80fa1`, `b98e858` | Agent-based processing of Dependabot updates (youtube-player ADRs 0011, 0012, later 0013) | deferred: the process is new in youtube-player and not yet proven there. Revisit at the next sync |

Also compared: the current files of both repositories. Differences that remain
are the plugin's own names and paths, which the base takes from
`plugin.config.json`, and the base-only steps (`init:example`, the
`base-release.yml` workflow, the repository check in `release.yml`).

`composer.lock` was adopted unchanged from youtube-player at `523d69d`; only its
`content-hash` differs, because the package name differs.

## Closed, 2026-12-22

This is the last commit-based sync. youtube-player adopted the base with
v0.5.0 in [youtube-player#181](https://github.com/quasipapa/youtube-player/pull/181)
(merge `f9eef2e`, D5 of
[#21](https://github.com/quasipapa/wp-plugin-base/issues/21)). Since then,
changes to managed files flow from the base to youtube-player, and changes that
youtube-player makes first appear in its audit, as
[maintenance](../maintenance.md#changes-from-plugins) describes.

- Commits after `523d69d` up to the adoption: only the six commits of #181. The
  [adoption inventory](youtube-player-adoption-2026-12-22.md) decided every
  difference before; the adoption took the base's version of every managed
  file. After the merge, the audit reports `Up to date` with 135 of 135 files
  and `package.json` entries identical to v0.5.0.
- Deferred `dc80fa1`, `b98e858` (agent-based processing of Dependabot updates):
  stays youtube-player's own content in `docs/operations/agents/`,
  `.claude/agents/` and `docs/operations/dependency-updates.md`. The audit does
  not see these files. If the process proves itself, youtube-player proposes it
  through an issue in the base.

---
scope: project
---

# Development setup

Requires Docker, Node.js and npm per [versions](versions.md). PHP, Composer and
WP-CLI are not needed on the host; they run in pinned containers.

```bash
npm ci
npm run composer:install
npm run env:start    # http://localhost:8888, admin / password
npm run check        # source gate
npm run test:local   # full local gate incl. WordPress integration and browsers
npm run test:minimum # WordPress E2E and Plugin Check on the declared minimum
```

`npm ci` installs exactly what `package-lock.json` records and fails when the
lockfile and `package.json` disagree. Use `npm install` only to change a
dependency on purpose; see
[dependency updates](../operations/maintenance.md#dependency-updates).

## WordPress environments

| Environment | URL | Started by | WordPress and PHP |
| --- | --- | --- | --- |
| Daily development | <http://localhost:8888> | `npm run env:start` | `.wp-env.json` |
| Integration | <http://localhost:8889> | `npm run test:local` or `npm run env:test:start` | `.wp-env.test.json` |
| Minimum | <http://localhost:8890> | `npm run test:minimum` or `npm run env:minimum:start` | `.wp-env.minimum.json` on the plugin's [minimum](versions.md#platform-minimum) |

The login is `admin` / `password` everywhere. All `env:*` scripts and both
gates call wp-env through `scripts/wp-env.sh`, which keeps its state in
`.wp-env-home/` inside the project, so an environment started by a gate can be
inspected and stopped with the `env:*` scripts. Set `WP_ENV_HOME` to use another
directory.

`npm run test:local` and `npm run test:minimum` stop their environment after a
successful run. After a failure it keeps running for inspection; the message
names the command that stops it. Set `WPPB_KEEP_WP_ENV=1` to keep it running
after success as well.

## Skipped install scripts

npm 11 runs the install scripts of dependencies only after they are approved,
and the project approves none. `npm ci` therefore lists packages whose scripts
were skipped. This is expected: `npm run check` and `npm run test:local` do not
depend on them. Do not approve scripts locally to silence the notice; an
approval is a reviewed project change.

## Translation catalogs

After changing a source string, run `npm run i18n:generate`. It needs Docker,
but no running WordPress site. `npm run i18n:check` fails when the committed
catalogs differ from the generated ones.

`scripts/i18n.sh` pins the WP-CLI image because the generated files depend on
the WP-CLI release. When changing that version, regenerate the catalogs in the
same change.

`wp i18n make-pot` also needs WordPress's `block-i18n.json` and
`theme-i18n.json`. The script loads them from the GitHub mirror
[WordPress/wordpress-develop](https://github.com/WordPress/wordpress-develop),
because WP-CLI aborts when its own source, develop.svn.wordpress.org, does not
answer. If the mirror cannot be reached, WP-CLI downloads them itself as before.

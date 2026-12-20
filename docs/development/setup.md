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
```

`npm ci` installs exactly what `package-lock.json` records and fails when the
lockfile and `package.json` disagree. Use `npm install` only to change a
dependency on purpose; see
[dependency updates](../operations/maintenance.md#dependency-updates).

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

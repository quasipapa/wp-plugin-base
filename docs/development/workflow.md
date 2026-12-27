---
scope: project
---

# Development workflow

## Branches and pull requests

- One feature branch per task, `feature/<short-description>`, and a pull
  request against `main`. The required **CI gate** must be green; see
  [CI](../operations/ci.md).
- No direct commits on `main`, no force-push.
- Merge order and stacked pull requests follow
  [merging](../operations/ci.md#merging-and-main-verification).
- Base updates follow [upgrade](../using-the-base/upgrade.md); releases follow
  [releases](../operations/releases.md).

## Source changes

The editable sources are:

- the block in `src/`: JavaScript, SCSS, `block.json` and the PHP render
  template;
- PHP classes in `includes/`;
- the main plugin file, `mainFile` in `plugin.config.json`;
- scripts outside the block build in `assets/js/`, which `npm run lint:js` and
  the Vitest jsdom project cover.

The ZIP contains only the files and directories that `plugin.config.json` lists
in `packageFiles` and `packageDirs`; see
[releases](../operations/releases.md#build-locally).

```bash
npm run build   # production assets in build/
npm start       # development build that rebuilds on every change, until Ctrl+C
```

`build` copies the block metadata and the render template to `build/` and
writes the compiled JavaScript, CSS and asset metadata there. Never edit
`build/`.

## Quality gates

Focused checks after editing or generating code:

| Command | Passes when |
| --- | --- |
| `npm run format:check` | JavaScript, JSON and YAML files match the shared formatter |
| `npm run lint:js` | ESLint finds no error in `src/` or `assets/js/` |
| `npm run lint:css` | Stylelint finds no error in the SCSS sources |
| `npm run lint:php` | PHP syntax, the WordPress Coding Standards and the checks against the PHP minimum pass |
| `npm run test:php` | All PHPUnit tests pass |
| `npm run test:js` | All tests of the Vitest jsdom project pass |
| `npm run test:js:browser` | All tests of the Vitest Browser Mode project pass in real Chromium |
| `npm run check:docs` | The documentation rules pass; see [CI](../operations/ci.md#change-classes-and-jobs) |
| `npm run test:ci` | The Node.js contract tests in `scripts/*.test.mjs` pass, without Docker or WordPress |
| `npm run i18n:check` | The committed translation catalogs equal freshly generated ones |
| `npm run check:versions` | Versions and license metadata agree; see [versions](../operations/releases.md#versions) |
| `npm run check:package` | The built ZIP has the required entries, no development files and a matching checksum |
| `npm run test:plugin-check` | Plugin Check reports no error or warning for the files of the ZIP; needs a running integration site |

The [test strategy](../testing/strategy.md) says which layer covers which risk.

Automatic fixes:

```bash
npm run format       # shared formatter and fixable SCSS rules
npm run format:php   # WordPress PHP formatting rules
```

Review the diff and run the focused checks again; not every problem can be
fixed automatically.

Before review, run the source gate:

```bash
npm run check
```

It runs `check:docs`, `test:ci`, `format:check`, the three linters,
`test:php`, `test:js` and `i18n:check`, and builds the production assets. It
needs Docker, but no running WordPress site.

For code, test, dependency or delivery changes, also run the complete local
gate:

```bash
npm run test:local
```

It installs the locked Composer packages, starts the integration site, runs
`npm run check` and Plugin Check, and runs every Playwright suite and the
Vitest Browser Mode project against that site.

For changes to the editor script, block registration, build tooling,
dependencies or the platform minimum, also run the minimum lane. CI runs it for
every `full` change:

```bash
npm run test:minimum
```

It builds the production assets, starts the minimum site and fails unless that
site runs exactly the declared WordPress and PHP minimums. Then it runs Plugin
Check and the WordPress E2E suite in `tests/e2e/`, which must contain at least
one test. The [test strategy](../testing/strategy.md#wordpress-versions) explains
why the other suites run only in the complete gate.

Both gates run their Playwright browser server in a temporary container and
remove it when they end. After a successful run they stop their WordPress site;
its data stays for the next start. After a failure the site keeps running for
inspection, at <http://localhost:8889> or <http://localhost:8890>, and the
message names the command that stops it (`npm run env:test:stop` or
`npm run env:minimum:stop`). Set `WPPB_KEEP_WP_ENV=1` to keep it running after
success as well. The environments are described in
[setup](setup.md#wordpress-environments).

## Translations

Source strings are English and use the text domain of `plugin.config.json`.
The editable translations are the PO files in `languages/`; the POT, MO and
JSON catalogs are generated.

After changing a source string, update the catalogs. This needs Docker, but no
running WordPress site:

```bash
npm run i18n:generate
```

It writes the POT file from the sources, merges each PO file with it and
regenerates the MO and JSON catalogs. Complete the new or changed `msgstr`
values in the PO files, then generate again and verify:

```bash
npm run i18n:generate
npm run i18n:check
```

`i18n:check` generates all catalogs in a temporary directory and fails if they
differ from `languages/`. Commit the PO files together with the generated
catalogs; never edit generated files by hand. The WP-CLI container behind these
commands is described in [setup](setup.md#containers-for-php-tools).

## Change completion

Keep behavior, requirements, decisions, tests and operational instructions in
the same change, as the [documentation policy](../documentation-policy.md)
requires. Answer the documentation questions of the pull request template, and
update the [traceability](../traceability.md) when relationships change.

Start new behavior with an identified requirement. Record a consequential
technical choice as an ADR. Ideas without commitment belong in
[ideas](../ideas.md), scheduled outcomes in the [roadmap](../roadmap.md).

Generated runtime assets must be reproducible from the sources. A version
change touches every declaration listed under
[versions](../operations/releases.md#versions).

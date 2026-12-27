---
scope: project
---

# Test strategy

Each risk is tested on the cheapest layer that verifies it reliably. A manual
layer remains for external services and human perception.

| Layer | Purpose | Entry point |
| --- | --- | --- |
| Formatting, lint and static analysis | Consistent sources, coding standards and compatibility with the PHP minimum | `npm run check` |
| PHPUnit | PHP logic: parsing, validation, rendering | `npm run test:php` |
| Vitest jsdom project | JavaScript logic and DOM code with test doubles, fake timers and module resets | `npm run test:js` |
| Vitest Browser Mode project | React components rendered in real Chromium | `npm run test:js:browser` |
| Playwright | WordPress E2E in the editor and on the frontend; responsive and accessibility behavior | `npm run test:browser` |
| Plugin Check | The rules of the WordPress plugin directory for the files of the ZIP | `npm run test:plugin-check` |
| Complete local gate | All layers above; Plugin Check and Playwright against the integration WordPress, the `Tested up to` release | `npm run test:local` |
| Minimum lane | WordPress E2E and Plugin Check on the declared WordPress and PHP minimums | `npm run test:minimum` |
| Manual acceptance | External services, assistive technology, themes and visual judgement | [manual acceptance](manual-acceptance.md) |

Which suite lives where is in [automated verification](automated.md); which
requirement each verifies, and the known gaps, are in the
[coverage matrix](coverage.md). The [version matrix](../development/versions.md)
lists the platforms of each environment.

## WordPress versions

Two kinds of checks depend on the WordPress version: Plugin Check and the
WordPress E2E suite in `tests/e2e/`. They run at both ends of the supported
range, in the complete gate on the `Tested up to` release and in the minimum
lane on the declared minimum. WordPress versions in between are not tested.

All other suites run without a WordPress site, so a second WordPress version
could not change their result. These are the source gate, both Vitest projects
and the Playwright suites outside `tests/e2e/`, which render the plugin's markup
themselves. The complete gate runs them once, and the minimum lane does not
repeat them. A browser test that needs WordPress belongs in `tests/e2e/`.

## Coverage status

The [coverage matrix](coverage.md) gives each requirement one status. It
describes the available verification methods, not the result of a run.

| Status | Meaning |
| --- | --- |
| `automated` | Automated checks provide the primary evidence; no manual case is needed |
| `combined` | Automated checks and manual cases cover different material risks |
| `manual required` | Automation alone cannot accept the requirement, because it concerns external behavior or human perception |
| `partial` | A known part of the requirement has no direct evidence, automated or manual; the matrix names that gap |

`partial` takes precedence over the other values until the gap is closed.

## Vitest projects

JavaScript tests run on Vitest through `wp-scripts test-unit-js`, configured in
`vitest.config.mjs`. Tests import `describe`, `it`, `expect` and `vi`
explicitly; files that contain JSX end in `.jsx`. The ESLint rules for tests
come from `@vitest/eslint-plugin` in `eslint.config.cjs`; keep it in step with
`vitest.config.mjs` when the test tooling changes. The configuration defines two
projects:

- **jsdom** (`npm run test:js`): logic and DOM tests that rely on fake timers,
  `localStorage`, module resets (`vi.resetModules` and a dynamic import) or
  mocked WordPress packages. Style imports are replaced by
  `tests/vitest/style-mock.js`; `tests/vitest/setup.js` provides the browser
  globals that WordPress packages expect and fails a test on unexpected console
  output. CI's JavaScript job runs this project.
- **browser** (`npm run test:js:browser`): the `*.browser.test.*` files (see
  [automated verification](automated.md)), run in real Chromium through the
  Playwright provider, with real styles. It connects to the browser server in
  `PW_TEST_CONNECT_WS_ENDPOINT` when set, as in the complete local gate;
  otherwise Vitest starts a local Chromium.

Component rendering tests belong in the browser project; tests that depend on
timers or module state stay in jsdom. Playwright, not Vitest, runs the WordPress,
frontend, responsive and accessibility end-to-end tests.

## Limits

- Test doubles in unit and component tests do not prove that an external
  service, such as an embedded player or an API, is available or behaves as
  assumed. Manual acceptance covers that.
- Automated accessibility checks with axe cover the plugin's own markup, not
  third-party iframes, and are no complete accessibility assessment.
- Static PHP checks verify compatibility with the declared PHP minimum. Only
  the minimum lane runs the plugin on the minimum WordPress, and only with the
  [checks that depend on it](#wordpress-versions).

## Plugin Check

`npm run test:plugin-check` checks the files that go into the ZIP. Every error
and every warning fails the gate. Plugin Check itself exits successfully even
when it reports errors, so `scripts/plugin-check.sh` reads its output: it
passes on the success line or on a result table without rows, which Plugin
Check prints when all findings carry ignored codes. Codes that do not apply to plugins built on
wp-plugin-base are ignored there, each with its reason. Plugin Check's own
notice that translations were loaded too early is no finding and does not
fail the gate.

Plugin Check does not read the configured prefix. It guesses the prefix from
the names the plugin declares and ignores a candidate that occurs only once.
Give constants the PHP prefix in upper case (`namespace` in
`plugin.config.json`), so that functions, variables and constants share one
prefix.

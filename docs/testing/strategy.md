---
scope: project
---

# Test strategy

Cheapest reliable layer per risk:

| Layer | Entry point |
| --- | --- |
| Format/lint/static analysis | `npm run check` |
| PHPUnit | `npm run test:php` |
| Vitest jsdom project | `npm run test:js` |
| Vitest Browser Mode (real Chromium) | `npm run test:js:browser` |
| Playwright (WordPress E2E, responsive, accessibility) | `npm run test:browser` |
| Full local gate (wp-env, Plugin Check, all browser suites) | `npm run test:local` |
| Minimum lane (WordPress E2E and Plugin Check on the declared minimum) | `npm run test:minimum` |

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

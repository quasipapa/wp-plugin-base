---
scope: project
---

# Automated verification

- `tests/unit/`: PHPUnit.
- `src/*.test.{js,jsx}` / `src/*.browser.test.jsx` / `assets/js/*.test.js`:
  Vitest (jsdom / Browser Mode).
- `tests/**/*.pw.js`: Playwright, in the complete gate (`npm run test:local`).
- `tests/e2e/*.pw.js`: WordPress E2E with Playwright. Runs in the complete gate
  and in the minimum lane (`npm run test:minimum`), which tests the declared
  WordPress and PHP minimums. The lane fails without a test here. Put
  browser tests that do not depend on the WordPress version elsewhere under
  `tests/`, so they [run only once](strategy.md#wordpress-versions).
- `scripts/*.test.mjs`: Node test runner contracts (`npm run test:ci`).

Which requirement each suite verifies is in the [coverage matrix](coverage.md).

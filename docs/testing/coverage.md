---
scope: project
---

# Coverage

Maps every requirement to its verification. The status values are defined in the
[test strategy](strategy.md#coverage-status). Results of a run belong in
[audits](../audits/index.md). The suites are described in
[automated verification](automated.md).

`npm run check:docs` fails if an `FR-NNN`, `NFR-NNN` or `MAN-NNN` is missing
here.

| Requirement | Automated evidence | Manual cases | Status | Known gaps |
| --- | --- | --- | --- | --- |
| [FR-001](../requirements/product.md#fr-001) | `src/index.test.js`, `tests/e2e/example-block.pw.js` | none | automated | replace with the plugin's own requirements |
| [NFR-001](../requirements/quality.md#nfr-001) | `tests/e2e/` in the minimum lane (`npm run test:minimum`); `npm run check:docs` compares the declared minimums | none | automated | none |
| [NFR-002](../requirements/quality.md#nfr-002) | `npm run lint:php` and Plugin Check (escaping, sanitizing) | none | partial | no test passes unexpected attribute values; the `phpcs:ignore` comment in `src/render.php` also hides the message on the same line from the escaping check |
| [NFR-003](../requirements/quality.md#nfr-003) | `npm run i18n:check` (catalogs match the sources), `npm run lint:php` (text domain in PHP), `npm run check:versions` (text domain in the plugin header and `block.json`) | [MAN-001](manual-acceptance.md#man-001) | partial | the German catalog contains no translated strings yet, so MAN-001 cannot be run |
| [NFR-004](../requirements/quality.md#nfr-004) | `npm ci` in CI and releases, `scripts/composer-hash.test.mjs` (`composer.lock` matches `composer.json`), `npm run check:package` (only allowed files in the ZIP) | none | automated | none |
| [NFR-005](../requirements/quality.md#nfr-005) | `npm run test:local` and `npm run test:minimum`, which CI and the release workflow also run; `scripts/ci.test.mjs` (selection of the jobs and final gate) | none | partial | the Vitest Browser Mode project has no tests yet and passes without any |
| [NFR-006](../requirements/quality.md#nfr-006) | `npm run check:package` (contents, root directory, checksum) | [MAN-002](manual-acceptance.md#man-002) | partial | no check builds the ZIP twice and compares the results |
| [NFR-007](../requirements/quality.md#nfr-007) | `npm run check:versions` (license in the plugin header, package metadata and `readme.txt`), `npm run check:package` (`LICENSE` and `THIRD_PARTY_NOTICES.md` in the ZIP) | [MAN-002](manual-acceptance.md#man-002) | combined | none |

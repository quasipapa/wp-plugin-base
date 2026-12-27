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

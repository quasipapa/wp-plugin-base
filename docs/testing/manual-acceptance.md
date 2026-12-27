---
scope: project
---

# Manual acceptance

Reusable manual cases with stable IDs `MAN-NNN`, for what automated tests
cannot verify. This page holds procedures and expected results; the results of
a run belong in a dated [audit](../audits/index.md). Every case is listed in the
[coverage matrix](coverage.md).

<a id="man-001"></a>
## MAN-001 – Localization

- Verifies: [NFR-003](../requirements/quality.md#nfr-003)
- Objective: the visible text follows the selected language, beyond what the
  checks of the catalogs show
- Prerequisites: a site with the plugin, with English and a language for which
  `languages/` contains translated strings; a user whose profile language is
  **Site Default**; a published page with the block and text entered by an editor
- Limitation: does not judge the quality of the translation

1. Set the site language to English. Open the page in the editor and on the
   website, and read all text of the plugin, including messages and tooltips.
2. Set the site language to the other language and repeat step 1.

Expected: the plugin's own text follows the site language in the editor and on
the website. The text entered by the editor stays unchanged.

<a id="man-002"></a>
## MAN-002 – Installation of the release ZIP

- Verifies: [NFR-006](../requirements/quality.md#nfr-006),
  [NFR-007](../requirements/quality.md#nfr-007)
- Objective: the release candidate itself works, not only the source tree
- Prerequisites: the ZIP of the release candidate and its checksum file; a clean
  WordPress site without the plugin
- Limitation: covers only the WordPress and PHP version of that site

1. Run `sha256sum --check {{SLUG}}.zip.sha256` in the directory of both files.
2. Upload the ZIP under **Plugins** → **Add New** → **Upload Plugin** and
   activate the plugin.
3. Compare the version and author in the plugin list with the release.
4. Insert the block, save the page and open it on the website. Repeat the
   applicable functional cases.
5. Read `LICENSE` and `THIRD_PARTY_NOTICES.md` in the installed plugin.

Expected: the checksum matches, and installation and activation succeed without
errors. The installed plugin behaves as accepted. `LICENSE` contains the license
that the plugin header names, and `THIRD_PARTY_NOTICES.md` names all third-party
material in the ZIP.

## Further cases

Copy this block for the next case and use the next free number:

```markdown
<a id="man-nnn"></a>
## MAN-NNN – Short title

- Verifies: FR-NNN
- Objective: what the case shows
- Prerequisites: site, user role, content
- Limitation: what the case does not cover

1. Step.
2. Step.

Expected: observable result.
```

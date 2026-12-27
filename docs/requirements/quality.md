---
scope: project
---

# Quality requirements

Non-functional requirements with stable IDs `NFR-NNN`. NFR-001 to NFR-007 come
from the template and belong to this plugin: adapt them to its decisions. Mark a
requirement that does not apply as retired instead of deleting it or reusing its
ID. The [coverage matrix](../testing/coverage.md) lists how each one is verified.

<a id="nfr-001"></a>
## NFR-001 – Minimum platform

The minimum platform is WordPress 6.6 and PHP 8.0.

WordPress 6.6 is the first version that registers the `react-jsx-runtime`
script, on which the editor script built by `@wordpress/scripts` depends. On
older versions the block cannot be edited. The minimum lane (`npm run
test:minimum`) verifies the block on exactly this platform.

<a id="nfr-002"></a>
## NFR-002 – Input and output safety

All external input, including block attributes, is validated or normalized. All
output is escaped for its context. Unexpected values fail safely.

<a id="nfr-003"></a>
## NFR-003 – Internationalization

English is the source language and `{{TEXT_DOMAIN}}` is the text domain. PHP,
JavaScript and block metadata use the internationalization functions of
WordPress. The plugin ships its translations with reproducibly generated POT, MO
and JSON catalogs.

<a id="nfr-004"></a>
## NFR-004 – Locked dependencies

`package-lock.json` and `composer.lock` lock the JavaScript and PHP development
dependencies. Development dependencies are not shipped in the plugin.

<a id="nfr-005"></a>
## NFR-005 – Layered verification

The automated layers of the [test strategy](../testing/strategy.md) have common,
reproducible local entry points: the complete gate and the minimum lane.
Judgments by people and checks against external services stay separate manual
cases.

<a id="nfr-006"></a>
## NFR-006 – Reproducible release ZIP

The release ZIP contains only the files and directories that
`plugin.config.json` lists, in one root directory `{{SLUG}}/`. Building the same
commit again gives an identical ZIP. A SHA-256 checksum accompanies it. See
[releases](../operations/releases.md#build-locally).

<a id="nfr-007"></a>
## NFR-007 – License and provenance

The plugin's own code is licensed under {{LICENSE}}. `LICENSE`, the plugin
header, the package metadata and `readme.txt` agree on it. Third-party material
in the ZIP is recorded in `THIRD_PARTY_NOTICES.md`.

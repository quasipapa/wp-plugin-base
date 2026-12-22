---
scope: project
---

# Known Dependabot alerts of the base toolchain

A new plugin repository starts with open Dependabot alerts in development tools
of the toolchain. wp-plugin-base cannot fix them: the patched versions are new
major versions that the packages bringing them in do not allow, so Dependabot
reports that a security update is not possible. None of these packages is part
of the plugin ZIP, and the vulnerable code is never called.

This file belongs to the base. It matches the toolchain of the base release it
comes from, and a base upgrade replaces it. Do not edit it; record alerts of
your own dependencies elsewhere. General dependency handling is described in
[Maintenance](../operations/maintenance.md#dependency-updates).

## Alerts

| Advisory | Package | Brought in by | Why it does not apply | Revisit when |
| --- | --- | --- | --- | --- |
| GHSA-4x64-245j-54h4 | `css-what` 6.2.2 | `@wordpress/scripts` → `cssnano` → `postcss-svgo` → `svgo` 3, and `@wordpress/scripts` → `@svgr/webpack` → `@svgr/plugin-svgo` → `svgo` 3 | `svgo` and `css-select` call only `parse()` and `isTraversal()` of `css-what`, never `stringify()` | `svgo` brings `css-what` 8.1.0 or later |
| GHSA-42h4-gpjh-8xhf, GHSA-qx47-vpjg-465w, GHSA-pvqx-4ghw-x6gp | `domutils` 3.2.2 | the same two paths to `svgo` 3, then `css-select` 5 | `css-select` uses `domutils` only as its default adapter; `svgo` always passes its own adapter, so no `domutils` function runs | `svgo` brings `domutils` 4.1.0 or later |

GitHub's preset rule for development dependencies dismissed two more
`css-what` advisories automatically in the plugins created so far:
GHSA-2xp8-p559-r942 and GHSA-9j36-46c5-8qff.

An alert for another advisory, another version or another path is not covered
by this table: check it like any other alert.

## Dismiss a known alert

Dismissing an alert is a maintainer decision. Check that the alert's advisory,
version and path match a row of the table (**Security** → **Dependabot** on
GitHub, or `npm ls <package> --all`). Then dismiss it with:

- Reason: **Vulnerable code is not actually used** (`not_used` in the API).
- Comment: the path, why it does not apply, the "revisit when" condition and a
  link to this file in your repository. GitHub allows 280 characters.

For `css-what`:

```text
Via wp-scripts>cssnano>postcss-svgo>svgo 3 and wp-scripts>@svgr/plugin-svgo>svgo 3; only parse()/isTraversal() are used, no stringify(). Revisit when svgo brings css-what >=8.1.0. https://github.com/<owner>/<repo>/blob/main/docs/using-the-base/known-alerts.md
```

For `domutils`:

```text
Via wp-scripts>postcss-svgo and @svgr/plugin-svgo>svgo 3>css-select 5; svgo passes its own adapter, so no domutils function runs. Revisit when svgo brings domutils >=4.1.0. https://github.com/<owner>/<repo>/blob/main/docs/using-the-base/known-alerts.md
```

With the GitHub CLI:

```bash
gh api --method PATCH repos/<owner>/<repo>/dependabot/alerts/<number> \
	-f state=dismissed -f dismissed_reason=not_used \
	-f dismissed_comment='<comment>'
```

When a "revisit when" condition is met, check whether the alert still applies.
A base upgrade that removes a vulnerable version also removes its row.

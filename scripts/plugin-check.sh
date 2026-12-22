#!/bin/sh

set -eu

project_root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$project_root"
eval "$(node scripts/lib/print-config.mjs)"
# The complete gate checks the integration site; the minimum lane passes
# WPPB_WP_ENV_CONFIG=.wp-env.minimum.json to check the declared minimum.
config="${WPPB_WP_ENV_CONFIG:-.wp-env.test.json}"
staging_root="$project_root/.plugin-check"
plugin_dir="$staging_root/$SLUG"

trap 'rm -rf "$staging_root"' EXIT HUP INT TERM

rm -rf "$staging_root"
mkdir -p "$plugin_dir"

for file in $PACKAGE_FILES; do
	cp "$file" "$plugin_dir/"
done
for dir in $PACKAGE_DIRS; do
	[ -d "$dir" ] && cp -R "$dir" "$plugin_dir/" || true
done

# `wp plugin check` exits 0 even when it reports errors, so the gate reads its
# output: it passes on the success line or on a result table without rows, and
# every error or warning fails it. The table stays empty when all findings
# carry ignored codes, because Plugin Check drops them after it decided against
# the success line. Codes that do not apply to plugins built on wp-plugin-base
# are ignored:
# - block_api_version_too_low: the example block declares API version 2;
#   version 3 changes how the editor renders blocks and is each plugin's
#   decision.
# - plugin_updater_detected: the plugin updates from its GitHub releases
#   through `Update URI`.
# - trademarked_term: a plugin may name the service it integrates.
# - load_plugin_textdomainFound: the plugin ships its catalogs in `languages/`
#   and loads them itself.
# - unexpected_markdown_file: the ZIP contains only the files listed in
#   `packageFiles` and the directories in `packageDirs`, and
#   `check:package` rejects every other entry. A Markdown file in
#   `packageFiles`, such as THIRD_PARTY_NOTICES.md or CHANGELOG.md, ships on
#   purpose.
output="$staging_root/plugin-check.log"
status=0
sh "$project_root/scripts/wp-env.sh" run --config="$project_root/$config" cli -- \
	wp plugin check "wp-content/plugins/$SLUG/.plugin-check/$SLUG" \
	--require=wp-content/plugins/plugin-check/cli.php \
	--format=strict-table \
	--ignore-codes=block_api_version_too_low,plugin_updater_detected,trademarked_term,PluginCheck.CodeAnalysis.DiscouragedFunctions.load_plugin_textdomainFound,unexpected_markdown_file \
	>"$output" 2>&1 || status=$?
cat "$output"

if [ "$status" -ne 0 ]; then
	printf '%s\n' "Plugin Check did not run (exit $status)." >&2
	exit 1
fi
tab=$(printf '\t')
if grep -q 'Success: Checks complete. No errors found.' "$output"; then
	exit 0
fi
if ! grep -q "^line${tab}column${tab}type${tab}code${tab}" "$output" ||
	grep -Eq "^[0-9]+${tab}[0-9]+${tab}" "$output"; then
	printf '%s\n' "Plugin Check reported errors or warnings, or no result; both fail the gate. Fix them; a code that does not apply needs the maintainer's decision and a reason in scripts/plugin-check.sh." >&2
	exit 1
fi

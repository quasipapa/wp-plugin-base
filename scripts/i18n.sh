#!/bin/sh

set -eu

project_root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$project_root"
eval "$(node scripts/lib/print-config.mjs)"
# Catalogs must be byte-for-byte reproducible, and the generated files depend on
# the WP-CLI release. Pin it instead of using the floating wp-env CLI image.
WP_CLI_IMAGE='wordpress:cli-2.12.0-php8.3'
plugin_container_path='/app'
catalog_name=$TEXT_DOMAIN
locale='de_DE'
check_dir=''

# make-pot reads block-i18n.json and theme-i18n.json from
# develop.svn.wordpress.org and aborts when that host times out. This WP-CLI
# --require file loads them from the GitHub mirror of wordpress-develop first.
# If that fails, WP-CLI downloads them itself as before.
schema_loader=$(mktemp)
schema_loader_container_path='/tmp/wppb-schema-loader.php'
cleanup() {
	rm -rf "$schema_loader" ${check_dir:+"$check_dir"}
}
trap cleanup EXIT HUP INT TERM
cat >"$schema_loader" <<'PHP'
<?php
WP_CLI::add_hook(
	'before_invoke:i18n make-pot',
	static function () {
		$extractor = 'WP_CLI\I18n\JsonSchemaExtractor';
		$context   = stream_context_create( array( 'http' => array( 'timeout' => 15 ) ) );
		foreach ( array( 'BLOCK_JSON_SOURCE', 'THEME_JSON_SOURCE' ) as $name ) {
			try {
				$source = constant( "$extractor::$name" );
				$mirror = str_replace(
					'https://develop.svn.wordpress.org/trunk/',
					'https://raw.githubusercontent.com/WordPress/wordpress-develop/trunk/',
					$source
				);
				$json   = @file_get_contents( $mirror, false, $context );
				$schema = false === $json ? null : json_decode( trim( $json ), false );
				if ( ! is_object( $schema ) ) {
					WP_CLI::debug( "Could not load $mirror", 'wppb-i18n' );
					continue;
				}
				// The cache that JsonSchemaExtractor::load_schema() reads first.
				Closure::bind(
					static function () use ( $source, $schema ) {
						self::$schema_cache[ $source ] = $schema;
					},
					null,
					$extractor
				)();
				WP_CLI::debug( "Loaded $mirror", 'wppb-i18n' );
			} catch ( Throwable $error ) {
				WP_CLI::debug( $error->getMessage(), 'wppb-i18n' );
			}
		}
	}
);
PHP

run_wp_cli() {
	docker run --rm \
		--user "$(id -u):$(id -g)" \
		--env HOME=/tmp \
		--volume "$project_root:$plugin_container_path" \
		--volume "$schema_loader:$schema_loader_container_path:ro" \
		--workdir "$plugin_container_path" \
		"$WP_CLI_IMAGE" "$@"
}

generate_catalogs() {
	output_dir=$1
	output_relative=${output_dir#"$project_root"/}
	output_container_path="$plugin_container_path/$output_relative"

	mkdir -p "$output_dir"
	find "$output_dir" -maxdepth 1 -type f -name "$catalog_name-$locale-*.json" -delete

	run_wp_cli wp i18n make-pot \
		--require="$schema_loader_container_path" \
		"$plugin_container_path" \
		"$output_container_path/$catalog_name.pot" \
		--domain="$catalog_name" \
		--exclude=build,tests,node_modules,vendor,languages,playwright-report,test-results,.i18n-check \
		--headers="{\"Report-Msgid-Bugs-To\":\"https://github.com/$REPO/issues\",\"POT-Creation-Date\":\"\"}" \
		--package-name="$NAME"

	run_wp_cli wp i18n update-po \
		"$output_container_path/$catalog_name.pot" \
		"$output_container_path/$catalog_name-$locale.po"

	run_wp_cli wp i18n make-mo \
		"$output_container_path/$catalog_name-$locale.po" \
		"$output_container_path/$catalog_name-$locale.mo"

	run_wp_cli wp i18n make-json \
		"$output_container_path/$catalog_name-$locale.po" \
		"$output_container_path" \
		--domain="$catalog_name" \
		--no-purge \
		--pretty-print \
		--use-map="$I18N_USE_MAP"

	"$project_root/node_modules/.bin/wp-scripts" format \
		"$output_dir"/"$catalog_name-$locale-"*.json
}

case "${1:-}" in
	generate)
		generate_catalogs "$project_root/languages"
		;;
	check)
		check_dir=$(mktemp -d "$project_root/.i18n-check.XXXXXX")
		cp "$project_root/languages/$catalog_name-$locale.po" "$check_dir/"
		generate_catalogs "$check_dir"
		diff -ru "$project_root/languages" "$check_dir"
		;;
	*)
		echo "Usage: $0 generate|check" >&2
		exit 2
		;;
esac

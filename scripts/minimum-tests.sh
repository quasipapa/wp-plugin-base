#!/bin/sh

# Minimum-platform integration lane: runs Plugin Check and the WordPress E2E
# suite (tests/e2e) against the plugin's declared WordPress and PHP minimums
# (scripts/lib/platform-minimum.mjs), which scripts/wp-env.sh starts for
# .wp-env.minimum.json. Suites that do not depend on the WordPress version run
# once, in the complete gate (scripts/local-tests.sh). After a successful run
# the environment is stopped; after a failure it is left running for
# inspection. Set WPPB_KEEP_WP_ENV=1 to keep it running after success as well.

set -eu

project_root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
container_name="wppb-playwright-minimum-$$"
config=.wp-env.minimum.json
base_url=http://localhost:8890
environment_started=0
playwright_started=0

cd "$project_root"

. "$project_root/scripts/playwright-server.sh"

if ! find tests/e2e -name '*.pw.js' 2>/dev/null | grep -q .; then
	printf '%s\n' 'The minimum lane needs at least one WordPress E2E test in tests/e2e/ (see docs/testing/automated.md).' >&2
	exit 1
fi

finish() {
	status=$?
	if [ "$playwright_started" = 1 ]; then
		stop_playwright_server "$container_name"
	fi
	if [ "$status" -ne 0 ] && [ "$environment_started" = 1 ]; then
		printf '%s\n' "The minimum WordPress environment at $base_url is left running for inspection. Stop it with: npm run env:minimum:stop" >&2
	fi
	exit "$status"
}

trap finish EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM

stop_environment() {
	if [ "${WPPB_KEEP_WP_ENV:-0}" = 1 ]; then
		printf '%s\n' "WPPB_KEEP_WP_ENV=1: the minimum WordPress environment keeps running at $base_url. Stop it with: npm run env:minimum:stop"
	else
		npm run env:minimum:stop
	fi
}

npm run build
environment_started=1
npm run env:minimum:start

# Fail if the environment does not run the declared minimum versions, so the
# lane cannot silently test a different platform.
minimum=$(node scripts/lib/platform-minimum.mjs)
eval "$minimum"
expected_wp=$MINIMUM_WORDPRESS
expected_php=$MINIMUM_PHP
actual_wp=$(sh "$project_root/scripts/wp-env.sh" run --config="$config" cli \
	wp core version 2>/dev/null | tail -n 1)
actual_php=$(sh "$project_root/scripts/wp-env.sh" run --config="$config" cli \
	php -r 'echo PHP_MAJOR_VERSION . "." . PHP_MINOR_VERSION;' 2>/dev/null | tail -n 1)
printf 'Minimum lane: WordPress %s (expected %s.x), PHP %s (expected %s)\n' \
	"$actual_wp" "$expected_wp" "$actual_php" "$expected_php"
case "$actual_wp" in
	"$expected_wp" | "$expected_wp".*) ;;
	*)
		printf '%s\n' "WordPress $actual_wp does not match minimum $expected_wp." >&2
		exit 1
		;;
esac
if [ "$actual_php" != "$expected_php" ]; then
	printf '%s\n' "PHP $actual_php does not match minimum $expected_php." >&2
	exit 1
fi

WPPB_WP_ENV_CONFIG="$config" npm run test:plugin-check

if [ -n "${PW_TEST_CONNECT_WS_ENDPOINT:-}" ]; then
	WP_E2E_BASE_URL="$base_url" npx playwright test tests/e2e
	stop_environment
	exit 0
fi

playwright_started=1
start_playwright_server "$container_name" 9324

WP_E2E_BASE_URL="$base_url" \
	PW_TEST_CONNECT_WS_ENDPOINT=ws://127.0.0.1:9324/ \
	npx playwright test tests/e2e

stop_environment

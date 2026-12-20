#!/bin/sh

# Complete local quality gate: isolated WordPress environment, source gate,
# Plugin Check and all Playwright suites. After a successful run the WordPress
# test environment is stopped; after a failure it is left running for
# inspection. Set WPPB_KEEP_WP_ENV=1 to keep it running after success as well.

set -eu

project_root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
container_name="wppb-playwright-local-$$"
base_url=http://localhost:8889
environment_started=0
playwright_started=0

cd "$project_root"

. "$project_root/scripts/playwright-server.sh"

finish() {
	status=$?
	if [ "$playwright_started" = 1 ]; then
		stop_playwright_server "$container_name"
	fi
	if [ "$status" -ne 0 ] && [ "$environment_started" = 1 ]; then
		printf '%s\n' "The WordPress test environment at $base_url is left running for inspection. Stop it with: npm run env:test:stop" >&2
	fi
	exit "$status"
}

trap finish EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM

stop_environment() {
	if [ "${WPPB_KEEP_WP_ENV:-0}" = 1 ]; then
		printf '%s\n' "WPPB_KEEP_WP_ENV=1: the WordPress test environment keeps running at $base_url. Stop it with: npm run env:test:stop"
	else
		npm run env:test:stop
	fi
}

npm run composer:install
environment_started=1
npm run env:test:start
npm run check
npm run test:plugin-check

if [ -n "${PW_TEST_CONNECT_WS_ENDPOINT:-}" ]; then
	WP_E2E_BASE_URL="${WP_E2E_BASE_URL:-$base_url}" npm run test:browser
	PW_TEST_CONNECT_WS_ENDPOINT="$PW_TEST_CONNECT_WS_ENDPOINT" npm run test:js:browser
	stop_environment
	exit 0
fi

playwright_started=1
start_playwright_server "$container_name" 9323

WP_E2E_BASE_URL="$base_url" \
	PW_TEST_CONNECT_WS_ENDPOINT=ws://127.0.0.1:9323/ \
	npm run test:browser

PW_TEST_CONNECT_WS_ENDPOINT=ws://127.0.0.1:9323/ npm run test:js:browser

stop_environment

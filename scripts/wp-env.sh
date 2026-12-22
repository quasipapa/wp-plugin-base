#!/bin/sh

# Runs the project's wp-env with one shared state directory. Every wp-env call
# in this project goes through this wrapper, so environments started by the
# quality gates can be stopped, inspected and reused with the npm env:* scripts.
# The default keeps the state inside the project, which also works on restricted
# or disposable development hosts; set WP_ENV_HOME to use another directory.

set -eu

project_root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)

export WP_ENV_HOME="${WP_ENV_HOME:-$project_root/.wp-env-home}"

# The minimum environment runs the plugin's minimum, which may be above the
# base's in .wp-env.minimum.json. wp-env reads both values from the
# environment, also in the lifecycle scripts it starts.
for argument in "$@"; do
	case "$argument" in
		--config=*.wp-env.minimum.json)
			minimum=$(node "$project_root/scripts/lib/platform-minimum.mjs")
			eval "$minimum"
			export WP_ENV_CORE="WordPress/WordPress#$MINIMUM_WORDPRESS-branch"
			export WP_ENV_PHP_VERSION="$MINIMUM_PHP"
			;;
	esac
done

exec "$project_root/node_modules/.bin/wp-env" "$@"

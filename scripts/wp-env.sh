#!/bin/sh

# Runs the project's wp-env with one shared state directory. Every wp-env call
# in this project goes through this wrapper, so environments started by the
# quality gates can be stopped, inspected and reused with the npm env:* scripts.
# The default keeps the state inside the project, which also works on restricted
# or disposable development hosts; set WP_ENV_HOME to use another directory.

set -eu

project_root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)

export WP_ENV_HOME="${WP_ENV_HOME:-$project_root/.wp-env-home}"

exec "$project_root/node_modules/.bin/wp-env" "$@"

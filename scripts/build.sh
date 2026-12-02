#!/usr/bin/env bash
# Kept for compatibility: see scripts/build.mjs.
set -euo pipefail
exec node "$(dirname "$0")/build.mjs" "$@"

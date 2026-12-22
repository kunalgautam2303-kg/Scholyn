#!/usr/bin/env bash
# Compatibility entry point; edit the canonical implementation instead.
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
exec bash "$SCRIPT_DIR/../../scripts/stage-generated-output.sh" "$@"

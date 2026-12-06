#!/usr/bin/env bash
set -euo pipefail

first_manifest="$(mktemp)"
second_manifest="$(mktemp)"
trap 'rm -f "$first_manifest" "$second_manifest"' EXIT

capture_manifest() {
  local output="$1"
  bash scripts/stage-generated-output.sh
  {
    git diff --cached --summary
    while IFS= read -r -d '' path; do
      printf '%s\t' "$path"
      if [[ -f "$path" ]]; then
        sha256sum "$path" | awk '{print $1}'
      else
        printf '%s\n' '<deleted>'
      fi
    done < <(git diff --cached --name-only -z | sort -z)
  } > "$output"
  git reset -q
}

npm run generate
capture_manifest "$first_manifest"

npm run generate
capture_manifest "$second_manifest"

if ! cmp -s "$first_manifest" "$second_manifest"; then
  echo "Generated output is not deterministic across consecutive canonical generation runs."
  diff -u "$first_manifest" "$second_manifest" || true
  exit 1
fi

echo "Generated output is deterministic across consecutive canonical generation runs."

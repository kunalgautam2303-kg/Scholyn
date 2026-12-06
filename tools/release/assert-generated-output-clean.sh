#!/usr/bin/env bash
set -euo pipefail

npm run generate
bash scripts/stage-generated-output.sh

if git diff --cached --quiet; then
  git reset -q
  echo "Committed generated output matches the canonical generator."
  exit 0
fi

echo "Committed generated output is stale or was produced by a different generation path."
echo "Regenerate on a pull-request branch and commit the synchronized output before merge."
git diff --cached --stat

git reset -q
exit 1

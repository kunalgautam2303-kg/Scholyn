#!/usr/bin/env bash
set -euo pipefail

required_files=(
  "data/generated/institutions/universities.json"
  "data/generated/institutions/search-index.json"
  "data/generated/institutions/coverage-report.json"
  "data/staging/institutions/aishe-enrichment-queue.json"
  "data/staging/institutions/aishe-enrichment-queue-summary.json"
  "data/staging/institutions/official-website-status-index.json"
  "data/staging/institutions/official-website-verification-summary.json"
  "data/generated/institutions/national-enrichment-index.json"
  "data/generated/institutions/national-enrichment-summary.json"
  "data/course-candidates.json"
  "data/course-candidate-summary.json"
  ".seo/seo-manifest.json"
)

optional_directories=(
  "careers"
  "exams"
  "colleges"
  "universities"
  "courses"
  "questions"
  "compare"
  "guides"
)

for path in "${required_files[@]}"; do
  if [[ -e "$path" ]] || git ls-files --error-unmatch -- "$path" >/dev/null 2>&1; then
    git add -A -- "$path"
  fi
done

for path in "${optional_directories[@]}"; do
  if [[ -e "$path" ]] || [[ -n "$(git ls-files -- "$path")" ]]; then
    git add -A -- "$path"
  fi
done

while IFS= read -r tracked_sitemap; do
  [[ -n "$tracked_sitemap" ]] && git add -A -- "$tracked_sitemap"
done < <(git ls-files 'sitemap*.xml')

while IFS= read -r -d '' sitemap; do
  git add -A -- "$sitemap"
done < <(find . -maxdepth 1 -type f -name 'sitemap*.xml' -print0)

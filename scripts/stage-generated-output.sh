#!/usr/bin/env bash
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

required_files=(
  "sitemap.xml"
  "data/generated/institutions/coverage-report.json"
  "data/generated/institutions/search-index.json"
  "data/generated/institutions/national-enrichment-index.json"
  "data/generated/institutions/national-enrichment-summary.json"
)

missing_required=()
for required_path in "${required_files[@]}"; do
  if [ ! -e "$required_path" ]; then
    missing_required+=("$required_path")
  fi
done

if [ "${#missing_required[@]}" -ne 0 ]; then
  printf 'Missing required generated output:\n' >&2
  printf '  %s\n' "${missing_required[@]}" >&2
  exit 1
fi

stage_paths=("${required_files[@]}")

for optional_path in \
  "data/comparisons.json" \
  "data/course-candidates.json" \
  "data/course-candidates" \
  "data/course-candidate-summary.json" \
  "data/generated/courses/discovery-index.json" \
  "data/generated/courses/evidence-audit.json" \
  "data/generated/courses/government-institution-index.json" \
  "data/generated/library-integrity.json" \
  "data/generated/institutions/publication-index.json" \
  "data/generated/study-areas" \
  "data/staging/institutions/aishe-enrichment-queue.json" \
  "data/staging/institutions/aishe-enrichment-queue-summary.json" \
  "data/staging/institutions/official-website-status-index.json" \
  "data/staging/institutions/official-website-verification-summary.json" \
  "content/exams/generated"; do
  if [ -e "$optional_path" ]; then
    stage_paths+=("$optional_path")
  fi
done

for route_dir in careers colleges compare courses exams guides questions universities; do
  if [ -e "$route_dir" ]; then
    stage_paths+=("$route_dir")
  fi
done

while IFS= read -r sitemap_path; do
  stage_paths+=("$sitemap_path")
done < <(find . -maxdepth 1 -type f -name 'sitemap*.xml' -printf '%P\n' | sort)

git add -- "${stage_paths[@]}"
git add -u -- .

#!/usr/bin/env bash
set -euo pipefail

required_files=(
  "data/universities.json"
  "data/institution-coverage-report.json"
  "data/aishe/enrichment-queue.json"
  "data/aishe/enrichment-queue-summary.json"
  "data/aishe/official-website-status-index.json"
  "data/aishe/official-website-verification-summary.json"
  "data/aishe/national-institution-enrichment-index.json"
  "data/aishe/national-institution-enrichment-summary.json"
  "data/course-candidates.json"
  "data/course-candidate-summary.json"
  ".seo/seo-manifest.json"
)

materialized_files=(
  "data/institution-overrides-architecture-institutions-batch-2.json"
  "data/institution-overrides-architecture-institutions-batch-3.json"
  "data/institution-overrides-architecture-institutions-batch-4.json"
  "data/institution-overrides-architecture-institutions-batch-5.json"
  "data/institution-overrides-architecture-institutions-batch-6.json"
  "data/institution-overrides-architecture-institutions-batch-7.json"
  "data/institution-overrides-architecture-institutions-batch-8.json"
  "data/institution-overrides-architecture-institutions-batch-9.json"
  "data/coa-architecture-institution-starter-pack-2-audit.json"
  "data/coa-architecture-institution-starter-pack-3-audit.json"
  "data/coa-architecture-institution-starter-pack-4-audit.json"
  "data/coa-architecture-institution-starter-pack-5-audit.json"
  "data/coa-architecture-institution-starter-pack-6-audit.json"
  "data/coa-architecture-institution-starter-pack-7-audit.json"
  "data/coa-architecture-institution-starter-pack-8-audit.json"
  "data/coa-architecture-institution-starter-pack-9-audit.json"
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

for path in "${materialized_files[@]}"; do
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

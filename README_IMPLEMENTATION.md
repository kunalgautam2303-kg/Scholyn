# Scholyn SEO Phase 1 Implementation

This repository now includes the Phase 1 SEO code patch for Scholyn/CareerGuide.

## What was added

- Crawlable URL generator for public entity pages.
- Sitemap generator by content type plus `sitemap_index.xml` and `sitemap.xml`.
- SEO validation script for canonical URLs, static files, BreadcrumbList, crawlable links and metadata.
- Content completeness standard in `data/seo-content-standard.json`.
- Robots rules for public discovery while blocking auth, dashboard, assessment and private workflow paths.
- GitHub Actions workflow to run the SEO build check on push and pull request.

## Main commands

```bash
npm run seo:build
npm run seo:validate
```

## Output paths

The scripts are configured for the current static Scholyn deployment and write generated files directly into the repository root by default. Example output:

```text
careers/software-engineer/index.html
exams/cuet-ug/index.html
questions/can-pcb-student-do-btech/index.html
sitemap-careers.xml
sitemap-exams.xml
sitemap-questions.xml
sitemap_index.xml
sitemap.xml
```

## Environment variables

```bash
SCHOLYN_SITE_URL=https://scholyn.in
SCHOLYN_DATA_DIR=data
SCHOLYN_OUTPUT_DIR=.
```

## Quality controls

Pages marked `reviewStatus: "draft"`, `reviewStatus: "needs-review"`, `indexable: false`, or `noindex: true` are excluded. The current build is practical for the existing Scholyn JSON files. For stricter publication control later, run with:

```bash
SCHOLYN_STRICT_SOURCES=1 SCHOLYN_STRICT_SECTIONS=1 npm run seo:build
```

That stricter mode should be used once every major career, exam, college, course and question record has verified sources and all required content sections.

## Next phase

After this is stable, improve the public content in this order:

1. Add stronger hub pages for `/careers/`, `/exams/`, `/courses/`, `/questions/`, `/colleges/` and `/universities/`.
2. Add source URLs, `lastVerifiedAt`, `nextReviewAt` and `reviewStatus` to every factual record.
3. Build the student-question graph using original counsellor and student questions.
4. Improve internal linking using explicit relation IDs.
5. Review Search Console weekly and refresh weak pages.

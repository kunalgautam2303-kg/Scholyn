# Scholyn SEO Phase 1 and Step 2 Implementation

This repository now includes the Phase 1 crawlable URL factory and the Step 2 content completeness gate for Scholyn/CareerGuide.

## What was added

- Crawlable URL generator for public entity pages.
- Sitemap generator by content type plus `sitemap_index.xml` and `sitemap.xml`.
- SEO validation script for canonical URLs, static files, BreadcrumbList, crawlable links and metadata.
- Enforced content completeness standard in `data/seo-content-standard.json`.
- Official-source gate in `scripts/scholyn-seo/content-quality.mjs`.
- Course and fee rendering for official college/university pages.
- College/university data template in `data/templates/college-university-official-source-template.json`.
- Robots rules for public discovery while blocking auth, dashboard, assessment and private workflow paths.
- GitHub Actions workflow to run the SEO build check on push and pull request.

## Main commands

```bash
npm run seo:build
npm run seo:validate
```

## Step 2 publication rule

No thin or unofficial public entity page should be published. A record is blocked from generated SEO output and sitemap inclusion unless it passes the content completeness gate.

The default gate now requires:

- Complete required sections for the page type.
- Official source URL.
- `lastVerifiedAt`.
- `reviewStatus` as `approved`, `verified`, `published`, or `final`.
- Minimum page-level word count.
- Clean canonical URL without query parameters.

For colleges and universities, the gate also requires course-wise official data:

```json
{
  "coursesOffered": [
    {
      "courseName": "B.Des Fashion Design",
      "level": "UG",
      "duration": "4 years",
      "eligibility": "Class 12 from a recognized board",
      "annualFee": "Official annual fee only",
      "totalFee": "Official total fee only if available",
      "courseSourceUrl": "https://official-course-page-url",
      "feeSourceUrl": "https://official-fee-page-url",
      "lastVerifiedAt": "YYYY-MM-DD",
      "reviewStatus": "approved"
    }
  ]
}
```

If a fee is not verified from an official source, do not publish the fee on an indexable page. Use `Fee not verified from official source yet` only in draft/non-indexed records.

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

Because Step 2 now blocks incomplete records, it is normal for the generator to reject many existing JSON records until official source URLs, course-wise fees, last verification dates and approved review statuses are added.

## Environment variables

```bash
SCHOLYN_SITE_URL=https://scholyn.in
SCHOLYN_DATA_DIR=data
SCHOLYN_OUTPUT_DIR=.
```

Optional override switches are available for development only:

```bash
SCHOLYN_ENFORCE_SECTIONS=false
SCHOLYN_ENFORCE_SOURCES=false
SCHOLYN_REQUIRE_APPROVED_STATUS=false
SCHOLYN_REQUIRE_LAST_VERIFIED_AT=false
SCHOLYN_REQUIRE_OFFICIAL_COURSE_SOURCE=false
SCHOLYN_REQUIRE_OFFICIAL_FEE_SOURCE=false
```

Do not use these overrides for production SEO builds.

## Next phase

After this is stable, improve the public content in this order:

1. Add official source URLs, `lastVerifiedAt`, `nextReviewAt` and `reviewStatus` to every factual record.
2. Build college and university records with official course lists and fee pages.
3. Add stronger hub pages for `/careers/`, `/exams/`, `/courses/`, `/questions/`, `/colleges/` and `/universities/`.
4. Build the student-question graph using original counsellor and student questions.
5. Improve internal linking using explicit relation IDs.
6. Review Search Console weekly and refresh weak pages.

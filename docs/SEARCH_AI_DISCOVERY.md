# Scholyn Search + AI Discovery Operating System

Domain age and historical authority are context, not an actionable workstream. Scholyn improves the variables it can control: useful original information, primary-source verification, clean URLs, crawlable links, accurate metadata, freshness, technical reliability and legitimate authority.

## One operating pipeline

Research demand → choose an entity or question → verify primary sources → write an original answer → quality review → generate a permanent URL → add metadata → add qualifying structured data → build internal links → add the approved URL to its typed sitemap → deploy → test HTTP 200, canonical and mobile presentation → prioritize indexing → monitor impressions and account creation → refresh from real queries.

`npm run build` enforces this pipeline. It validates and rebuilds institution data, rejects thin or weakly sourced records, generates clean URLs, marks legacy and private pages `noindex,follow`, creates typed sitemaps and operating reports, validates crawler controls, checks local links/JSON/metadata and runs tests.

Generated operating reports live in `.seo/` and are intentionally ignored by Git. CI uploads them as artifacts.

## Publication contract

Every indexable factual record must have a stable slug, all required sections, configured minimum content depth, original visible content, at least one official primary source with an allowed `sourceType`, `lastVerifiedAt`, `nextReviewAt`, approved review status, and no `noindex` marker.

Question pages additionally require a 40–80 word direct answer and 3–6 related questions. Institution course and fee claims require course-level official URLs. Missing or unverified facts remain drafts; the build does not invent substitutes.

## URL and sitemap architecture

Indexable entities use permanent directory URLs:

- `/careers/{slug}/`
- `/exams/{slug}/`
- `/colleges/{slug}/`
- `/universities/{slug}/`
- `/courses/{slug}/`
- `/questions/{slug}/`
- `/compare/{slug}/`
- `/guides/{slug}/`

The build generates `sitemap-static.xml`, `sitemap-careers.xml`, `sitemap-exams.xml`, `sitemap-colleges.xml`, `sitemap-universities.xml`, `sitemap-courses.xml`, `sitemap-questions.xml`, `sitemap-compare.xml`, `sitemap-guides.xml`, `sitemap.xml` and `sitemap_index.xml`.

After deployment, submit `https://scholyn.in/sitemap.xml` in Google Search Console. Use manual URL inspection only for the small top tier in `.seo/indexing-priority.json`.

## Weekly measurement

Export weekly Search Console and conversion rows into `ops/search-console-weekly.csv` using this header:

```text
weekStart,url,query,impressions,clicks,ctr,averagePosition,indexStatus,conversions
```

Run `npm run build`, then review `.seo/weekly-search-report.md`.

## Account-dependent launch checklist

These steps cannot be performed by repository code alone:

1. Deploy the generated files to `scholyn.in`.
2. Publish the updated Firestore rules and provision admins with a Firebase custom claim.
3. Verify the domain property in Google Search Console.
4. Submit `https://scholyn.in/sitemap.xml`.
5. Inspect homepage, hubs and top-priority pages after deployment.
6. Confirm production URLs return HTTP 200 and the declared canonical.
7. Test representative pages on mobile.
8. Export Search Console data weekly into the private `ops/` CSV.
9. Obtain consent before publishing school names, workshop evidence or student research.

## Acceptance command

```bash
npm run build
```

The command must finish with institution validation passing, at least one approved entity page, zero orphan approved pages, zero overdue approved pages, no query-string sitemap URLs, no indexable unapproved legacy pages, crawler policy validation passing, zero missing local files/invalid JSON and all tests passing.

# Scholyn Project Context

Scholyn is a career guidance and education discovery ecosystem for students, schools, school counsellors, and administrators. It is not a university website and it is not an LMS. It is a career, exam, course, college, university, institute, and counselling guidance platform.

## Vision

Students should not have to download long PDFs or search across scattered portals to understand careers, exams, courses, colleges, and universities. Scholyn should convert verified education information into searchable, interactive, mobile-first experiences.

The platform may use CBSE career guidance resources as content inspiration and factual reference context, but the product interface, navigation, and content structure must remain original.

## Core Modules

- Homepage
- Career Library
- Career Details
- Career Planning Guides
- Exam Library
- Course Library
- College, University, and Institute Directory
- Institution Detail Pages
- Student Workspace
- School Dashboard
- School Counsellor Workspace
- Authentication
- Firebase data capture
- SEO entity pages
- Sitemap generation

## Access Model

Public without login:

- Career Library
- Career detail pages
- Exam Library
- Approved Course Library pages
- College, university, and institute directory
- Approved public SEO pages

Login required:

- Career planning tools
- Counsellor guidance
- Saved plans
- Student workspace
- School dashboard
- School counsellor workspace
- Personalised recommendations

## Roles

Final active roles:

- Admin
- School
- School Counsellor
- Student

University login is not part of the current product scope.

## Data Architecture Rules

Never hardcode large education content inside HTML. Public content should come from JSON or generated pages.

Career architecture:

```text
careers.json
↓
<domain>.json
↓
<domain>-details.json
```

Examples:

```text
careers.json
engineering.json
engineering-details.json
design.json
design-details.json
```

Institution architecture:

```text
data/institution-overrides*.json
↓
scripts/build-universities-master.mjs
↓
data/universities.json
↓
universities/index.html and universities/details.html
```

`data/universities.json` is the generated master source. Source batches remain editable staging files.

Course architecture:

```text
explicit programme evidence in curated institutions
↓
scripts/build-course-candidate-registry.mjs
↓
data/course-candidates.json (internal only)
↓
course-specific official-source evidence packs and editorial verification
↓
data/courses.json (approved public catalogue)
↓
approved generated course pages and sitemap URLs
```

`data/course-candidates.json` is never a public catalogue. Every candidate must remain draft, non-indexable and publication-ineligible until every required verification field passes. Broad streams, generic labels and inferred course names must not be promoted automatically.

Course-specific evidence packs may record partial verified claims and unresolved fields. They must set `publicationEligible` and `indexable` to false, use only official authorities, include review dates, preserve volatility boundaries, and never create public pages or sitemap entries by themselves. Current P1 packs cover MBBS, BSc (Hons) Nursing, PhD in Design, MDS and MSc Nursing.

Evidence packs must preserve institution-specific and authority-specific scope. A national exam or counselling route must not be generalised to excluded or separately administered institutions, and an unavailable official source must be recorded as unresolved rather than replaced by an aggregator.

## Content Completeness Standard

No thin page should be published. Career, exam, college, university, institute, and course pages must pass the content standard in:

```text
data/content-completeness-standard-weeks-1-4.json
```

Career pages must cover overview, eligibility, subjects, pathway, degrees, entrance exams, skills, salary context, work environment, specializations, employers, future scope, AI impact, alternatives, FAQs, related careers, and sources.

Exam pages must cover overview, eligibility, dates, syllabus, pattern, application, fees, preparation, cutoffs, counselling, participating institutions, mistakes, FAQs, and official sources.

College, university, and institute pages must cover overview, courses, eligibility, admissions, exams accepted, fees where verified, scholarships, location, accreditation, placements with source context, facilities, comparisons, FAQs, and official links.

Course pages must cover a clearly defined qualification, eligibility, duration, curriculum, admissions, examinations, current official fee context, institutions, career outcomes, salary context, future scope, FAQs, primary sources, last review and next review. Degree families must be split or explicitly framed so users are not misled by combined or ambiguous labels.

## Institution Coverage Goal

Scholyn should build coverage for every currently operating and officially recognised higher-education college, university, and institute in India. The internal registry can contain incomplete records, but public indexable pages must be published only after verification.

Primary institution source registry:

```text
data/india-institution-source-registry.json
```

Institution ingestion backlog:

```text
data/india-institution-ingestion-backlog.json
```

## Official Source Rules

Use official or regulator sources for final facts. Preferred sources include AISHE, UGC, AICTE, NMC, BCI, PCI, INC, DCI, COA, NCTE, ICAR, NAAC, NBA, NIRF, official institution websites, official admission portals, official prospectus PDFs, official fee pages, and official counselling authorities.

Never publish estimated fees, guessed seats, outdated admission dates, or unsourced placement claims.

For volatile exam, admission and counselling facts, record the source page's review date and require a recheck before publication. A current authority homepage can establish who owns a process, but it must not be used to infer an unpublished schedule, seat matrix, fee, cut-off or eligibility rule.

## UI Rules

- Use modern SaaS-style UI.
- Keep design premium and compact.
- Avoid excessive colours.
- Use Poppins.
- Bootstrap Icons are allowed.
- Avoid unnecessary Bootstrap components.
- Keep layouts responsive and mobile-first.
- Reduce empty spacing and unnecessary scroll.
- Use left-right layouts where desktop space is available.

## Coding Rules

- Keep HTML clean.
- Keep CSS modular.
- Keep JavaScript modular.
- Prefer JSON/configuration over repeated hardcoded content.
- Do not duplicate data.
- Use reusable functions.
- Keep SEO pages generated from approved data.
- Do not include draft/noindex/source-limited records in public sitemap files.
- Do not expose internal course candidates or partial course evidence packs through public loaders, pages, search indexes or sitemaps.

## Build Commands

```bash
npm run data:universities
npm run data:courses:candidates
npm run seo:build
npm run seo:validate
npm run build
```

`npm run data:universities` generates `data/universities.json` from institution override batches.

`npm run data:courses:candidates` regenerates and validates the internal candidate registry. It does not approve or publish courses.

## Current Development Priority

1. Keep protected data, course-candidate, SEO, crawl, site, syntax and test gates green.
2. Complete unresolved official-source and editorial fields for all five P1 course candidates without publishing incomplete pages.
3. Continue exact-match AISHE-to-curated institution enrichment.
4. Complete residual regulator and specialised institution coverage.
5. Publish only complete institution and course pages.
6. Expand careers, exams, comparisons and authenticated workspaces under the same completeness and privacy standards.

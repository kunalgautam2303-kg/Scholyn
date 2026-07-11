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

`data/universities.json` is the generated curated master source. Source batches remain editable staging files.

National College Library identity and website architecture:

```text
AISHE Higher Education Institution Directory
↓
data/aishe/search-index.json (71,841 registry identities)
↓
scripts/build-aishe-official-website-status.mjs
↓
data/aishe/official-website-status-index.json
+ data/aishe/official-website-verification-summary.json
↓
manual institution-owned website verification and reviewed enrichment batches
↓
data/institution-overrides*.json
↓
curated Scholyn institution profiles
```

Every AISHE identity must receive one deterministic website status. Allowed outcomes distinguish a single-host candidate, shared-host candidate, missing website, invalid URL, authority link, aggregator link, social link and generic hosted-platform link. The current verified snapshot contains 61,302 safe website candidates, 9,486 missing values and 1,053 quarantined unsafe or invalid values. An AISHE-listed URL is a discovery and verification candidate only; it must not be labelled as a Scholyn-confirmed official institution website until ownership is independently verified.

Registry identities remain separate from curated records. Website-status generation does not create public entity pages, sitemap URLs, programme claims, recognition conclusions, admission facts, fee values or outcome claims.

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

College, university, and institute pages must cover overview, current programmes, eligibility, admissions, exams accepted, fees where verified, scholarships, location, accreditation, placements with source context, facilities, comparisons, FAQs, official links, last review and next review.

Course pages must cover a clearly defined qualification, eligibility, duration, curriculum, admissions, examinations, current official fee context, institutions, career outcomes, salary context, future scope, FAQs, primary sources, last review and next review. Degree families must be split or explicitly framed so users are not misled by combined or ambiguous labels.

## Institution Coverage Goal

Scholyn should maintain searchable national identity coverage for every currently operating and officially registered higher-education college, university, and institute in India, then convert those identities into useful curated profiles through reviewed official-page batches.

The internal registry may contain incomplete records. A registry row, an AISHE-listed URL, or a regulator identity does not by itself justify a complete public detail page. Public indexable pages must preserve source-limited labels until required facts are verified.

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

An institution-owned website should be verified through exact identity, host ownership, institution naming, location and official-page context. Shared domains require campus-level review. Regulator pages establish regulator evidence, not institution website ownership. Aggregators, social profiles, encyclopedias, generic email services, search pages and hosted-site platforms must not be used as institution or regulator evidence.

Never publish estimated fees, guessed seats, outdated admission dates, or unsourced placement claims.

For volatile exam, admission, counselling, fee, intake and outcome facts, record the source page's review date and require a recheck before publication. A current authority homepage can establish who owns a process, but it must not be used to infer an unpublished schedule, seat matrix, fee, cut-off or eligibility rule.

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
- Do not include draft/noindex/internal registry records in public sitemap files.
- Do not expose internal course candidates or partial course evidence packs through public loaders, pages, search indexes or sitemaps.
- Do not present an AISHE-listed website candidate as independently verified.
- Do not expose authority, aggregator, social or generic hosted-platform values as institution website candidates.
- Every generated national status index must be deterministic, validated and included in generated-output synchronization.

## Build Commands

```bash
npm run data:universities
npm run data:aishe:websites
npm run data:courses:candidates
npm run seo:build
npm run seo:validate
npm run build
```

`npm run data:universities` generates `data/universities.json`, the AISHE enrichment queue, and the national website-status index from source batches and registry data.

`npm run data:aishe:websites` classifies and validates website status for all 71,841 AISHE identities. It does not independently verify institution ownership or approve publication.

`npm run data:courses:candidates` regenerates and validates the internal candidate registry. It does not approve or publish courses.

## Current Development Priority

1. Keep protected data, AISHE website, generated-output, SEO, crawl, site, syntax and test gates green.
2. Continue national College Library official-website verification and reviewed institution enrichment batches.
3. Prioritise exact AISHE matches, high-value institutions and entities linked from careers, exams and courses.
4. Complete residual regulator and specialised-institution coverage without using aggregators as evidence.
5. Publish only complete or explicitly source-limited institution and course pages under the applicable quality rules.
6. Expand careers, exams, comparisons and authenticated workspaces under the same completeness and privacy standards.

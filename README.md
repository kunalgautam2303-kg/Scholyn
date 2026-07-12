# Scholyn

Scholyn is a career, entrance-exam, course, college, university and counselling guidance platform for students, schools and school counsellors.

Canonical production platform: `https://scholyn.in/`

Validated AppDeploy access hub: `https://c421a907aa93d40f53.v2.appdeploy.ai/`

The AppDeploy hub routes users into the canonical Scholyn libraries. The canonical domain remains the primary public content and data platform.

## Core modules

- Career Library
- Entrance Exam Library
- Course Library
- College, University and Institute Directory
- National AISHE Registry Search
- Institution website-verification queue
- Career Planning Guides and Assessment
- Student Workspace
- School Dashboard
- School Counsellor Workspace
- Authentication and Firebase profiles
- SEO entity pages and sitemaps
- Comparison and recommendation tools

Module status is maintained in `ROADMAP.md`.

## Institution data layers

Scholyn keeps three institution layers separate:

1. **Curated Scholyn master** — 1,558 canonical institutions generated from 1,642 source rows. The public master contains 1,417 records and 141 remain internal-only. Eighty-two duplicate source rows are merged into canonical identities.
2. **AISHE registry search** — 71,841 official directory identities available through a worker-powered search. AISHE-only results do not create entity pages or enter sitemaps.
3. **AISHE website verification** — every AISHE identity receives one deterministic website status. The current snapshot contains 61,302 safe candidates, 9,486 missing values and 1,053 unsafe or invalid values quarantined from institution-link presentation.

An AISHE-listed URL is a verification candidate, not a Scholyn-confirmed institution website. Institution ownership, programmes, recognition, admissions, fees, approvals and outcomes require separate current-source review.

Reviewed official-page batches currently enrich 42 existing canonical institutions without creating duplicate identities. National pack 22 adds Indian Institute of Management Amritsar using institution-owned `iimamritsar.ac.in` programme, admissions, fee-source, programme-specific scholarship and financial-assistance, statutory, facility and contact routes only.

## Course data layers

- Approved public courses: 0
- Internal draft candidates: 189
- Rejected generic or unsupported labels: 223
- Candidate priorities: P0 2, P1 10, P2 25, P3 152
- Named-course candidates: 153
- Degree-family candidates: 27
- Combined degree-family candidates: 9
- Candidate pages: 0
- Candidate sitemap entries: 0

The internal course registry is generated from explicit programme evidence in curated institutions. It is not a public catalogue. Every course remains draft, non-indexable and publication-ineligible until the complete content and official-source standard passes.

## Data and publication policy

- Use official regulator, government, university and institution sources.
- Treat AISHE-listed links as candidates until institution ownership is independently confirmed.
- Quarantine authority, aggregator, social, hosted-platform and invalid values from institution website presentation.
- Never use an aggregator as regulator or institution evidence.
- Keep changing approval, intake, fee, date, ranking, placement and outcome claims source-limited until current official verification.
- Preserve one canonical public ID per institution.
- Keep registry-only identities and internal course candidates outside public sitemaps.
- Merge production work only after all data, website-status, generated-output, SEO, crawl, site, JavaScript and automated-test checks pass on the final unchanged head.

The current ingestion state is maintained in `data/india-institution-ingestion-backlog.json`.

## Local run

```bash
python -m http.server 5501 --bind 127.0.0.1
```

Open `http://127.0.0.1:5501/`.

## Production build

```bash
npm run build
```

The full build performs:

1. AISHE compact-registry validation
2. Institution source and duplicate-identity validation
3. Institution master, coverage and exact-match queue generation
4. Website-status generation and validation for all 71,841 identities
5. Internal course-candidate generation and validation
6. SEO page, sitemap and operations-report generation
7. Crawl, structured SEO and rendered-depth validation
8. Site link, asset and JSON validation
9. JavaScript syntax validation
10. Automated regression tests

Direct website-status generation:

```bash
npm run data:aishe:websites
```

Explicit network-dependent AISHE refresh:

```bash
npm run data:aishe:refresh
```

Regular builds use the committed audited AISHE snapshot and make no AISHE network requests.

## Firebase

Firebase is optional for localhost interface testing. Production authentication fails closed when Firebase is unavailable.

Firebase project:

- Project name: Scholyn
- Project ID: `scholyn-49ea2`
- Project number: `710698322576`

## Hosting

The repository supports canonical Scholyn hosting, GitHub Pages, Firebase Hosting and the AppDeploy access hub.

```bash
firebase use scholyn-49ea2
firebase deploy
```

## Project documentation

- `PROJECT_CONTEXT.md` — architecture and source rules
- `ROADMAP.md` — module status and execution order
- `CHANGELOG.md` — significant releases and fixes
- `docs/AISHE_DIRECTORY.md` — registry and website-verification semantics
- `data/college-library-national-enrichment-loop-audit.json` — national enrichment operating loop
- `data/india-institution-ingestion-backlog.json` — counts, completed layers and next batches

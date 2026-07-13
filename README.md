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
- Phase 1 national institution identity profiles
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

Scholyn keeps five institution layers separate:

1. **Curated Scholyn master** — 1,558 canonical institutions generated from 1,645 source rows. The public master contains 1,417 records and 141 remain internal-only. Eighty-five duplicate source rows are merged into canonical identities.
2. **AISHE registry source** — 71,841 official directory identities used for nationwide discovery and Phase 1 identity coverage.
3. **AISHE website verification** — every AISHE identity receives one deterministic website status. The current snapshot contains 61,302 safe candidates, 9,486 missing values and 1,053 unsafe or invalid values quarantined from institution-link presentation.
4. **Phase 1 deploy-time profiles** — the production build generates one permanent clean registry URL for every AISHE code, plus national, category and state directory hubs. Dedicated sitemap shards contain indexable self-canonical profiles and hubs only; noindex aliases that yield to curated Scholyn pages stay outside XML sitemaps. Existing curated and reviewed records remain authoritative and are never overwritten by registry-only values.
5. **Nationwide evidence-safe enrichment ledger** — all 71,841 identities receive a machine-validated baseline row containing metadata completeness, source traceability, website state, evidence tier, review state, deterministic review shard and next action. The ledger creates no automatic programme, admission, fee, approval, ranking, placement, salary or outcome claim.

Phase 1 profiles are identity and discovery pages. They do not independently claim current programmes, recognition, approvals, admissions, fees, scholarships, accreditation, placements or outcomes. Exact matches use AISHE code first and unique normalized institution name plus state second. The national catalogue is sorted by normalized institution name, state, category and AISHE code.

An AISHE-listed URL is a verification candidate, not a Scholyn-confirmed institution website. Institution ownership, programmes, recognition, admissions, fees, approvals and outcomes require separate current-source review.

Reviewed official-page batches currently enrich 45 existing canonical institutions without creating duplicate identities. National pack 25 adds Indian Institute of Management Kashipur using institution-owned `iimkashipur.ac.in` programme, 2026 admissions, fee-source navigation, financial-assistance, statutory, facility and contact routes only.

Nationwide baseline enrichment is complete for all 71,841 identities. The generated ledger currently identifies 32 exact AISHE-linked records as deep official-source-enriched, 35 as curated-reviewed, 374 as curated source-limited, 60,874 as website candidates pending ownership review and 10,526 as registry-identity-only. Deep official-source review remains a separate continuing layer for 71,809 identities, partitioned into 144 deterministic work shards of at most 500 identities so missing or pending facts remain explicit instead of being invented.

## Course data layers

- Approved public courses: 0
- Internal draft candidates: 211
- Rejected generic or unsupported labels: 232
- Candidate priorities: P0 3, P1 9, P2 27, P3 172
- Named-course candidates: 173
- Degree-family candidates: 29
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
- Keep reviewed curated records authoritative over regulator-directory and AISHE registry records.
- Publish AISHE identity pages only as clearly labelled registry profiles with dedicated sitemap shards and explicit decision safeguards.
- Keep internal course candidates outside public sitemaps.
- Merge production work only after all data, website-status, generated-output, SEO, crawl, site, JavaScript, Phase 1 artifact and automated-test checks pass on the final unchanged head.

The current ingestion state is maintained in `data/india-institution-ingestion-backlog.json`.

## Local run

```bash
python -m http.server 5501 --bind 127.0.0.1
```

Open `http://127.0.0.1:5501/`.

## Production builds

Repository validation and synchronized generated output:

```bash
npm run build
```

Complete deployment artifact with all 71,841 Phase 1 institution profiles:

```bash
npm run production:build
```

The protected build performs:

1. AISHE compact-registry validation
2. Phase 1 source, identity-count, sorting and merge-precedence validation
3. Institution source and duplicate-identity validation
4. Institution master, coverage and exact-match queue generation
5. Website-status generation and validation for all 71,841 identities
6. Internal course-candidate generation and validation
7. SEO page, sitemap and operations-report generation
8. Crawl, structured SEO and rendered-depth validation
9. Site link, asset and JSON validation
10. JavaScript syntax validation
11. Automated regression tests

The production build additionally:

1. assembles a clean `_site` deployment artifact;
2. generates exactly 71,841 clean AISHE identity pages;
3. generates paginated national, category and state directory hubs;
4. creates institution sitemap shards capped at 25,000 URLs;
5. validates every generated profile path and sitemap total;
6. uploads only the validated deployment artifact through GitHub Pages Actions.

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

The repository supports canonical Scholyn hosting, GitHub Pages, Firebase Hosting and the AppDeploy access hub. `.github/workflows/deploy-phase1-pages.yml` builds and deploys the complete validated national institution artifact after a protected merge to `main`.

```bash
firebase use scholyn-49ea2
firebase deploy
```

## Project documentation

- `PROJECT_CONTEXT.md` — architecture and source rules
- `ROADMAP.md` — module status and execution order
- `CHANGELOG.md` — significant releases and fixes
- `docs/AISHE_DIRECTORY.md` — registry and website-verification semantics
- `data/phase1-institution-catalog-policy.json` — Phase 1 sorting, merge and publication rules
- `data/college-library-national-enrichment-loop-audit.json` — national enrichment operating loop
- `data/india-institution-ingestion-backlog.json` — counts, completed layers and next batches

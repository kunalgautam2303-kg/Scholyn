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

Scholyn uses one canonical source per reviewed data domain and keeps lifecycle layers separate:

```text
data/
├── institutions/          canonical reviewed identities and claims
├── registry/              audited AISHE source snapshots
├── staging/               pending review, migration conflicts and queues
├── generated/             deterministic build output; never hand-edited
└── archive/               retired legacy batches retained for audit
```

The canonical layer contains 1,558 institutions migrated from 1,645 curated source rows. It preserves 1,417 public records, 141 internal-only records and exact pre-migration output parity. The migration records 288 explicit conflict resolutions and an immutable legacy-ID mapping; it does not silently choose or create institution facts.

Every programme, admission, fee, placement, accreditation, ranking, facility, contact, scholarship, hostel and social-link record has a stable ID and joins through `institutionId`. Verification attaches to individual datasets and record IDs. Confirming an official website does not verify other changing claims.

The AISHE registry remains a separate 71,841-record identity source. Website candidates, enrichment queues and migration reports remain in staging. Deployment joins, search indexes, coverage reports and Phase 1 pages are generated and must not be edited manually.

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
The complete data contract and migration safeguards are documented in `docs/INSTITUTION_DATA_ARCHITECTURE.md`.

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

1. canonical layer, schema, stable-ID, foreign-key and official-source validation
2. migration conflict resolution, legacy parity and generated-integrity validation
3. AISHE compact-registry validation
4. Phase 1 source, identity-count, sorting and merge-precedence validation
5. canonical institution indexes, coverage and exact-match queue generation
6. website-status generation and validation for all 71,841 identities
7. internal course-candidate generation and validation
8. SEO page, sitemap and operations-report generation
9. crawl, structured SEO and rendered-depth validation
10. site link, asset and JSON validation
11. JavaScript syntax validation
12. automated regression tests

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
- `docs/INSTITUTION_DATA_ARCHITECTURE.md` — canonical domains, lifecycle layers and migration gates
- `data/phase1-institution-catalog-policy.json` — Phase 1 sorting, merge and publication rules
- `data/college-library-national-enrichment-loop-audit.json` — national enrichment operating loop
- `data/india-institution-ingestion-backlog.json` — counts, completed layers and next batches

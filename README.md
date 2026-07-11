# Scholyn

Scholyn is a career, entrance-exam, course, college and university discovery platform for students, schools and school counsellors.

Canonical production platform: `https://scholyn.in/`

Validated AppDeploy access hub: `https://c421a907aa93d40f53.v2.appdeploy.ai/`

The AppDeploy hub routes users into the canonical Scholyn libraries. The canonical domain remains the primary public content and data platform.

## Core modules

- Career Library
- Entrance Exam Library
- College, University and Institute Directory
- National AISHE Registry Search
- National institution website-verification queue
- Career Planning Guides
- Career Assessment
- Student Workspace
- School Dashboard
- School Counsellor Workspace
- Authentication and Firebase profiles
- SEO and AI-discovery generation system

Module completion status is maintained in `ROADMAP.md`.

## Institution data layers

Scholyn keeps three institution layers separate:

1. **Curated Scholyn master** — 1,558 unique institutions in the current verified identity build. The source layer contains 1,612 rows because reviewed enrichment and audited materialized records update existing canonical identities. The public master contains 1,416 records and 142 remain internal-only.
2. **AISHE registry search** — 71,841 official directory identities available through a separate worker-powered search. AISHE-only results are registry-only, do not create entity pages and do not enter sitemaps.
3. **AISHE website-verification status** — every AISHE identity receives one deterministic status. The current snapshot contains 61,302 safe website candidates, 9,486 missing values, and 1,053 authority, aggregator, social, hosted-platform or invalid values quarantined from institution-link presentation.

The AISHE layer is not added to the curated count. An AISHE-listed URL is labelled as a website candidate, not as a Scholyn-confirmed official institution website. Institution ownership, current programmes, recognition, admissions, fees, approvals and outcomes require separate current-source verification.

Reviewed official-page batches promote verified institution-owned sources into the curated master without creating new duplicate identities.

See `docs/AISHE_DIRECTORY.md`.

## Data and publication policy

- Use official regulator, government, university and institution sources.
- Treat AISHE-listed links as verification candidates until institution ownership is independently confirmed.
- Quarantine authority, aggregator, social, generic hosted-platform and invalid values from institution website presentation.
- Never use an aggregator as regulator or institution evidence.
- Keep changing approval, intake, fee, date, ranking, placement and outcome claims source-limited until current official verification.
- Preserve one canonical public ID per institution.
- Retain retired duplicate slugs only as non-public migration markers.
- Keep registry-only identities outside entity-page generation and sitemaps.
- Merge production work only after required data, website-status, SEO, crawl, site, JavaScript and automated-test checks pass.

The current national ingestion state is maintained in `data/india-institution-ingestion-backlog.json`.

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

1. AISHE compact-registry count, code, URL, freshness and publication-boundary validation
2. Official-source and curated institution-data validation
3. Institution master and coverage generation
4. AISHE website-status generation and validation for all 71,841 identities
5. SEO page, sitemap and operations-report generation
6. Crawl and structured SEO validation
7. Rendered public-page depth validation
8. Site link, asset and JSON validation
9. JavaScript syntax validation
10. Automated regression tests

AISHE website status can also be generated and validated directly:

```bash
npm run data:aishe:websites
```

AISHE refresh is explicit and network-dependent:

```bash
npm run data:aishe:refresh
```

Regular builds use the committed audited snapshot and make no AISHE network requests.

## Firebase

Firebase is optional for localhost interface testing. Production authentication fails closed when Firebase is unavailable; browser-only fallback is not trusted in production.

Setup:

1. Enable the required authentication providers.
2. Enable Cloud Firestore.
3. Configure `assets/js/firebase-config.js`.
4. Publish `firestore.rules`.
5. Test student, school and school-counsellor roles end to end.

More detail: `FIREBASE_SETUP.md`.

Firebase project:

- Project name: Scholyn
- Project ID: `scholyn-49ea2`
- Project number: `710698322576`

## Hosting

The repository supports:

- Canonical Scholyn domain hosting
- GitHub Pages
- Firebase Hosting
- AppDeploy access hub

Firebase deployment:

```bash
firebase use scholyn-49ea2
firebase deploy
```

## Project documentation

- `PROJECT_CONTEXT.md` — architecture and source of truth
- `ROADMAP.md` — module status and execution order
- `CHANGELOG.md` — significant releases and fixes
- `docs/AISHE_DIRECTORY.md` — national registry and website-verification semantics
- `data/india-institution-ingestion-backlog.json` — curated coverage, registry layers and next batches

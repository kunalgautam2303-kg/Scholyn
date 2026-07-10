# Scholyn

Scholyn is a career, entrance-exam, course, college and university discovery platform for students, schools and school counsellors.

Canonical production platform: `https://scholyn.in/`

Validated AppDeploy access hub: `https://c421a907aa93d40f53.v2.appdeploy.ai/`

The AppDeploy hub routes users into the canonical Scholyn libraries. The canonical domain remains the primary public content and data platform.

## Core modules

- Career Library
- Entrance Exam Library
- College, University and Institute Directory
- Career Planning Guides
- Career Assessment
- Student Workspace
- School Dashboard
- School Counsellor Workspace
- Authentication and Firebase profiles
- SEO and AI-discovery generation system

Module completion status is maintained in `ROADMAP.md`.

## Data and publication policy

- Use official regulator, government, university and institution sources.
- Never use an aggregator as regulator evidence.
- Keep changing approval, intake, fee, date, ranking, placement and outcome claims source-limited until current official verification.
- Preserve one canonical public ID per institution.
- Retain retired duplicate slugs only as non-public migration markers.
- Merge production work only after required data, SEO, crawl, site, JavaScript and automated-test checks pass.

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

1. Official-source and institution-data validation
2. Institution master and coverage generation
3. SEO page, sitemap and operations-report generation
4. Crawl and structured SEO validation
5. Site link, asset and JSON validation
6. JavaScript syntax validation
7. Automated regression tests

## Firebase

Firebase is optional for local interface testing. Production authentication and role-based features require the configured Firebase project.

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
- `data/india-institution-ingestion-backlog.json` — institution coverage and next batches

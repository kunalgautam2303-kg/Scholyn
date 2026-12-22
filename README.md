# Scholyn

Scholyn is a career, entrance-exam, course, college, university and counselling guidance platform for students, schools and school counsellors.

Canonical production platform: `https://scholyn.in/`

## Production architecture

Scholyn has one canonical production destination and release contract:

```text
pull request
  -> canonical generation on the PR branch
  -> deterministic and repository quality checks
  -> synchronized generated output committed to the PR branch
  -> reviewed merge to main
  -> exact main commit rebuilt and validated locally
  -> Firebase Hosting project scholyn-49ea2
  -> https://scholyn.in/
  -> cache-busted live verification
```

Firebase Hosting is the only canonical production host. GitHub Pages is not a production deployment target and no repository `CNAME` is maintained.

The protected `main` branch automatically publishes the exact validated artifact via GitHub Actions to Firebase Hosting when publishing is enabled. The authenticated local deployment command is a manual fallback. See [deployment](docs/deployment.md) for details.

**Repository ownership:** [Core structure and safe migration map](docs/core-structure.md) identifies the canonical edit locations, compatibility entry points, and remaining migration gates.

Every Firebase production artifact receives `/deployment-manifest.json` containing the exact Git commit and an artifact hash. Post-deploy QA must retrieve the same manifest from `scholyn.in` before a deployment is considered successful.

`main` must never be repaired by an automated generated-output commit. Generated files are synchronized on pull-request branches. Main-branch verification remains read-only.

## Core modules

- Career Library
- Entrance Exam Library
- Course Library
- University Directory / College, University and Institute discovery
- National AISHE Registry Search
- Phase 1 national institution identity profiles
- Study Abroad Library
- Career Planning Guides and Assessment
- Student Workspace
- School Dashboard
- School Counsellor Workspace
- Authentication and Firebase profiles
- SEO entity pages and sitemaps
- Comparison and recommendation tools

Module status and future sequencing are maintained in `docs/roadmap.md`.

## Institution data layers

Scholyn keeps source, review and derived data separate:

```text
data/
├── institutions/          canonical reviewed identities and claims
├── registry/              audited AISHE source snapshots
├── staging/               pending review, migration conflicts and queues
├── generated/             deterministic generated output; never hand-edited
└── archive/               retired legacy batches retained for provenance
```

The AISHE registry contains 71,841 institution identities. Registry identity and an AISHE-listed URL do not independently verify current programmes, recognition, admissions, fees, scholarships, accreditation, placements or outcomes.

Reviewed programme, admission, fee, placement, accreditation, ranking, facility, contact, scholarship, hostel and social-link records use stable IDs and join through `institutionId`. Current and volatile claims remain source-limited until current official verification.

## Publication policy

- Prefer official regulator, government, university and institution sources.
- Treat AISHE-listed websites as candidates until institution ownership is independently confirmed.
- Never use an aggregator as regulator or institution evidence.
- Preserve one canonical public identity per institution.
- Preserve reviewed Scholyn records above registry-only values.
- Keep incomplete course candidates outside public sitemaps.
- Do not publish unsupported intake, seats, fees, cut-offs, rankings, placement rates, salaries or outcomes.
- Do not merge production work until generation, data, SEO, crawl, site, syntax, tests and production-artifact checks pass on the final PR head.

The detailed institution contract is in `docs/INSTITUTION_DATA_ARCHITECTURE.md`. Current ingestion state is maintained in `data/india-institution-ingestion-backlog.json`.

## Canonical generation and validation

There is one generation entry point:

```bash
npm run generate
```

It performs the canonical institution migration/generation, enrichment queues, course-candidate generation, SEO entity generation, institution-title disambiguation, publication copy, deindexing, sitemaps and SEO reports.

Validation is separate:

```bash
npm run validate
```

The standard repository build is:

```bash
npm run build
```

which is equivalent to canonical generation followed by complete validation.

Generation determinism is checked with:

```bash
npm run generated:idempotence
```

The command runs canonical generation twice and fails if the second generated state differs from the first.

To verify that a checked-out `main` already contains exactly the canonical generated state:

```bash
npm run generated:assert-clean
```

That command never commits changes. Any drift must be fixed on a pull-request branch.

## Complete production artifact

```bash
npm run production:build
```

The production build:

1. runs canonical generation and complete validation;
2. assembles a clean `_site` artifact;
3. generates exactly 71,841 Phase 1 AISHE identity pages;
4. generates national, category and state directory hubs;
5. creates institution sitemap shards;
6. applies public institution polish and publication filters;
7. validates profile paths, canonical handling and sitemap totals.

Production deployment then stamps the artifact with its exact deployment manifest, deploys the same `_site` directory plus Firestore rules, and performs live verification against `scholyn.in`.

For a Windows production machine:

```powershell
npx --yes firebase-tools@14.15.2 login
powershell -ExecutionPolicy Bypass -File scripts/deploy-production-windows.ps1
```

See `docs/deployment.md` for the full release procedure.

## Continuous integration

GitHub Actions is intended only for repository CI/build/test/validation work.

Every pull request may run repository quality checks when Actions access is available. Firebase Hosting deployment, preview deployment and live-site smoke checks are not performed by GitHub Actions.

For internal repository PRs, generated-output synchronization may run canonical repository generation and commit derived output to the PR branch when needed. Its synchronization commit is guarded to prevent recursion.

After merge, main-branch generated-output verification is read-only and cannot create a repair commit.

## Firebase

Firebase project:

- Project name: Scholyn
- Project ID: `scholyn-49ea2`
- Project number: `710698322576`

Production authentication fails closed when Firebase is unavailable. Firestore writes remain authenticated and owner-scoped according to `firestore.rules`.

## Local run

```bash
python -m http.server 5501 --bind 127.0.0.1
```

Open `http://127.0.0.1:5501/`.

## Project documentation

- `docs/project-context.md` — product, architecture and release rules
- `docs/roadmap.md` — current priorities and future phases
- `docs/changelog.md` — significant historical releases
- `docs/architecture.md` — target repository architecture
- `docs/migration-guide.md` — non-destructive restructuring process
- `docs/repository-migration-status.md` — current migration guardrails, checks and phase status
- `docs/data-model.md` — current and target source-data responsibilities
- `docs/institution-data-model.md` — target institution directory/detail/evidence model
- `docs/authentication.md` — authentication, roles and Firebase ownership rules
- `docs/deployment.md` — Firebase production artifact and release rules
- `docs/seo.md` — SEO publication, sitemap and report rules
- `docs/contribution-guide.md` — branch, scope and validation expectations
- `docs/firebase.md` — Firebase setup notes
- `docs/seo-implementation.md` — SEO Phase 1 and publication-gate notes
- `docs/AISHE_DIRECTORY.md` — registry and website-verification semantics
- `docs/INSTITUTION_DATA_ARCHITECTURE.md` — canonical domains, lifecycle layers and migration gates
- `data/phase1-institution-catalog-policy.json` — Phase 1 sorting, merge and publication rules
- `data/india-institution-ingestion-backlog.json` — current ingestion counts and next batches
=======
# Scholyn
>>>>>>> 758d5f8dba77336b47e61d24670ad41e74d8aa83

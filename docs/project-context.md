# Scholyn Project Context

Updated: 21 August 2026

Scholyn is a career, exam, course, university/institution, Study Abroad and counselling-guidance platform for students, schools and school counsellors. It is not an LMS and it is not a university website.

## Current release state

The repository-audit roadmap implementation for Phases 0 through 4 is merged into `main`. PR #144 delivered authentication recovery and safe return routing; PR #143 delivered Phase 4 product-scale functionality together with the non-destructive repository architecture migration.

Implementation status and production status remain separate. A merge is not considered a completed production release until the exact current `main` SHA passes the protected validation suite, Firebase deploys that exact commit, `/deployment-manifest.json` identifies it, and cache-busted whole-site plus Phase 4 smoke verification succeeds.

## Product access model

Public without login:

- Career Library and approved career detail pages
- Entrance Exam Library
- approved public courses
- University Directory and AISHE identity discovery
- Study Abroad public libraries
- approved FAQs and SEO pages

Login required:

- Career Assessment
- planning tools and saved comparisons
- Student Workspace
- School Dashboard
- School Counsellor Workspace
- personalised recommendations
- account/privacy controls

Active roles are Admin, School, School Counsellor and Student. University login remains outside product scope.

## Canonical production architecture

Firebase Hosting project `scholyn-49ea2`, serving `https://scholyn.in/`, is the only canonical production origin.

GitHub Pages is not a production deployment target and there is no production `CNAME` responsibility in the repository.

Release flow:

```text
pull request
-> npm run generate
-> npm run validate
-> npm run generated:idempotence
-> npm run production:build
-> Security/Data/SEO/Site Quality validation
-> generated output synchronized on the PR branch when required
-> Firebase PR preview
-> merge to main
-> read-only main generated-output verification
-> build exact main commit
-> stamp _site/deployment-manifest.json
-> deploy Firestore rules and the same _site artifact to Firebase
-> verify live deployment-manifest SHA
-> cache-busted whole-site and Phase 4 smoke verification on scholyn.in
```

No workflow may repair `main` by creating a new generated-output bot commit after merge. Generated drift must be repaired on a pull-request branch.

## Repository architecture

The architecture migration establishes these ownership lanes:

```text
src/        application source and non-deployable compatibility/source mirrors
content/    human-reviewed factual content and institution directory/detail data
public/     static public assets
config/     configuration ownership lanes
tools/      data, SEO, validation, migration, release and shared tooling
tests/      unit/integration/data/security/SEO/site/e2e test organization
docs/       architecture, product, deployment and migration documentation
.artifacts/ ignored generated validation evidence
_site/      generated deployable production artifact
.github/    workflows and repository governance
```

The migration is intentionally non-destructive. Legacy paths remain only where compatibility is still required, and public routes must remain stable unless a separate product change explicitly changes them.

Non-deployable `*.source.html` mirrors under `src/` are repository architecture/source artifacts and are excluded from runtime site validation. Actual public HTML and the generated `_site` artifact remain fully validated.

## Canonical generation and validation

`npm run generate` is the deterministic generation entry point for institution migration/indexes, AISHE/enrichment state, course candidates, SEO pages, title disambiguation, publication copy, deindexing, sitemaps and SEO operations reports.

`npm run validate` is the repository validation entry point. It includes architecture, institution/data, Study Abroad, crawl, SEO, semantic publication, Phase 3 health, Phase 4 product-scale, site, JavaScript and automated-test checks.

`npm run generated:idempotence` proves that canonical generation is deterministic.

`npm run generated:assert-clean` is the read-only generated-output verification used on `main`.

`npm run production:build` is the production artifact gate and must succeed on the release candidate and on the exact merged `main` SHA used for deployment.

## Institution data architecture

```text
data/registry/aishe/                  audited AISHE identity snapshot
data/staging/institutions/            candidates, review queues and migration reports
data/institutions/                    canonical reviewed runtime data
data/generated/institutions/          deterministic indexes and deployment joins
data/archive/institution-batches/     read-only legacy provenance
content/institutions/directory/       sharded identity-directory migration target
content/institutions/details/         sectioned deep-detail migration target
content/institutions/registries/      regulator/registry ownership lane
content/institutions/evidence/        evidence ownership lane
content/institutions/schemas/         content contracts
```

The AISHE identity snapshot contains 71,841 institution identities. Reviewed Scholyn data takes precedence over registry-only identity data. Exact AISHE-code matching is preferred; unique normalized name + state matching is the fallback.

## National enrichment truth model

The national enrichment ledger must distinguish these states rather than collapsing them into one completion flag:

1. identity established;
2. official-domain candidate available;
3. curated/reviewed;
4. source-limited;
5. genuinely deep official-source enriched.

An AISHE-listed website is only a candidate until institution ownership is independently verified. A permanent profile, candidate domain, placeholder programme text or general AISHE metadata does not by itself make a record deeply enriched.

Deep enrichment requires substantive, reviewed current primary evidence supporting the specific claims being treated as complete. Missing facts remain missing rather than inferred.

Programme, admissions, fee, scholarship, recognition/accreditation, facility, ranking, placement, salary and outcome claims require claim-appropriate current evidence.

## Course publication model

```text
explicit programme evidence
-> internal course candidates
-> editorial + official-source verification
-> approved public course catalogue
-> approved course pages and sitemap URLs
```

Internal course candidates are not public catalogue records until evidence and completeness gates pass.

## Product-integrity state

Phase 1 account integrity uses:

- database-backed school codes
- authoritative School -> Student and School -> Counsellor membership records
- OTP/account activation checks for private student workflows
- counselor school-link verification
- default-deny Firestore rules
- account/data-deletion controls
- canonical protected `/dashboard/` admin routes
- Firebase-backed password recovery
- safe same-origin email/password and mobile-OTP return routing

The legacy `/admin/dashboard.html` route is only a redirect to the protected admin namespace.

## Content and SEO integrity state

Phase 2 semantic publication gates block title/content mismatches, generic inherited templates, weak duplicated content and incomplete entities from indexable publication. Legacy candidates may remain internally for provenance or later correction, but a mismatched candidate is not allowed to become an approved/indexable page merely because a file exists.

Empty sitemap categories must disappear. Approved high-quality pages must retain canonical/indexable coverage, while weak or unapproved entities remain excluded from public sitemap coverage.

Phase 3 validates exact sitemap coverage, canonicals, JSON-LD, indexability, crawl state, source freshness, JavaScript budgets and generated-artifact hygiene. Firebase production applies security headers, differentiated cache rules and exact deployment-manifest verification. Weekly search/discovery validation produces operating reports as Actions artifacts rather than normal source-history noise.

## Phase 4 product-scale architecture

Phase 4 is merged into `main` and release-gated by canonical validation.

Student planning data stays inside the existing owner-scoped `dashboardStores/{uid}` record and includes planning milestones, saved comparisons, recommendations and latest Career Assessment summary.

School and counselor scale views use verified `schoolMemberships` summaries only. They do not read another student's private dashboard store.

Career Assessment synchronizes a bounded report summary and recommendations while retaining explicit non-diagnostic guidance language.

### Privacy-safe analytics

Phase 4 does not introduce a permissive raw event collection. Product usage is stored as bounded aggregate event/page counters inside each authenticated user's existing private dashboard store. The analytics layer must not collect search text, email, phone number, name, career-choice text or a raw event stream.

### Admin review tooling

`/dashboard/product-scale.html` remains inside the existing admin-only `/dashboard/` namespace and exposes aggregate product usage plus evidence-review operations without automatically publishing factual content.

### Review queue

`npm run phase4:review-queue` generates `.seo/phase4-review-queue.json` from semantic-publication results, institution completion gaps and Study Abroad review dates. `.seo/` is QA/build evidence rather than normal source history.

`npm run phase4:validate` is part of canonical `npm run validate`.

## Phase completion rule

Phases 0 through 4 are considered implemented because their required product, validation, security, deployment, publication and scale controls are present in the repository and enforced by the canonical validation pipeline. Evidence-dependent nationwide institution enrichment and correction of individual legacy content records remain continuing editorial/data operations; they must not be falsely declared complete or bypass publication gates.

A production release is complete only when its final PR head is fully green, generated output is synchronized, the exact head merges to `main`, Firebase deploys the exact resulting `main` SHA, `/deployment-manifest.json` identifies that SHA, and whole-site plus Phase 4 live verification succeeds.

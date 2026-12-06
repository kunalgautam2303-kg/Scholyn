# Scholyn Roadmap

Last synchronized: 22 August 2026

## Current platform state

Scholyn's canonical public domain is `https://scholyn.in/` and Firebase Hosting project `scholyn-49ea2` is the only canonical production host.

Phases 0 through 4 of the repository-audit roadmap are implemented on `main`. PR #144 completed authentication recovery and safe OTP return routing. PR #143 completed the Phase 4 product-scale release and repository architecture migration. PR #146 closes the remaining original Phase 4 checklist gaps by adding private planning notifications and privacy-safe search/conversion counters. Release acceptance remains evidence-based: the exact current `main` commit must pass the protected validation suite, deploy through Firebase, match `/deployment-manifest.json`, and pass whole-site plus Phase 4 live smoke checks.

The AISHE identity layer contains 71,841 deterministic institution identities. Identity coverage, website-candidate availability, curated/reviewed state, source-limited state, and genuinely deep official-source enrichment are separate concepts. Baseline registry completion must never be reported as deep enrichment.

## Phase status

| Phase | Status | Acceptance state |
| --- | --- | --- |
| Phase 0 — Production integrity | Complete | Canonical generation, deterministic/idempotent validation, PR-only generated synchronization, Firebase-only production and exact-release verification are implemented. |
| Phase 1 — Product integrity | Complete | Account, role, school-membership, OTP activation, counselor association, privacy/deletion and protected-admin controls are implemented. |
| Phase 2 — Content and publication integrity | Complete as a publication system | Semantic and evidence gates audit all candidate career/exam output; weak or mismatched records remain excluded/noindex until corrected with evidence. Ongoing factual enrichment is an operating queue, not permission to fabricate completeness. |
| Phase 3 — SEO, performance and repository health | Complete | Sitemap/canonical/JSON-LD validation, JS budgets, generated-artifact hygiene, security/cache headers, freshness checks and scheduled discovery audits are implemented. |
| Phase 4 — Product scale | Complete | Student planning, private planning notifications, saved comparisons/recommendations, assessment summaries, verified membership views, bounded search/conversion analytics, admin review operations and evidence-safe scale queues are implemented and release-gated. |

## Phase 0 — Production integrity

Implemented release controls:

1. `npm run generate` is the canonical generation entry point.
2. `npm run validate` is the canonical repository validation entry point.
3. `npm run generated:idempotence` proves deterministic generation.
4. Generated-output synchronization occurs on pull-request branches only.
5. `main` uses read-only generated-output verification.
6. Site Quality, Data, Security, SEO, generated-output synchronization and Firebase PR preview are release gates.
7. Firebase Hosting is the sole production deployment path.
8. The production artifact is `_site` and includes `/deployment-manifest.json`.
9. Production completion requires the manifest to identify the exact merged `main` SHA.
10. Whole-site and Phase 4 live smoke checks run after production deployment.

## Phase 1 — Product integrity

Implemented in code:

- University Directory terminology with stable public URLs where required.
- Public admin registration removed from supported account flows.
- Protected canonical `/dashboard/` admin routes.
- Database-backed school codes and verified school membership relationships.
- OTP/account-activation integrity for private student workflows.
- Counselor-school relationship verification.
- Default-deny Firestore rules with owner, role, school-membership and admin boundaries.
- Account/data-deletion and privacy lifecycle controls.
- Firebase-backed password recovery and safe same-origin login/OTP return routing.

## Phase 2 — Content and publication integrity

Publication is evidence-gated:

- Career and Exam semantic integrity checks block generic, mismatched, weak or incomplete content.
- Weak pages remain excluded or `noindex` and outside approved sitemap coverage.
- Course candidates stay internal until evidence/completeness gates pass.
- Institution publication requires the evidence actually needed by the claim being published.
- Missing facts remain missing rather than inferred.

The national enrichment ledger distinguishes:

- identity established;
- official-domain candidate available;
- curated/reviewed;
- source-limited;
- genuinely deep official-source enriched.

A placeholder or AISHE-only record cannot satisfy the deep-enrichment state merely because it has a permanent profile or an official-domain candidate. Legacy candidate records may remain internally for provenance while semantic publication gates keep mismatched content out of indexable output.

## Phase 3 — SEO, performance and repository health

Implemented controls include:

- exact managed sitemap coverage for approved canonical entities;
- removal of empty sitemap categories;
- canonical, indexability and JSON-LD validation;
- JavaScript/core-route budgets;
- generated QA/build evidence kept outside normal source history;
- Firebase security/cache headers and exact-release edge verification;
- scheduled search/discovery audits and freshness reporting;
- site validation scoped to deployable runtime HTML rather than non-deployable `*.source.html` repository mirrors.

## Phase 4 — Product scale

Implemented capabilities include:

- Student Workspace planning milestones, saved comparisons and recommendations;
- private owner-scoped notifications for due/overdue planning milestones, assessment readiness and saved recommendations;
- cross-device latest-assessment summaries;
- expanded psychometric report guidance and confidence framing;
- school/counselor verified-membership summaries without exposing private student planning stores;
- bounded owner-scoped product analytics rather than a permissive raw event stream;
- privacy-safe University Directory search-use and University Connect intent counters; search query text is never stored in analytics;
- admin-only Product Scale Operations;
- evidence-review queues for institution, publication and volatile Study Abroad work;
- `npm run phase4:validate` inside canonical repository validation, including notifications and search/conversion requirements;
- live Phase 4 smoke coverage after deployment.

## Repository architecture

The long-term ownership lanes are established while preserving existing runtime behavior during migration:

```text
src/        human-edited application source and compatibility mirrors
content/    human-reviewed factual content and institution directory/detail architecture
public/     static public assets
config/     configuration ownership lanes
tools/      engineering, data, SEO, validation, migration and release tooling
tests/      domain-organized tests
docs/       product, architecture, deployment and migration documentation
.artifacts/ ignored generated validation evidence
_site/      generated deployable production artifact
.github/    CI/CD and repository governance
```

Legacy runtime/data/script paths remain only where compatibility is still intentionally required. Public URLs are not changed by the repository refactor.

## Continuing evidence work

Nationwide deep official-source institution enrichment is continuing factual research and operations, not an unfinished release-control phase. It must never be marked complete by inventing facts. Current institution-owned or official-authority evidence is required for deep claims, especially admissions, fees, scholarships, recognition/accreditation, facilities, rankings, placements, salaries and outcomes.

The same rule applies to semantically weak legacy Career Library candidates: the publication system is complete because unsafe content is blocked; individual records move into the approved public set only after their content and evidence meet the publication contract.

Course candidates are handled under the same evidence boundary: candidate discovery and prioritization can scale automatically, but a candidate enters the verified public Course Library only when the publication contract's evidence and completeness requirements are met. Candidate records remain non-indexable and outside public sitemaps until that point.

## Release rule

A release is complete only when the final PR head passes all required checks, the exact merge commit is deployed from `main`, the live deployment manifest matches that SHA, and whole-site post-deploy plus Phase 4 verification succeeds.

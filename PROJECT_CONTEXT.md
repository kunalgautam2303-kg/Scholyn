# Scholyn Project Context

Scholyn is a career, exam, course, college, university, institute and counselling guidance platform for students, schools, school counsellors and administrators. It is not an LMS or a university website.

## Vision

Scholyn converts fragmented official education information into searchable, mobile-first and source-transparent guidance. Public pages must distinguish verified facts, source-limited discovery information and internal editorial candidates.

## Access model

Public without login:

- Careers and career detail pages
- Entrance exams
- Approved courses
- College, university and institute discovery
- National AISHE identity profiles
- Approved public SEO pages

Login required:

- Career planning tools and saved plans
- Counsellor guidance
- Student workspace
- School dashboard
- School counsellor workspace
- Personalised recommendations

Active roles are Admin, School, School Counsellor and Student. University login is outside the current product scope.

## Institution data architecture

```text
data/registry/aishe/       audited 71,841-row identity snapshot
data/staging/institutions/ candidates, review queues and migration reports
data/institutions/         canonical reviewed data, one file per domain
data/generated/institutions/ deterministic indexes and deployment joins
data/archive/institution-batches/ read-only legacy provenance
```

All non-identity canonical records have stable IDs and join to `institutions.json` through `institutionId`. Verification is dataset- and record-specific. A verified institution website does not verify programmes, admissions, fees, accreditation, rankings, placements or any other changing claim.

The completed migration preserves all 108 legacy batches, an immutable ID map, 288 explicit conflict resolutions with zero unresolved conflicts, and deep-equality parity with the protected pre-migration output. Runtime loaders and SEO generation now join canonical domain files directly; archived batches are not runtime inputs.

Current generated institution state:

- source rows: 1,645
- canonical curated identities: 1,558
- public records: 1,417
- internal-only records: 141
- duplicate source IDs merged: 85
- reviewed official-page enrichments: 45

Source rows may exceed canonical identities because later specialist and enrichment rows update existing canonical records. One canonical public identity must be preserved per institution.

## National AISHE identity, website and Phase 1 architecture

```text
AISHE Higher Education Institution Directory
↓
data/registry/aishe/search-index.json
↓
71,841 registry identities
↓
scripts/build-aishe-official-website-status.mjs
↓
data/staging/institutions/official-website-status-index.json
+ data/staging/institutions/official-website-verification-summary.json
↓
scripts/build-national-institution-enrichment-index.mjs
+ scripts/validate-national-institution-enrichment-index.mjs
↓
71,841 evidence-safe baseline rows
+ 144 deterministic deep-review shards
+ source, website, evidence, review and next-action states
↓
scripts/validate-phase1-institution-source.mjs
↓
exact count, unique code, website-status and curated-precedence validation
↓
scripts/build-phase1-institution-site.mjs
↓
_site/institutions/{category}/{aishe-code}/
+ national/category/state directory hubs
+ dedicated sitemap shards
↓
scripts/validate-phase1-institution-site.mjs
↓
validated production deployment artifact
```

Current national website-status counts:

- safe candidates: 61,302
- single-host candidates: 47,426
- shared-host candidates: 13,876
- missing values: 9,486
- quarantined unsafe or invalid values: 1,053

Phase 1 requires exactly 71,841 permanent identity pages at deployment:

- universities / university-level institutions: 1,420
- colleges: 53,615
- standalone institutions: 16,806

Phase 1 merge precedence is:

1. reviewed institution-owned and official-authority enrichment;
2. curated Scholyn canonical record;
3. professional-regulator or official directory identity record;
4. AISHE registry-only identity record.

Existing curated values are never erased or replaced by registry-only values. Exact AISHE-code matches are preferred; a unique exact normalized institution-name and state match is the fallback. The final national catalogue is sorted by normalized institution name, state, category and AISHE code.

An AISHE-listed URL is a verification candidate only. It must not be called a verified official institution website until identity, ownership, institution naming, location and page context are independently checked. Phase 1 pages may publish identity and website-status context, but they never independently publish current programmes, recognition, approvals, admissions, fees, scholarships, intake, seats, cut-offs, accreditation, rankings, placements, salaries or outcomes.

Where a clean reviewed Scholyn entity page already exists, the AISHE identity page yields canonical precedence to that curated page. Otherwise, the registry profile remains self-canonical and clearly labelled as identity-only.

## Institution enrichment standard

The national baseline contract in `data/national-institution-enrichment-policy.json` covers all 71,841 AISHE identities without changing the UI design. Baseline completion means identity, available registry metadata, provenance, website classification, evidence tier, review state, work shard and next action are recorded. The current ledger contains 32 exact AISHE-linked deep official-source-enriched records, 35 curated-reviewed records, 374 curated source-limited records, 60,874 website candidates pending ownership review and 10,526 registry-identity-only records. It does not mean that unverified programme, admission, fee or outcome facts have been inferred.

Reviewed institution packs may add only facts supported by current institution-owned or authority sources, including:

- official website and source labels
- current programme names or programme families
- admission routes and official prospectus links
- fee-source links without copying unreviewed numeric values
- scholarship sources
- accreditation, statutory-recognition or professional-approval sources
- facilities and contacts
- last-review and next-review dates

Do not publish estimated or inferred intake, seats, fees, cut-offs, rankings, placement rates, salaries, bonds, stipends or outcomes.

Current national official-page packs cover packs 1-25, ending with Indian Institute of Management Kashipur. Pack 25 preserves the existing `iim-kashipur` identity, exact AISHE match `U-1009`, institution-owned `iimkashipur.ac.in` evidence and runtime fallback through institute batch 46.

Active source exceptions:

- PCI approved-institution registry: central source remains unreliable; other current official sources only.
- AIIMS Rajkot: institution-owned website timed out during review.
- Delhi Pharmaceutical Sciences and Research University: complete institution-owned evidence package was unavailable.
- Cooch Behar Panchanan Barma University: current dedicated scholarship source was not located.
- Dr. Rajendra Prasad National Law University: current dedicated scholarship or student-aid source was not located.
- Dr. YSR Architecture and Fine Arts University: complete current institution-owned evidence package was not retrievable.
- Madhav University: complete current institution-owned evidence package was not reliably retrievable.
- Maharashtra National Law University Nagpur: institution-owned homepage retrieval fails with a Unicode decoding error; no secondary evidence was substituted.
- Indian Institute of Management Bodh Gaya: the institution-owned `/contact-us/` route resolved to unrelated spam content; no evidence was taken from that route.
- IIHMR University: fee links remain navigation rather than copied numeric claims; programme, scholarship and admission statements remain tied to reviewed official routes and current-cycle context.
- Indian Institute of Management Kashipur: fee pages remain navigation rather than copied numeric claims; scholarship and financial-assistance guidance remains programme- and cycle-specific, and rankings, placements, salaries and outcomes remain excluded.
- Scholarship and financial-aid guidance for reviewed institutions remains programme- and cycle-specific unless an official universal entitlement is explicitly published.
- Volatile admissions, intake, seats, numeric fees, cut-offs, rankings, placement rates, salaries and outcomes remain excluded unless current durable official evidence is deliberately reviewed for publication.

No aggregator or secondary profile may replace unavailable official evidence.

## Course data architecture

```text
explicit programme evidence in curated institutions
↓
scripts/build-course-candidate-registry.mjs
↓
data/course-candidates.json (internal only)
↓
editorial and official-source verification
↓
data/courses.json (approved public catalogue)
↓
approved course pages and sitemap URLs
```

Current course state:

- approved public courses: 0
- internal draft candidates: 211
- rejected generic or unsupported labels: 232
- priorities: P0 3, P1 9, P2 27, P3 172
- named-course candidates: 173
- degree-family candidates: 29
- combined degree-family candidates: 9
- candidate pages and sitemap entries: 0

The candidate registry expands when reviewed institutions add explicit programme evidence. This does not approve a course. Every candidate remains draft, non-indexable and publication-ineligible until eligibility, duration, curriculum, admissions, examinations, fees, institutions, outcomes, salary context, future scope, FAQs and review dates are complete.

## Content completeness and official-source rules

No thin reviewed institution, course, career or exam page should be published. The governing standard is `data/content-completeness-standard-weeks-1-4.json`.

Phase 1 registry identity pages are a separate controlled page type. They must contain complete identity fields, an explicit registry-only explanation, website-status context, official AISHE routing, decision safeguards, canonical handling and structured identity data. They must not imitate a fully enriched institution profile.

Preferred sources include AISHE, UGC, AICTE, NMC, BCI, PCI, INC, DCI, COA, NCTE, ICAR, NAAC, NBA, NIRF, official institution websites, admission portals, prospectuses, fee pages and counselling authorities.

- Regulators establish regulator evidence, not institution website ownership.
- Aggregators, social profiles, encyclopedias, generic email services, search pages and hosted-site platforms are not institution or regulator evidence.
- Shared domains require campus-level review.
- Current-cycle facts require dated review and must not be inferred from a homepage.
- Unavailable sources remain unresolved rather than being replaced by an aggregator.

## Build commands

```bash
npm run data:institutions:validate
npm run data:institutions:generate
npm run data:institutions:check
npm run data:universities
npm run data:aishe:websites
npm run data:phase1:validate
npm run data:courses:candidates
npm run seo:build
npm run seo:validate
npm run build
npm run production:build
```

`npm run build` validates AISHE, website status, institution data, duplicate identities, generated output, SEO, crawl access, public-page depth, site integrity, JavaScript and automated tests.

`npm run production:build` additionally assembles `_site`, generates all 71,841 Phase 1 identity pages and directory hubs, creates institution sitemap shards for indexable self-canonical pages, excludes noindex curated aliases from XML sitemaps, and validates every expected page path, hub canonical and sitemap total. The `_site` artifact is not committed to Git.

## Current development priority

1. Keep the 71,841-row evidence-safe enrichment ledger and Phase 1 deployment gates green.
2. Process the 144 deterministic review shards using current institution-owned and official-authority sources.
3. Verify the deployed national directory, representative pages, search routing and sitemap shards.
4. Continue national College Library website verification and official-page enrichment without UI redesign.
5. Complete residual professional-regulator and state-affiliation coverage.
6. Refine and verify internal course candidates without publishing incomplete pages.
7. Expand careers, exams, comparisons and authenticated workspaces under the same evidence and privacy standards.

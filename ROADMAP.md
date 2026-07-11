# Scholyn Roadmap

Last synchronized: 11 July 2026

## Current production snapshot

### Curated Scholyn institution master

- Institution source records: 1,612
- Unique institutions: 1,558
- Public institution records: 1,416
- Internal-only records: 142
- COA India undergraduate architecture identity coverage: 360 records, complete at source-limited level
- ABVMU Uttar Pradesh MBBS identity coverage: 60 records across medical packs 11 and 12, complete at source-limited level
- Official-page institution enrichment records completed: 12 across AIIMS packs 1-2 and national enrichment pack 1

### National College Library identity and website layer

- AISHE registry identities searchable: 71,841
- Universities / university-level entries: 1,420
- College entries: 53,615
- Standalone-institution entries: 16,806
- Every AISHE identity receives one deterministic website-status row on every protected build
- Safe AISHE-listed website candidates: 61,302
- Single-host candidates: 47,426
- Shared-host candidates: 13,876
- Missing website values: 9,486
- Unsafe or invalid values quarantined: 1,053
- Quarantined values include authority, aggregator, social, generic hosted-platform and invalid links
- AISHE-listed links are displayed as verification candidates, not as Scholyn-confirmed official websites
- Publication status: registry-only; no AISHE-only entity pages or sitemap URLs
- Search architecture: compact index, Web Worker, two-character minimum, 100-result cap

The AISHE count is intentionally separate from the curated Scholyn count. Registry identity coverage and an AISHE-listed website are not equivalent to programme, recognition, admission, fee, accreditation or outcome verification.

### Course Library foundation

- Approved public courses: 0
- Internal course candidates: 37
- Rejected generic or unsupported labels: 124
- Candidate priorities: P1 5, P2 8, P3 24
- Public candidate pages: 0
- Candidate sitemap entries: 0
- All five P1 candidates have internal evidence pack 1 files: MBBS, BSc (Hons) Nursing, PhD in Design, MDS and MSc Nursing
- Every candidate remains draft, non-indexable and publication-ineligible until the complete standard passes

### Platform and release controls

- AppDeploy access hub: deployed and QA-passed
- Canonical platform: `scholyn.in`
- Production browser-auth fallback: disabled
- Firebase writes: authenticated owner-scoped
- Rendered public-page depth gate: active
- Data, AISHE website, SEO, crawl, site, JavaScript and test release gates: active
- Generated-output synchronization includes the AISHE website status index and summary

## Priority order

1. Keep all data, website-status, duplicate-identity, generated-output, SEO, crawl, site, syntax and test release gates green.
2. Enrich the College, University and Institute Library in repeatable official-page batches, prioritising exact AISHE matches and records linked from career, exam and course pathways.
3. Verify institution-owned websites for the national AISHE registry and quarantine shared, missing, authority, aggregator, social, hosted-platform and invalid links.
4. Complete residual regulator and specialised-institution coverage where AISHE identity data alone is insufficient.
5. Complete Career Library and Exam Library quality expansion and connect them to verified institutions.
6. Complete unresolved Course Library evidence and publish only fully verified course pages.
7. Build comparison tools from approved entities only.
8. Complete Firebase profiles, phone verification and role-based student, school and counsellor workspaces.
9. Add psychometric assessment, recommendations and payments only after evidence, privacy and quality controls are ready.

## Sprint 1 — Foundation and Homepage

Status: In progress; production foundation exists, final UX quality pass pending.

Completed:

- Public career, exam and institution entry points
- Responsive foundation and access model
- SEO generation foundation
- GitHub Pages/Firebase-ready static hosting configuration
- AppDeploy mobile-first access hub

Pending:

- Final homepage component audit
- Mobile spacing and navigation consistency
- Accessibility and performance pass
- Remove stale or duplicated public sections

## Sprint 2 — Career Library

Status: In progress.

Completed foundation:

- JSON-backed career categories and profiles
- Public career discovery routes
- Career-source filtering that excludes institution, exam, question, course and domain-index files
- Rendered visible-word depth validation
- SEO page generation controls

Pending:

- Complete domain/category coverage
- Related-career graph
- Career-to-course, exam and verified-institution links
- Career Planning Guides under login-required access
- Editorial depth, source and freshness review for every public profile

## Sprint 3 — Career Detail Pages

Status: Quality expansion pending.

Required sections:

- Overview, eligibility, subjects and pathway
- Degrees, entrance exams and specialisations
- Skills, work environment and employers
- Salary context with date/source boundaries
- Future scope, AI impact and alternatives
- FAQs, related careers and primary sources
- Visible last-reviewed and next-review controls

## Sprint 4 — Exam Library

Status: Quality expansion pending.

Required work:

- Current eligibility, dates, application and official notices
- Syllabus, pattern, fees and preparation guidance
- Cut-offs, counselling and participating institutions
- Common mistakes, alternatives and FAQs
- Recurring freshness workflow for time-sensitive facts

## Sprint 5 — College, University and Institute Directory

Status: Primary active workstream; national identity search is active and official-page enrichment is running in reviewed batches.

Completed:

- Master generation from institution override sources
- 1,558 unique curated institution records in the current verified build
- Major national institute groups and large university packs
- COA India undergraduate identity registry complete at 360 records
- ABVMU Uttar Pradesh MBBS identity registry complete at 60 records
- BCI law packs 1-3 and NMC medical packs 1-12
- Canonical migration controls for duplicate public identities
- Institution title deduplication at loader level
- Official-source and regulator-link transparency
- Compact AISHE search for 71,841 official directory identities
- Off-main-thread AISHE parsing and search with capped results
- No AISHE-only SEO pages or sitemap publication
- Reproducible AISHE refresh and compact-manifest promotion workflow
- Exact-match AISHE-to-curated enrichment queue
- National AISHE website-status generation and validation for all 71,841 identities
- Safe browser treatment for 61,302 AISHE-listed website candidates
- Quarantine of 1,053 authority, aggregator, social, hosted-platform or invalid values
- Eight AIIMS profiles enriched from current institute and admission-route sources
- National official-page enrichment pack 1 for SPA Bhopal, Ahmedabad University, Ashoka University and AIIMS Mangalagiri
- Runtime institution-detail fallback through institute batch 22

Active execution queue:

- Verify 47,426 single-host AISHE website candidates in priority batches
- Resolve 13,876 shared-host candidates at campus and affiliating-university level
- Find institution-owned pages for 9,486 identities with missing links
- Repair or replace 406 invalid URL values through official-source review
- Continue exact-match AISHE-to-curated official-page enrichment
- Residual public state, private and deemed-to-be universities
- Remaining NMC/state medical coverage outside completed ABVMU scope
- INC nursing, NCTE teacher education and BCI law pack 4
- AICTE technical institutions by state
- PCI pharmacy identities and details through retrievable official PCI or institution sources only
- State-wise affiliated-college enrichment and university-affiliation verification
- Institution-level programmes, admissions, fees, scholarships, accreditation, facilities, contacts and outcome evidence
- Search-performance measurement on low-memory mobile devices after public deployment

## Sprint 6 — Course Library

Status: Foundation merged; all P1 evidence-pack foundations are active; public catalogue remains intentionally empty pending complete verification.

Completed foundation:

- Separate approved public catalogue at `data/courses.json`
- Generated internal candidate registry at `data/course-candidates.json`
- Operations summary at `data/course-candidate-summary.json`
- 37 evidence-backed internal candidates derived from explicit institution programme fields
- Generic and unsupported label rejection
- Draft, noindex and publication-ineligible controls for every candidate
- Zero candidate entity pages and zero candidate sitemap entries
- Candidate generation, validation, deterministic output and regression tests in protected builds
- Evidence pack 1 foundations for MBBS, BSc (Hons) Nursing, PhD in Design, MDS and MSc Nursing

Active execution queue:

- Complete current regulator, eligibility, duration, curriculum, admission, fee, intake and institution-offering evidence
- Split degree families into clear course/specialisation records where required
- Add permanent course URLs only after approval
- Link current entrance exams and verified institutions offering each course
- Add career options, salary context, future scope and FAQs with source/date boundaries
- Build the career-course-exam-institution relationship graph

## Sprint 7 — Student Workspace

Status: Pending production implementation.

Required work:

- Student profile, class, subjects and associated school
- Saved careers, exams, courses and institutions
- Notes and personalised planning
- Counsellor guidance requests and history
- Consent, privacy and data export controls

## Sprint 8 — School Dashboard

Status: Pending production implementation.

Required work:

- School profile and verified staff roles
- Counsellor accounts and linked student list
- Permissions, analytics and activity history
- Clear ownership and data-isolation controls

## Sprint 9 — School Counsellor Workspace

Status: Pending production implementation.

Required work:

- Counsellor profile and school association
- Student caseload, notes and guidance history
- Career-roadmap support and recommendation records
- Audit trail and role-based privacy controls

## Sprint 10 — Authentication and Firebase

Status: In progress; core production fail-closed and owner-isolation controls merged.

Completed security controls:

- Production authentication fails closed when Firebase is unavailable
- Local fallback limited to localhost interface testing
- Legacy plaintext password, hash and salt fields purged from local test storage
- Passwords and credential fields excluded from saved sessions
- Self-service admin creation and browser role mutation blocked
- Dashboard stores, counsellor requests, sessions and authenticated records owner-scoped

Pending production gates:

- Student, school and school-counsellor registration/login UX completion
- Phone verification and verified email where required
- Required school fields and profile completion
- Firestore collection indexes and operational monitoring
- End-to-end Firebase testing across desktop and mobile
- Account recovery, export and deletion workflows

## Sprint 11 — SEO and AI Discovery

Status: In progress; automated release system active.

Completed:

- Clean entity URL generation
- Sitemap, canonical, crawl and structured-data controls
- Source-limited/noindex publication rules
- Separate named release gates for data, AISHE websites, SEO, crawl, site, syntax and tests
- Generated-output synchronization workflow
- Operations reports for freshness, internal links and indexing priority
- Rendered visible-word depth validation for public career, exam and institution pages
- Explicit rule preventing AISHE registry identities from entering entity pages or sitemaps
- Explicit rule preventing internal course candidates and evidence packs from entering public pages or sitemaps

Pending:

- Search Console data ingestion and weekly review
- Orphan-page and weak-intent remediation
- Approved course, question and comparison URL generation
- Freshness review of time-sensitive exam and admission content
- Structured-data expansion and rendered-page quality monitoring

## Sprint 12 — Comparison and Recommendation Tools

Status: Pending.

Required work:

- Career comparison
- Exam comparison
- Course comparison
- College/university comparison
- Explainable recommendation flow
- Exam calendar and saved alerts

## Sprint 13 — Psychometric Assessment

Status: Research and validation pending.

Required gates:

- Valid construct framework and age-appropriate item design
- Reliability, validity and bias testing
- Transparent scoring and interpretation
- Student and counsellor reports
- Privacy, consent and safe-use language
- No deterministic career claims

## Sprint 14 — Payments

Status: Future.

Scope:

- Paid counselling
- Paid assessment where validated
- School service pricing
- Payment gateway, refunds and invoices
- Payment data separated from sensitive counselling data

## Continuous quality rules

- Use primary official sources for institution identity, programmes, approvals, admissions, dates and fees.
- Treat an AISHE-listed website as a verification candidate until institution ownership is independently confirmed.
- Never expose authority, aggregator, social or generic hosted-platform links as institution-owned evidence.
- Never use an aggregator as regulator or institution evidence.
- Never publish volatile claims without a dated source and review policy.
- Preserve one canonical public identity per curated institution.
- Keep registry-only identities separate from curated and enriched profiles.
- Merge only after all required release gates pass.
- Keep `README.md`, `PROJECT_CONTEXT.md`, `ROADMAP.md`, `CHANGELOG.md` and ingestion audits synchronized with `main`.

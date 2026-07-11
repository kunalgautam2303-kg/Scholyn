# Scholyn Roadmap

Last synchronized: 11 July 2026

## Current production snapshot

### Curated Scholyn institution master

- Institution source records: 1,600
- Unique institutions: 1,558
- Public institution records: 1,416
- Internal-only records: 142
- COA India undergraduate architecture identity coverage: 360 records, complete at source-limited level
- ABVMU Uttar Pradesh MBBS identity coverage: 60 records across medical packs 11 and 12, complete at source-limited level

### Separate national identity registry

- AISHE registry identities searchable: 71,841
- Universities / university-level entries: 1,420
- College entries: 53,615
- Standalone-institution entries: 16,806
- Publication status: registry-only; no AISHE-only entity pages or sitemap URLs
- Search architecture: compact index, Web Worker, two-character minimum, 100-result cap

The AISHE count is intentionally separate from the curated Scholyn count. Registry identity coverage is not equivalent to programme, recognition, admission, fee or outcome verification.

### Course Library foundation

- Approved public courses: 0
- Internal course candidates: 37
- Rejected generic or unsupported labels: 124
- Candidate priorities: P1 5, P2 8, P3 24
- Public candidate pages: 0
- Candidate sitemap entries: 0
- All five P1 candidates now have internal official-source evidence pack 1 files: MBBS, BSc (Hons) Nursing, PhD in Design, MDS and MSc Nursing
- Every P1 pack records unresolved fields and remains draft, non-indexable and publication-ineligible
- Publication status: every candidate remains draft, non-indexable and ineligible until the complete official-source and content standard passes

### Platform and release controls

- AppDeploy access hub: deployed and QA-passed
- Canonical platform: `scholyn.in`
- Production browser-auth fallback: disabled
- Firebase writes: authenticated owner-scoped
- Rendered public-page depth gate: active
- Data, SEO, crawl, site, JavaScript and test release gates: active
- Course candidate generation and validation: active in the production SEO build

## Priority order

1. Keep all data, AISHE, course-candidate, SEO, crawl, site, syntax and test release gates green.
2. Complete unresolved official-source and editorial fields for the five P1 course candidates without publishing thin pages.
3. Convert high-value registry identities into enriched curated records using current official sources.
4. Complete residual regulator and specialised-university coverage where AISHE alone is insufficient.
5. Complete Career Library and Exam Library quality expansion.
6. Build verified Course Library pages and comparison pages.
7. Complete Firebase profiles, phone verification and role-based workspaces.
8. Build student, school and school-counsellor workflows.
9. Add psychometric assessment, recommendation and payment systems only after evidence, privacy and quality controls are ready.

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
- Remove any stale or duplicated public sections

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
- Career-to-course, exam and institution links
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

Status: In progress; national identity search is active and curated enrichment remains the major workstream.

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
- Separate compact AISHE search for 71,841 official directory identities
- Off-main-thread AISHE parsing and search with capped results
- No AISHE-only SEO pages or sitemap publication
- Reproducible AISHE refresh and compact-manifest promotion workflow
- Exact-match AISHE-to-curated enrichment queue
- Eight AIIMS profiles enriched from current institute and admission-route sources

Pending:

- Enrich high-value AISHE identities into curated Scholyn records through exact identity review
- Residual public state, private and deemed-to-be universities
- Remaining NMC/state medical coverage outside completed ABVMU scope
- INC nursing, NCTE teacher education and BCI law pack 4
- AICTE technical institutions by state
- PCI pharmacy only after official source access is restored
- State-wise affiliated-college enrichment and university-affiliation verification
- Institution-level programme, admission, fee, scholarship, accreditation and outcome enrichment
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
- MBBS official-source evidence pack 1 with NTA, MCC and AIIMS authority context
- BSc (Hons) Nursing official-source evidence pack 1 with AIIMS and MCC context plus institute-owned candidate sources
- PhD in Design official-source evidence pack 1 with four retrievable institute-owned programme sources and a documented IIT Delhi source-access exception
- MDS official-source evidence pack 1 with NBEMS, MCC, National Dental Commission and AIIMS scope boundaries
- MSc Nursing official-source evidence pack 1 with AIIMS examination and institute-owned source context
- Regression-locked publication boundaries for all five P1 candidates

Next publication work:

- Complete unresolved MBBS fields: current NMC curriculum/regulation source, eligibility, duration, curriculum, current-cycle counselling details, official fees, final institution verification, outcomes, salary context, future scope and FAQs
- Complete unresolved BSc (Hons) Nursing fields: applicable regulator source, eligibility, duration, curriculum, current entrance and counselling details, fees, intake, final institution verification, outcomes, salary context, future scope and FAQs
- Complete PhD in Design cross-institution eligibility, duration, curriculum, current admissions, entrance requirements, fees, final institution verification, outcomes and FAQs; restore IIT Delhi official-source access
- Complete MDS speciality structure, applicable eligibility and admission route, current exam/counselling details, regulations, duration, curriculum, fees, intake, final institution verification, outcomes and FAQs
- Complete MSc Nursing speciality structure, regulator source, eligibility, duration, curriculum, current exam/allocation process, fees, intake, final institution verification, outcomes and FAQs
- Split degree families into clear course/specialisation records where required
- Add permanent course URLs only after approval
- Link current entrance exams and verified institutions offering each course
- Add official fee context without estimates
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
- Separate named release gates for data, SEO, crawl, site, syntax and tests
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

- Use primary official sources for approvals, admissions, dates and fees.
- Never use an aggregator as regulator evidence.
- Never publish volatile claims without a dated source and review policy.
- Preserve one canonical public identity per curated institution.
- Keep registry-only identities separate from curated/enriched profiles.
- Merge only after all required release gates pass.
- Keep `README.md`, `PROJECT_CONTEXT.md`, `ROADMAP.md`, `CHANGELOG.md` and ingestion audits synchronized with `main`.

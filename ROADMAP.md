# Scholyn Roadmap

Last synchronized: 10 July 2026

## Current production snapshot

- Institution source records: 1,600
- Unique institutions: 1,558
- Public institution records: 1,416
- Internal-only records: 142
- COA India undergraduate architecture identity coverage: 360 records, complete at source-limited level
- ABVMU Uttar Pradesh MBBS identity coverage: 60 records across medical packs 11 and 12, complete at source-limited level
- AppDeploy access hub: deployed and QA-passed
- Canonical platform: `scholyn.in`

## Priority order

1. Keep all data, SEO, crawl, site, syntax and test release gates green.
2. Complete official-source university and professional-college registry coverage.
3. Enrich public records with official programmes, admissions, fees, scholarships, accreditation and review dates.
4. Complete Career Library and Exam Library quality expansion.
5. Build Course Library and comparison pages.
6. Complete Firebase authentication, profiles and role-based workspaces.
7. Build student, school and school-counsellor workflows.
8. Add psychometric assessment, recommendation and payment systems only after evidence, privacy and quality controls are ready.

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

Status: In progress; strongest current data workstream.

Completed:

- Master generation from institution override sources
- 1,558 unique institution records in the current verified build
- Major national institute groups and large university packs
- COA India undergraduate identity registry complete at 360 records
- ABVMU Uttar Pradesh MBBS identity registry complete at 60 records
- BCI law packs 1-3 and NMC medical packs 1-12
- Canonical migration controls for duplicate public identities
- Official-source labels and source-limited publication safeguards

Pending:

- Residual public state, private and deemed-to-be universities
- Remaining NMC/state medical coverage outside completed ABVMU scope
- INC nursing, NCTE teacher education and BCI law pack 4
- AICTE technical institutions by state
- PCI pharmacy only after official source access is restored
- State-wise affiliated colleges
- Institution-level programme, admission, fee, scholarship, accreditation and outcome enrichment

## Sprint 6 — Course Library

Status: Pending.

Required work:

- Permanent course URLs and structured course records
- Eligibility, duration, subjects and admission process
- Entrance exams and institutions offering the course
- Fees with official sources
- Career options, salary context, future scope and FAQs
- Career-course-exam-institution relationship graph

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

Status: In progress.

Pending production gates:

- Student, school and school-counsellor registration/login
- Phone verification and verified email where required
- Required school fields and profile completion
- Firestore collection clarity and indexes
- Owner-only updates and immutable role controls
- Removal of production trust in browser-only session fallbacks
- End-to-end testing across desktop and mobile

## Sprint 11 — SEO and AI Discovery

Status: In progress; automated release system active.

Completed:

- Clean entity URL generation
- Sitemap, canonical, crawl and structured-data controls
- Source-limited/noindex publication rules
- Separate named release gates for data, SEO, crawl, site, syntax and tests
- Generated-output synchronization workflow
- Operations reports for freshness, internal links and indexing priority

Pending:

- Search Console data ingestion and weekly review
- Orphan-page and weak-intent remediation
- Complete course, question and comparison URL generation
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
- Preserve one canonical public identity per institution.
- Merge only after all required release gates pass.
- Keep `README.md`, `PROJECT_CONTEXT.md`, `ROADMAP.md`, `CHANGELOG.md` and ingestion audits synchronized with `main`.

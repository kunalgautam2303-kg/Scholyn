# Scholyn Roadmap

Last synchronized: 11 July 2026

## Current production snapshot

### Curated Scholyn institution master

- Institution source records: 1,629
- Unique institutions: 1,558
- Public institution records: 1,416
- Internal-only records: 142
- Duplicate source IDs merged into canonical identities: 69
- Official-page institution enrichment records completed: 29 across AIIMS packs 1-2 and national enrichment packs 1-9
- Latest national pack: Dhanalakshmi Srinivasan University
- COA India undergraduate architecture identity coverage: 360 source-limited records
- ABVMU Uttar Pradesh MBBS identity coverage: 60 source-limited records

### National College Library identity and website layer

- AISHE registry identities searchable: 71,841
- Universities / university-level entries: 1,420
- College entries: 53,615
- Standalone-institution entries: 16,806
- Safe AISHE-listed website candidates: 61,302
- Single-host candidates: 47,426
- Shared-host candidates: 13,876
- Missing website values: 9,486
- Unsafe or invalid values quarantined: 1,053
- Every AISHE identity receives one deterministic website-status row
- AISHE-listed links remain verification candidates until institution ownership is independently confirmed
- AISHE-only entity pages: 0
- AISHE-only sitemap entries: 0

Registry identity coverage and an AISHE-listed website are not equivalent to current programme, recognition, admission, fee, accreditation or outcome verification.

### Course Library foundation

- Approved public courses: 0
- Internal course candidates: 140
- Rejected generic or unsupported labels: 182
- Candidate priorities: P0 2, P1 10, P2 22, P3 106
- Named-course candidates: 114
- Degree-family candidates: 19
- Combined degree-family candidates: 7
- Public candidate pages: 0
- Candidate sitemap entries: 0
- MBBS candidate evidence: 11 verified institution websites
- All candidates remain draft, non-indexable and publication-ineligible

### Platform and release controls

- AppDeploy access hub: deployed and QA-passed at the last validated snapshot
- Canonical platform: `scholyn.in`
- Production browser-auth fallback: disabled
- Firebase writes: authenticated owner-scoped
- Data, AISHE website, duplicate-identity, generated-output, SEO, crawl, site, JavaScript and automated-test gates: active

## Priority order

1. Keep every protected release gate green.
2. Enrich the College, University and Institute Library in repeatable official-page batches.
3. Verify 47,426 single-host website candidates and resolve 13,876 shared-host candidates.
4. Find institution-owned pages for 9,486 identities with missing AISHE websites and repair invalid links.
5. Continue regulator and specialised-institution coverage using current official sources.
6. Expand Career and Exam libraries and connect them to verified institutions.
7. Refine the 140 internal course candidates and publish only complete approved courses.
8. Build comparison tools from approved entities only.
9. Complete Firebase profiles and role-based student, school and counsellor workspaces.
10. Add psychometric assessment and payments only after evidence, privacy and quality controls are ready.

## Sprint 1 — Foundation and Homepage

Status: In progress.

Completed:

- Public career, exam and institution entry points
- Responsive access foundation
- SEO generation foundation
- GitHub Pages and Firebase-ready static hosting
- AppDeploy mobile-first access hub

Active work:

- Homepage component audit
- Mobile navigation and spacing consistency
- Accessibility and performance pass
- Removal of stale or duplicated public sections

## Sprint 2 — Career Library

Status: In progress.

Completed foundation:

- JSON-backed career categories and profiles
- Public career discovery routes
- Career-source purity validation
- Rendered visible-word depth validation
- SEO page generation controls

Active work:

- Complete domain and category coverage
- Related-career graph
- Career-to-course, exam and institution links
- Login-required Career Planning Guides
- Source and freshness review for every public profile

## Sprint 3 — Career Detail Pages

Status: Quality expansion pending.

Required sections include overview, eligibility, subjects, pathway, degrees, exams, specialisations, skills, work environment, employers, salary context, future scope, AI impact, alternatives, FAQs, related careers, sources and review dates.

## Sprint 4 — Exam Library

Status: Quality expansion pending.

Active work includes current eligibility, dates, application notices, syllabus, pattern, fees, preparation, cut-offs, counselling, participating institutions, mistakes, FAQs and recurring freshness checks.

## Sprint 5 — College, University and Institute Directory

Status: Primary active workstream.

Completed:

- 71,841-row national AISHE identity search
- 71,841-row deterministic website-status layer
- 1,558 canonical curated institutions
- 29 reviewed official-page institution enrichments
- Exact-match AISHE-to-curated enrichment queue
- Safe worker-powered national search
- Duplicate public-identity controls
- Institution-owned source transparency
- Runtime detail fallback through institute batch 30
- National official-page pack 1: SPA Bhopal, Ahmedabad University, Ashoka University, AIIMS Mangalagiri
- National official-page pack 2: Adichunchanagiri University, AIIMS Madurai, ASBM University, Atal Medical and Research University
- National official-page pack 3: Assam Science and Technology University, ATLAS SkillTech University, Bikash Bharati Law College
- National official-page pack 4: BML Munjal University
- National official-page pack 5: Cotton University and Damodaram Sanjivayya National Law University
- National official-page pack 6: Delhi Technological University and Dayananda Sagar University
- National official-page pack 7: Binod Bihari Mahto Koyalanchal University and Cluster University Srinagar
- National official-page pack 8: Dharmashastra National Law University and Dr. B. R. Ambedkar National Law University
- National official-page pack 9: Dhanalakshmi Srinivasan University

Source exceptions:

- AIIMS Rajkot remains deferred because its institution-owned website timed out during review; no aggregator or secondary source was substituted.
- Delhi Pharmaceutical Sciences and Research University remains deferred because a complete retrievable institution-owned evidence package was not available during review; no secondary source was substituted.
- Cooch Behar Panchanan Barma University remains deferred because a current dedicated scholarship source was not located on its official site; no inferred or secondary scholarship claim was substituted.
- Dr. Rajendra Prasad National Law University remains deferred because a current dedicated scholarship or student-aid source was not located on its official site; no inferred or secondary support claim was substituted.

Active execution queue:

- Verify highest-priority single-host AISHE candidates
- Resolve shared domains at institution, campus and affiliating-university level
- Find official pages for missing or invalid AISHE values
- Continue exact-match P0 and P1 institution enrichment
- Residual state, private and deemed-to-be universities
- Remaining NMC and state medical coverage
- INC nursing, NCTE teacher education and BCI law pack 4
- AICTE technical institutions by state
- PCI pharmacy through retrievable official authority or institution sources
- State-wise affiliated-college and affiliation verification
- Programmes, admissions, fee sources, scholarships, accreditation, facilities, contacts and outcome evidence

## Sprint 6 — Course Library

Status: Internal evidence foundation active; public catalogue intentionally empty.

Completed:

- Approved public catalogue separated from internal candidates
- 140 generated internal candidates from explicit institution programme evidence
- Generic-label rejection and specificity classification
- Draft, noindex and publication-ineligible controls
- Zero candidate pages and sitemap entries
- P1 evidence packs for MBBS, BSc (Hons) Nursing, PhD in Design, MDS and MSc Nursing

Active execution queue:

- Consolidate duplicate or overlapping qualification labels
- Split combined degree families where necessary
- Complete regulator, eligibility, duration, curriculum, admission, fee and institution-offering evidence
- Add career outcomes, salary context, future scope and FAQs with dated sources
- Publish permanent course URLs only after full approval

## Sprint 7 — Student Workspace

Status: Pending production implementation.

Scope: student profile, class, subjects, associated school, saved entities, notes, planning, guidance history, consent, privacy and data export.

## Sprint 8 — School Dashboard

Status: Pending production implementation.

Scope: verified school profile, staff roles, counsellor accounts, linked students, permissions, analytics, activity history and data isolation.

## Sprint 9 — School Counsellor Workspace

Status: Pending production implementation.

Scope: counsellor profile, school association, student caseload, notes, guidance history, career roadmaps, recommendation records, audit trail and privacy controls.

## Sprint 10 — Authentication and Firebase

Status: In progress.

Completed:

- Production authentication fails closed without Firebase
- Local fallback restricted to localhost testing
- Credential fields removed from sessions and browser records
- Self-service admin creation and role mutation blocked
- Authenticated records and dashboard stores owner-scoped

Active work:

- Student, school and counsellor registration UX
- Phone and email verification where required
- School profile completion rules
- Firestore indexes and monitoring
- Desktop and mobile end-to-end testing
- Recovery, export and deletion workflows

## Sprint 11 — SEO and AI Discovery

Status: In progress; automated release system active.

Completed:

- Clean entity URLs
- Sitemap, canonical, crawl and structured-data controls
- Source-limited and noindex publication rules
- Generated-output synchronization
- Freshness, link and indexing operations reports
- Rendered public-page depth validation
- Registry and course-candidate sitemap exclusion

Active work:

- Search Console data ingestion
- Orphan-page and weak-intent remediation
- Approved course, question and comparison URL generation
- Time-sensitive exam and admission freshness review
- Structured-data expansion and rendered-page monitoring

## Sprint 12 — Comparison and Recommendation Tools

Status: Pending.

Scope: career, exam, course and institution comparison; explainable recommendations; exam calendar and saved alerts.

## Sprint 13 — Psychometric Assessment

Status: Research and validation pending.

Required gates: construct framework, reliability, validity, bias testing, transparent scoring, student and counsellor reports, privacy, consent and non-deterministic interpretation.

## Sprint 14 — Payments

Status: Future.

Scope: paid counselling, validated assessments, school service pricing, payment gateway, refunds, invoices and separation from sensitive counselling data.

## Continuous quality rules

- Use primary official sources for institution identity, programmes, approvals, admissions, dates and fees.
- Treat AISHE-listed websites as candidates until ownership is independently confirmed.
- Never expose authority, aggregator, social or hosted-platform links as institution-owned evidence.
- Never publish volatile claims without a dated source and review policy.
- Preserve one canonical public identity per institution.
- Keep registry-only identities separate from curated profiles.
- Keep course candidates internal until the complete publication standard passes.
- Merge only after every required release gate passes.
- Keep `README.md`, `PROJECT_CONTEXT.md`, `ROADMAP.md`, `CHANGELOG.md`, audits, counts and ingestion backlog synchronized with `main`.

# Scholyn Roadmap

Last synchronized: 13 July 2026

## Current production candidate snapshot

### Curated Scholyn institution master

- Institution source records: 1,644
- Unique institutions: 1,558
- Public institution records: 1,417
- Internal-only records: 141
- Duplicate source IDs merged into canonical identities: 84
- Official-page institution enrichment records completed: 44 across AIIMS packs 1-2 and national enrichment packs 1-24
- Latest national pack: IIHMR University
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
- AISHE-only entity pages: 0
- AISHE-only sitemap entries: 0

Registry identity coverage and an AISHE-listed website are not equivalent to current programme, recognition, admission, fee, accreditation or outcome verification.

### Course Library foundation

- Approved public courses: 0
- Internal course candidates: 206
- Rejected generic or unsupported labels: 232
- Candidate priorities: P0 3, P1 9, P2 26, P3 168
- Named-course candidates: 170
- Degree-family candidates: 27
- Combined degree-family candidates: 9
- Public candidate pages: 0
- Candidate sitemap entries: 0
- All candidates remain draft, non-indexable and publication-ineligible

### Platform and release controls

- AppDeploy access hub: deployed and QA-passed at the last validated snapshot
- Canonical platform: `scholyn.in`
- Production browser-auth fallback: disabled
- Firebase writes: authenticated owner-scoped
- Data, AISHE website, duplicate-identity, generated-output, SEO, crawl, site, JavaScript and automated-test gates: active

## Priority order

1. Keep every protected release gate green on the final unchanged head.
2. Enrich the College, University and Institute Library in repeatable official-page batches.
3. Verify 47,426 single-host website candidates and resolve 13,876 shared-host candidates.
4. Find institution-owned pages for 9,486 identities with missing AISHE websites and repair invalid links.
5. Continue regulator and specialised-institution coverage using current official sources.
6. Expand Career and Exam libraries and connect them to verified institutions.
7. Refine the 206 internal course candidates and publish only complete approved courses.
8. Build comparison tools from approved entities only.
9. Complete Firebase profiles and role-based student, school and counsellor workspaces.
10. Add psychometric assessment and payments only after evidence, privacy and quality controls are ready.

## College, University and Institute Directory

Status: Primary active workstream.

Completed:

- 71,841-row national AISHE identity search
- 71,841-row deterministic website-status layer
- 1,558 canonical curated institutions
- 44 reviewed official-page institution enrichments
- Exact-match AISHE-to-curated enrichment queue
- Safe worker-powered national search
- Duplicate public-identity controls
- Institution-owned source transparency
- Runtime detail fallback through institute batch 45
- National packs 1-23 as recorded in `data/india-institution-ingestion-backlog.json`
- National pack 24: IIHMR University

Active source exceptions:

- PCI approved-institution registry: central source remains unreliable; use other current official sources only.
- AIIMS Rajkot: institution-owned website timed out during review.
- Delhi Pharmaceutical Sciences and Research University: complete institution-owned evidence package was not retrievable.
- Cooch Behar Panchanan Barma University: current dedicated scholarship source was not located.
- Dr. Rajendra Prasad National Law University: current dedicated scholarship or student-aid source was not located.
- Dr. YSR Architecture and Fine Arts University: complete current institution-owned evidence package was not retrievable.
- Madhav University: complete current institution-owned evidence package was not reliably retrievable.
- Maharashtra National Law University Nagpur: institution-owned homepage retrieval currently fails with a Unicode decoding error; no secondary source was substituted.
- Gujarat Biotechnology University: general scholarship evidence remains source-limited to institution-published fellowship and support routes.
- Gujarat Maritime University: no dedicated current scholarship-entitlement page was located; no entitlement is inferred.
- Gati Shakti Vishwavidyalaya and LNCT University: volatile placement, ranking, offer, salary and outcome claims remain excluded.
- Guru Gobind Singh Indraprastha University, Himachal Pradesh National Law University, Indian Institute of Management Ahmedabad and Mahatma Gandhi University Nalgonda: volatile numeric or outcome claims remain excluded.
- Indian Institute of Management Bangalore: programme-specific financial-aid guidance is retained without implying universal entitlement; current ranking and placement material is excluded from the durable record.
- Indian Institute of Management Amritsar: institution-owned scholarship and financial-assistance guidance is retained without implying universal entitlement; intake, seats, numeric fees, cut-offs, rankings, placement rates, salaries and outcomes remain excluded.
- Indian Institute of Management Indore: official ranking and career-outcome material remains excluded; fee links are retained as source navigation without copying numeric values, and scholarship or accreditation claims remain programme- and cycle-specific.
- IIHMR University: fee routes are retained as navigation rather than copied numeric values; programme, scholarship and admission claims remain source- and cycle-specific, and unsupported placement or outcome claims remain excluded.
- Indian Institute of Management Bodh Gaya: the institution-controlled main site remains available, but the `/contact-us/` route resolved to unrelated spam content during review; no evidence was taken from that compromised route.

No aggregator or secondary profile may replace an unavailable institution or regulator source.

Active execution queue:

- Continue exact-match P0 and P1 institution enrichment.
- Retry Maharashtra National Law University Nagpur only when its complete institution-owned evidence package is retrievable.
- Continue with the next evidence-complete single-host candidate after IIHMR University.
- Recheck deferred institutions only when complete current institution-owned evidence packages are retrievable.
- Verify highest-priority single-host AISHE candidates.
- Resolve shared domains at institution, campus and affiliating-university level.
- Find official pages for missing or invalid AISHE values.
- Continue residual state, private and deemed-to-be universities.
- Continue remaining NMC and state medical coverage.
- Continue INC nursing, NCTE teacher education, BCI law and AICTE technical institutions by state.
- Continue PCI pharmacy only through retrievable official authority or institution sources.
- Verify state-wise affiliated colleges and university affiliation.

## Course Library

Status: Internal evidence foundation active; public catalogue intentionally empty.

Completed:

- Approved public catalogue separated from internal candidates.
- 206 generated internal candidates from explicit institution programme evidence.
- Generic-label rejection and specificity classification.
- Draft, noindex and publication-ineligible controls.
- Zero candidate pages and sitemap entries.

Active execution queue:

- Consolidate duplicate or overlapping qualification labels.
- Split combined degree families where necessary.
- Complete regulator, eligibility, duration, curriculum, admission, fee and institution-offering evidence.
- Add career outcomes, salary context, future scope and FAQs with dated sources.
- Publish permanent course URLs only after full approval.

## Other product workstreams

Career, Exam, Student Workspace, School Dashboard, School Counsellor Workspace, Authentication, SEO/AI Discovery, Comparison and Psychometric Assessment remain active or pending under the same evidence, privacy, accessibility and release standards. College Library enrichment remains the primary workstream until national official-source coverage is materially deeper.
# Scholyn Roadmap

Last synchronized: 28 July 2026

## Current production candidate snapshot

### Curated Scholyn institution master

- Institution source records: 1,645
- Unique institutions: 1,558
- Public institution records: 1,417
- Internal-only records: 141
- Duplicate source IDs merged into canonical identities: 85
- Official-page institution enrichment records completed: 45 across AIIMS packs 1-2 and national enrichment packs 1-25
- Latest national pack: Indian Institute of Management Kashipur
- COA India undergraduate architecture identity coverage: 360 source-limited records
- ABVMU Uttar Pradesh MBBS identity coverage: 60 source-limited records

### National College Library identity, website and Phase 1 page layer

- AISHE registry identities: 71,841
- Universities / university-level entries: 1,420
- College entries: 53,615
- Standalone-institution entries: 16,806
- Safe AISHE-listed website candidates: 61,302
- Single-host candidates: 47,426
- Shared-host candidates: 13,876
- Missing website values: 9,486
- Unsafe or invalid values quarantined: 1,053
- Every AISHE identity receives one deterministic website-status row
- Nationwide evidence-safe enrichment ledger: 71,841 of 71,841 identities
- Deterministic deep-review work allocation: 144 shards of at most 500 identities
- Exact AISHE-linked deep official-source-enriched records: 32
- Curated-reviewed records: 35
- Curated source-limited records: 374
- Website candidates pending ownership review: 60,874
- Registry-identity-only records: 10,526
- Deep official-source review remaining: 71,809
- Every ledger row records source traceability, website state, evidence tier, review state and next action
- Phase 1 clean institution identity pages required at deployment: 71,841
- Phase 1 page URL pattern: `/institutions/{category}/{aishe-code}/`
- National, category and state directory hubs: generated and paginated at deployment
- Institution sitemap shards: generated at deployment with a 25,000-URL maximum per shard; only indexable self-canonical profiles and hubs are included
- Existing curated and reviewed records retain canonical and content precedence
- Canonical per-domain source migration: complete with separate registry, staging, generated and archive layers
- Legacy migration parity: 108 batches, 288 explicit conflict resolutions, zero unresolved conflicts

Registry identity coverage and an AISHE-listed website are not equivalent to current programme, recognition, admission, fee, accreditation or outcome verification. Phase 1 pages publish basic identity and website-status context only.

### Course Library foundation

- Approved public courses: 0
- Internal course candidates: 211
- Rejected generic or unsupported labels: 232
- Candidate priorities: P0 3, P1 9, P2 27, P3 172
- Named-course candidates: 173
- Degree-family candidates: 29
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
- Phase 1 source validation: exactly 71,841 unique AISHE codes and exactly one website-status row per identity
- Phase 1 artifact validation: all generated entity pages, hubs, clean URLs, canonical tags and sitemap totals must pass before deployment
- GitHub Pages production artifact: generated outside Git after a protected merge

## Priority order

1. Keep the complete 71,841-row national enrichment ledger and Phase 1 release gates green.
2. Process all 144 deterministic deep-review shards without publishing unsupported facts.
3. Verify the deployed national directory, sitemap index, representative entity pages and search-to-profile routing.
4. Keep every protected release gate green on the final unchanged head.
5. Enrich the College, University and Institute Library in repeatable official-page batches.
6. Verify 47,426 single-host website candidates and resolve 13,876 shared-host candidates.
7. Find institution-owned pages for 9,486 identities with missing AISHE websites and repair invalid links.
8. Continue regulator and specialised-institution coverage using current official sources.
9. Expand Career and Exam libraries and connect them to verified institutions.
10. Refine the 211 internal course candidates and publish only complete approved courses.
11. Complete comparison, Firebase, student, school, counsellor and psychometric modules under the same evidence and privacy controls.

## College, University and Institute Directory

Status: Primary active workstream. Phase 1 national page generation and evidence-safe baseline enrichment for all 71,841 identities are complete; production verification and deep official-source enrichment remain active.

Completed:

- 71,841-row national AISHE identity search
- 71,841-row deterministic website-status layer
- Phase 1 policy preserving curated and reviewed data above AISHE registry values
- Exact AISHE-code matching with unique normalized name-and-state fallback
- Deterministic sorting by normalized name, state, category and AISHE code
- Deploy-time generator for 71,841 clean static institution identity pages
- National, category and state directory hubs with pagination
- Dedicated institution sitemap sharding capped at 25,000 URLs
- Search-result routing to clean registry profile URLs
- Full source and deployment-artifact validators
- Protected Site Quality generation of the complete Phase 1 artifact
- Production GitHub Pages deployment workflow
- 1,558 canonical curated institutions
- 45 reviewed official-page institution enrichments
- Exact-match AISHE-to-curated enrichment queue
- Duplicate public-identity controls
- Institution-owned source transparency
- Runtime detail fallback through institute batch 46
- Runtime and SEO loaders join canonical domains exclusively through `institutionId`
- National packs 1-24 as recorded in `data/india-institution-ingestion-backlog.json`
- National pack 25: Indian Institute of Management Kashipur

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
- Indian Institute of Management Kashipur: fee routes are retained as navigation rather than copied numeric values; financial-assistance guidance remains programme- and cycle-specific, and rankings, placements, salaries and outcomes remain excluded.
- Indian Institute of Management Bodh Gaya: the institution-controlled main site remains available, but the `/contact-us/` route resolved to unrelated spam content during review; no evidence was taken from that compromised route.

No aggregator or secondary profile may replace an unavailable institution or regulator source.

Active execution queue:

- Keep Phase 1 production validation, canonical and sitemap safeguards green on every enrichment release.
- Deploy the validated `_site` production artifact after merge.
- Verify `scholyn.in/institutions/`, representative university, college and standalone pages, and the institution sitemap shards.
- Continue exact-match P0 and P1 institution enrichment.
- Retry Maharashtra National Law University Nagpur only when its complete institution-owned evidence package is retrievable.
- Continue with the next evidence-complete single-host candidate after Indian Institute of Management Kashipur.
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
- 211 generated internal candidates from explicit institution programme evidence.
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

Career, Exam, Student Workspace, School Dashboard, School Counsellor Workspace, Authentication, SEO/AI Discovery, Comparison and Psychometric Assessment remain active or pending under the same evidence, privacy, accessibility and release standards. College Library Phase 1 and official-source enrichment remain the primary workstreams until nationwide deployment and materially deeper verified coverage are complete.

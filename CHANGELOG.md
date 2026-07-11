# Changelog

## 2026-07-11

### College Library and national institution coverage

- Added deterministic website-status classification for all 71,841 AISHE identities.
- Added generated `data/aishe/official-website-status-index.json` and `data/aishe/official-website-verification-summary.json` to protected builds and generated-output synchronization.
- Classified 61,302 safe website candidates, 9,486 missing values and 1,053 authority, aggregator, social, hosted-platform or invalid values.
- Updated AISHE registry cards to label links as `AISHE-listed website` until ownership is independently verified.
- Added national official-page enrichment pack 1 for SPA Bhopal, Ahmedabad University, Ashoka University and AIIMS Mangalagiri.
- Added national official-page enrichment pack 2 for Adichunchanagiri University, AIIMS Madurai, ASBM University and Atal Medical and Research University.
- Added national official-page enrichment pack 3 for Assam Science and Technology University, ATLAS SkillTech University and Bikash Bharati Law College.
- Added national official-page enrichment pack 4 for BML Munjal University.
- Added national official-page enrichment pack 5 for Cotton University and Damodaram Sanjivayya National Law University.
- Added national official-page enrichment pack 6 for Delhi Technological University and Dayananda Sagar University.
- Added national official-page enrichment pack 7 for Binod Bihari Mahto Koyalanchal University and Cluster University Srinagar.
- Added national official-page enrichment pack 8 for Dharmashastra National Law University and Dr. B. R. Ambedkar National Law University.
- Added national official-page enrichment pack 9 for Dhanalakshmi Srinivasan University.
- Added institution-owned programme, admission, fee-source, scholarship or financial-aid, recognition, facility and contact context where directly available.
- Added pack-specific audits and regression tests for official-host ownership, current route integrity, review dates, omitted volatile claims and runtime fallback coverage.
- Advanced institute runtime fallback through batch 30 and preserved the batch-26 runtime-gap repair.
- Updated the institution source count to 1,629 while preserving 1,558 canonical institutions, 1,416 public records and 142 internal-only records.
- Increased reviewed official-page institution enrichments to 29 and duplicate source rows merged into canonical identities to 69.
- Deferred AIIMS Rajkot after its institution-owned website timed out; no aggregator or secondary source was substituted.
- Deferred Delhi Pharmaceutical Sciences and Research University when a complete retrievable institution-owned evidence package was unavailable; no secondary source was substituted.
- Deferred Cooch Behar Panchanan Barma University when a current dedicated scholarship source could not be located on its official site; no inferred or secondary scholarship claim was substituted.
- Deferred Dr. Rajendra Prasad National Law University when a current dedicated scholarship or student-aid source could not be located on its official site; no inferred or secondary support claim was substituted.

### Course Library evidence

- Added a separate approved public course catalogue and generated internal candidate registry.
- Added internal official-source evidence packs for MBBS, BSc (Hons) Nursing, PhD in Design, MDS and MSc Nursing.
- The internal candidate registry remains at 140 draft candidates after pack 9 generation.
- Current candidate distribution: P0 2, P1 10, P2 22 and P3 106.
- Named-course candidates remain 114; degree-family candidates remain 19 and combined degree-family candidates remain 7.
- Rejected generic or unsupported labels increased to 182.
- MBBS evidence continues to cover 11 institutions.
- Public approved courses, candidate pages and candidate sitemap entries remain zero.

### Quality and safety improvements

- Quarantined authority, aggregator, social and generic hosted-platform links from institution website presentation.
- Added `aishe.gov.in` to authority-host filtering.
- Corrected stale regression expectations after reviewed institution enrichment changed generated evidence counts.
- Replaced exact fallback batch assertions with forward-compatible minimum coverage checks.
- Corrected the DBRANLU fee-source route to the exact institution-published 2026-27 notice before validation.
- Added exact DSU admissions, fee, scholarship, statutory, accreditation, IQAC, library, hostel and contact route assertions.
- Recorded fee-source links without copying numeric fee values.
- No unsupported intake, seat, cut-off, ranking, placement-rate, salary, bond, stipend or outcome values were introduced.
- No aggregator was used as regulator or institution evidence.

### Release system

- Protected workflows separately validate institution data, duplicate identities, AISHE website status, generated output, SEO pages, crawl access, public-page depth, site integrity, JavaScript syntax and automated tests.
- Generated-output synchronization covers institution master data, AISHE enrichment queues, website-status files, course candidates, SEO manifests, public pages and sitemaps.
- AppDeploy access hub remained deployed and QA-passed at the last validated snapshot.

## 2026-07-10

### Institution ingestion foundation

- Added shared institution source-ordering and merge utilities.
- Added institution build-freshness validation and coverage reporting.
- Added NMC medical-college packs, ABVMU Uttar Pradesh MBBS packs, BCI law packs and COA architecture packs.
- Added canonical migration controls for duplicate medical and law institution slugs.
- Added complete source-limited COA India undergraduate identity coverage at 360 records.
- Added complete source-limited ABVMU Uttar Pradesh MBBS identity coverage at 60 records.
- Added the compact 71,841-row AISHE national identity-search layer and reproducible refresh tooling.
- Added off-main-thread AISHE search with minimum-query and result-cap controls.
- Added source transparency for institution, admission and regulator links.

### Authentication and platform controls

- Production authentication now fails closed when Firebase is unavailable.
- Local fallback is restricted to localhost testing.
- Plaintext credential fields are removed from browser storage and sessions.
- Self-service admin creation and role mutation are blocked.
- Authenticated dashboard and guidance records are owner-scoped.

### SEO and release controls

- Added deterministic public page, sitemap and operations-report generation.
- Added rendered visible-word depth validation.
- Added separate data, SEO, crawl, site, syntax and automated-test workflow gates.
- Added generated-output synchronization for institution and SEO changes.
- Registry-only AISHE identities remain outside entity pages and sitemaps.

### Source exceptions under active execution

- PCI pharmacy enrichment continues through retrievable official authority and institution sources while the central approved-institution source remains unreliable. Aggregator data is not used as regulator evidence.

## 2026-07-08

- Added `PROJECT_CONTEXT.md`, `ROADMAP.md`, the content-completeness standard, India institution source registry and national ingestion backlog.
- Added the master university generator and initial institution batches.
- Raised public SEO minimum-content thresholds.
- Removed empty legacy university index files.

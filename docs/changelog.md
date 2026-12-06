# Changelog

## 2026-09-04

### Comparison 50-guide production coverage

- Promoted Comparisons from two thin legacy pages into a first-class public SEO collection with an exact target of 50 approved guides.
- Added 20 Career, 15 Course and 15 Exam comparisons generated only from approved Scholyn source entities.
- Required official evidence coverage for both compared options, eight side-by-side decision dimensions, six FAQs, explicit eligibility and outcome checks, and stable non-volatile guidance.
- Added strict comparison semantic publication gates for self-comparisons, duplicate unordered pairs, thin tables, missing option coverage and malformed comparison intent.
- Added the public Comparison hub, dedicated `sitemap-compare.xml`, comparison-specific titles/meta descriptions and production/live-edge smoke checks.
- Wired comparison generation and validation into canonical generate, validate, test, deterministic-output synchronization and Firebase production verification.
- A fresh production release was requested after the first post-merge Firebase run was cancelled before deployment; no Comparison code or generated content changed in this retry.

### Question 250-guide production coverage

- Expanded the public Question Library from 1 approved guide to the exact production target of 250.
- Added 249 source-backed student decision questions generated from reviewed Career, Exam and Course entities with balanced coverage across all three libraries.
- Required every Question to contain a 40–80 word direct answer, 350+ words of decision support, applicability, steps, exceptions, India context, examples, common mistakes, 3–6 related links, 3–6 real related Question titles and official sources.
- Added Question-specific semantic publication checks for duplicate direct answers, self-related prompts, duplicate related questions and malformed generated copy.
- Added Question-specific search metadata, hub copy, section navigation and real related-question linking instead of empty FAQ accordions.
- Kept volatile fees, salaries, cut-offs, seats, application dates and cycle-year facts outside generated stable Question profiles.
- Added a strict 250/250 Question validator and made Question generation/validation part of the canonical generate, validate and test pipelines.
- Extended semantic publication validation so all 250 Questions must be approved, indexable and present in the Question sitemap.
- Canonical generated output is synchronized for all 250 Question pages before release validation and production merge.

### Exam 150-guide production coverage

- Expanded the reviewed Exam Library from 85 profiles to the exact production target of 150.
- Added 65 official-authority-backed entrance, recruitment and professional examination routes across SSC, banking, UPSC, railways, defence, medical, science/research, state professional admissions and professional qualifications.
- Added Exam-specific search titles, meta descriptions, hub copy and decision sections for eligibility, pattern, syllabus, selection, outcomes, preparation, current-cycle guidance, FAQs and sources.
- Added Exam semantic publication checks for duplicate templates, duplicate FAQ content, repeated pattern narratives and malformed generated copy.
- Fixed legacy generated-language defects including duplicated pattern text and the NORCET “examination examination” phrase.
- Kept annual dates, fees, application windows, cut-offs and other changing cycle facts outside stable Exam profiles.
- Enforced exactly 150 reviewed Exam profiles and required all 150 to pass strict V2 and semantic publication gates.
- Separated stable generated Exam source from runtime dossier enrichment so consecutive canonical generation runs remain deterministic.

### Course 200-guide production coverage

- Expanded the approved Course Library from 7 reviewed guides to an exact production target of 200.
- Added 193 regulator-backed guides across NMC medical specialties, DCI dental specialties, PCI pharmacy, NCTE teacher education, NCISM/NCH AYUSH, veterinary and agriculture, allied health, AICTE engineering, and NCHMCT hospitality.
- Kept volatile fees, salaries, cut-offs, seat counts, intake and annual application dates outside the stable Course profiles.
- Required every generated expansion profile to carry 12 student questions, two official/regulatory sources, dated freshness controls, recognition guidance and all Course decision sections.
- Changed the Phase 2 Course completion gate and regression tests from a seven-profile quality floor to exactly 200 approved public guides.
- Internal Course candidates continue to remain non-indexable unless their exact course identity is promoted into the reviewed public catalogue.

### Course search-quality foundation

- Added Course-specific search-intent titles, meta descriptions, hub copy and student-decision page structure.
- Kept Course search snippets concise enough to remain complete sentences rather than truncating core student intent.
- Added semantic Course publication checks for duplicate overview templates, duplicate FAQ answers/questions, malformed generated copy and generic template language.
- Included Courses in the binary semantic publication audit so excluded Course records cannot leak into the indexable manifest or sitemap.
- Kept internal Course candidates non-indexable until evidence, completeness and semantic publication gates pass.
- Reframed the current seven approved Course profiles as a quality floor, with the strategic production target tracked separately at 200.
- Added regression coverage and synchronized generated Course HTML, catalogue metadata and sitemap output.


## 2026-07-28

### Canonical institution-domain migration

- Replaced editable batch aggregation with one canonical reviewed file per institution data domain, joined exclusively through stable `institutionId` foreign keys.
- Separated the audited AISHE registry, pending website and enrichment work, generated deployment artifacts and retired batch provenance into registry, staging, generated and archive layers.
- Migrated all 1,645 curated source rows into 1,558 canonical identities while preserving exactly 1,417 public and 141 internal-only records.
- Added an immutable legacy identifier map, SHA-256 source inventory, a complete migration report and 288 explicit conflict resolutions with zero unresolved conflicts.
- Added stable-ID, foreign-key, official-source, changing-claim freshness, duplicate AISHE ID, missing-asset, layer-boundary, migration-parity and generated-integrity gates.
- Updated browser and SEO loaders to reconstruct institution profiles from canonical domain files; registry-only AISHE values still cannot create or overwrite reviewed claims.
- Preserved all retired batches in the read-only archive and retained exact pre-migration output parity. Deep official-source enrichment remains pending for 71,809 AISHE identities.

## 2026-07-13

### Phase 1 national institution coverage

- Added a machine-validated nationwide enrichment contract covering all 71,841 AISHE identities without changing the existing UI design.
- Added a compact national enrichment ledger and summary recording registry completeness, source traceability, website state, evidence tier, review state, deterministic review shard and next action for every AISHE code.
- Partitioned continued deep official-source verification into 144 deterministic work shards of at most 500 identities.
- Added nationwide generator, validator, regression, generated-output synchronization and Phase 1 artifact gates.
- Generated 71,841 complete baseline rows: 32 exact AISHE-linked deep official-source-enriched, 35 curated-reviewed, 374 curated source-limited, 60,874 website candidates pending ownership review and 10,526 registry-identity-only.
- Kept programmes, admissions, fees, scholarships, approvals, accreditation, rankings, placements, salaries and outcomes behind current primary-source review.

- Added `data/phase1-institution-catalog-policy.json` defining the 71,841-identity target, curated-data precedence, deterministic sorting, clean URL policy and publication safeguards.
- Added strict Phase 1 source validation for exactly 71,841 unique AISHE codes, category totals, complete website-status coverage and duplicate-free curated canonical IDs.
- Added deploy-time generation of one permanent static registry profile per AISHE code at `/institutions/{category}/{aishe-code}/`.
- Added national, category and state directory hubs with 250-record pagination and deterministic sorting by normalized institution name, state, category and AISHE code.
- Added dedicated institution sitemap shards capped at 25,000 URLs and automatic inclusion in the root sitemap index.
- Added exact curated matching by AISHE code first and unique normalized institution name plus state second. Existing reviewed and curated records remain authoritative and registry-only values never erase populated data.
- Added website-status-aware profile rendering. Only safe AISHE-listed candidates may be linked, and they remain labelled as candidates rather than verified institution websites.
- Added decision safeguards and excluded unsupported programmes, recognition, admissions, fees, scholarships, intake, seats, cut-offs, accreditation, rankings, placements, salaries and outcomes.
- Updated AISHE search results to link to clean Phase 1 profile URLs while clearly marking existing Scholyn records.
- Added full production-artifact validation for all expected identity pages, directory hubs, canonical tags and sitemap totals.
- Added a GitHub Pages workflow that builds the validated `_site` artifact after merge without committing 71,841 generated files to Git.

### College Library and national institution coverage

- Added national official-page enrichment pack 25 for Indian Institute of Management Kashipur using institution-owned `iimkashipur.ac.in` programme, 2026 admissions, fee-source navigation, financial-assistance, statutory, facility and contact routes only.
- Preserved the existing exact-match `iim-kashipur` canonical identity for AISHE `U-1009` and added dated review controls through 2027-01-13.
- Added Pack 25 source audit and regression coverage for identity, official-host ownership, evidence-route integrity, dated review controls, aggregator exclusion, volatile-claim exclusion and runtime fallback.
- Advanced institute runtime fallback through batch 46.
- Updated the institution source count to 1,645 while preserving 1,558 canonical institutions, 1,417 public records and 141 internal-only records.
- Increased reviewed official-page institution enrichments to 45 and duplicate source rows merged into canonical identities to 85.
- Regenerated institution master data, AISHE enrichment queues, course candidates, coverage reports and SEO manifests; internal course candidates increased to 211 with P0 3, P1 9, P2 27 and P3 172.
- Kept numeric fees, scholarship values, rankings, placement rates, salaries and outcomes outside the durable record.

- Added national official-page enrichment pack 24 for IIHMR University using institution-owned `iihmr.edu.in` programme, 2026 admissions, fee-source navigation, scholarship-policy, statutory, facility and contact routes only.
- Preserved the existing exact-match `iihmr-university` canonical identity for AISHE `U-0851` and added dated review controls through 2027-01-13.
- Added Pack 24 source audit and regression coverage for identity, official-host ownership, evidence-route integrity, dated review controls, aggregator exclusion, volatile-claim exclusion and runtime fallback.
- Advanced institute runtime fallback through batch 45.
- Updated the institution source count to 1,644 while preserving 1,558 canonical institutions, 1,417 public records and 141 internal-only records.
- Increased reviewed official-page institution enrichments to 44 and duplicate source rows merged into canonical identities to 84.
- Regenerated institution master data, AISHE enrichment queues, course candidates, coverage reports and SEO manifests.
- Internal course candidates increased to 206; rejected generic or unsupported labels increased to 232. Candidate priorities are P0 3, P1 9, P2 26 and P3 168. Named-course candidates are 170, degree-family candidates are 27 and combined degree-family candidates are 9. Candidate pages and sitemap entries remain zero.
- Kept fee pages as source navigation without copying numeric values and excluded unsupported intake, seats, cut-offs, rankings, placement rates, salaries and outcomes.

### Earlier Pack 23 work

- Added national official-page enrichment pack 23 for Indian Institute of Management Indore using institution-owned `iimidr.ac.in` programme, admissions, fee-source, scholarship, statutory, accreditation, facility and contact routes only.
- Preserved the existing exact-match `iim-indore` canonical identity for AISHE `U-1012` and added dated review controls through 2027-01-13.
- Added Pack 23 source audit and regression coverage for identity, official-host ownership, evidence-route integrity, dated review controls, aggregator exclusion, volatile-claim exclusion and runtime fallback.
- Advanced institute runtime fallback through batch 44.
- Pack 23 established 1,643 source rows, 83 merged duplicate source identities, 43 reviewed official-page enrichments and 197 internal course candidates before Pack 24.
- Excluded unsupported intake, seats, numeric fees, cut-offs, rankings, placement rates, salaries and outcomes.
- Deferred Indian Institute of Management Bodh Gaya because its institution-owned `/contact-us/` route resolved to unrelated spam content; no evidence was taken from that compromised route.

### Earlier Pack 22 work

- Added national official-page enrichment pack 22 for Indian Institute of Management Amritsar using institution-owned `iimamritsar.ac.in` programme, admissions, fee-source, scholarship and financial-assistance, statutory, facility and contact routes only.
- Preserved the existing exact-match `iim-amritsar` canonical identity for AISHE `U-1001` and added dated review controls through 2027-01-13.
- Added Pack 22 source audit and regression coverage for identity, official-host ownership, evidence-route integrity, dated review controls, aggregator exclusion, volatile-claim exclusion and runtime fallback.
- Advanced institute runtime fallback through batch 43.
- Pack 22 established 1,642 source rows, 82 merged duplicate source identities, 42 reviewed official-page enrichments and 189 internal course candidates before Pack 23.
- Kept institution-owned scholarship and financial-assistance guidance distinct from universal entitlement.
- Excluded unsupported intake, seats, numeric fees, cut-offs, rankings, placement rates, salaries and outcomes.

### Earlier Pack 21 work

- Added national official-page enrichment pack 21 for Indian Institute of Management Bangalore using institution-owned `iimb.ac.in` programme, admissions, fee-source, programme-specific financial-aid, statutory, facility and contact routes only.
- Preserved the existing exact-match `iim-bangalore` canonical identity and added six-month review controls through 2027-01-12.
- Added Pack 21 source audit and regression coverage for identity, official-host ownership, evidence-route integrity, dated review controls, aggregator exclusion, volatile-claim exclusion and runtime fallback.
- Advanced institute runtime fallback through batch 42.
- Pack 21 established 1,641 source rows, 81 merged duplicate source identities, 41 reviewed official-page enrichments and 189 internal course candidates before Pack 22.
- Regenerated institution master data, AISHE enrichment queues, course candidates, coverage reports and SEO manifests.
- Kept programme-specific financial-aid guidance distinct from universal scholarship entitlement.
- Excluded unsupported intake, seats, numeric fees, cut-offs, rankings, placement rates, salaries and outcomes.

## 2026-07-12

### College Library and national institution coverage

- Added national official-page enrichment pack 20 for Mahatma Gandhi University, Nalgonda using institution-owned `mguniversity.ac.in` programme, admissions, fee-source, scholarship-support, accreditation, facility and contact routes only.
- Verified exact AISHE match `U-0022` and preserved the existing `mahatma-gandhi-university-nalgonda` canonical identity.
- Kept older explanatory CPGET references distinct from the current admission cycle and did not infer current admission dates or numeric claims from older material.
- Added pack-specific audit and regression coverage for canonical identity, official-host ownership, evidence-route integrity, dated review controls, aggregator exclusion, volatile-claim exclusion and runtime fallback.
- Advanced institute runtime fallback through batch 41.
- Updated the institution source count to 1,640 while preserving 1,558 canonical institutions, 1,417 public records and 141 internal-only records.
- Increased reviewed official-page institution enrichments to 40 and duplicate source rows merged into canonical identities to 80.
- Regenerated institution master data, AISHE enrichment queues, course candidates, coverage reports and SEO manifests.
- Internal course candidates increased to 179; rejected generic or unsupported labels increased to 222. Candidate priorities are P0 2, P1 10, P2 25 and P3 142. Named-course candidates are 143, degree-family candidates are 27 and combined degree-family candidates are 9. Candidate pages and sitemap entries remain zero.
- Excluded unsupported intake, seats, numeric fees, cut-offs, rankings, placement rates, salaries and outcomes.
- Linked scholarship support only through institution-owned IQAC resources and the official Telangana ePASS route without inferring entitlement.

### Earlier Pack 19 work

- Added national official-page enrichment pack 19 for Indian Institute of Management Ahmedabad using institution-owned `iima.ac.in` programme, 2026 admission-status, admission, fee-source, financial-aid, accreditation, campus, library and contact routes only.
- Advanced institute runtime fallback through batch 40.
- Pack 19 established 1,639 source rows, 79 merged duplicate source identities, 39 reviewed official-page enrichments and 166 internal course candidates before Pack 20.

### Earlier Pack 18 work

- Added national official-page enrichment pack 18 for Himachal Pradesh National Law University using institution-owned `hpnlu.ac.in` programme, 2026–27 admission, fee-source, scholarship, recognition, facility and contact routes only.
- Advanced institute runtime fallback through batch 39.

### Earlier Pack 17 work

- Added national official-page enrichment pack 17 for Guru Gobind Singh Indraprastha University using institution-owned `ipu.ac.in` programme, 2026–27 admission, fee-source, financial-aid, accreditation, facility and contact routes only.
- Advanced institute runtime fallback through batch 38.

### Earlier Pack 16 work

- Added national official-page enrichment pack 16 for Gujarat Maritime University using institution-owned `gmu.edu.in` programme, admission, brochure, statutory, quality, facility and contact routes only.
- Advanced institute runtime fallback through batch 37.

### Earlier Pack 15 work

- Added national official-page enrichment pack 15 for Gujarat Biotechnology University using institution-owned `gbu.edu.in`, the official admissions portal and institution-owned facility routes only.
- Advanced institute runtime fallback through batch 36.

### Earlier Pack 14 work

- Added national official-page enrichment pack 14 for Madhusudan Law University using institution-owned `mlu.ac.in` and official Samarth routes only.
- Advanced institute runtime fallback through batch 35.

### Earlier Pack 13 work

- Added national official-page enrichment pack 13 for LNCT University using institution-owned `lnctu.ac.in` and official 2026–27 admissions routes only.
- Advanced institute runtime fallback through batch 34.

# Changelog

## 2026-07-13

### College Library and national institution coverage

- Added national official-page enrichment pack 22 for Indian Institute of Management Amritsar using institution-owned `iimamritsar.ac.in` programme, admissions, fee-source, scholarship and financial-assistance, statutory, facility and contact routes only.
- Preserved the existing exact-match `iim-amritsar` canonical identity for AISHE `U-1001` and added dated review controls through 2027-01-13.
- Added Pack 22 source audit and regression coverage for identity, official-host ownership, evidence-route integrity, dated review controls, aggregator exclusion, volatile-claim exclusion and runtime fallback.
- Advanced institute runtime fallback through batch 43.
- Updated the institution source count to 1,642 while preserving 1,558 canonical institutions, 1,417 public records and 141 internal-only records.
- Increased reviewed official-page institution enrichments to 42 and duplicate source rows merged into canonical identities to 82.
- Kept institution-owned scholarship and financial-assistance guidance distinct from universal entitlement.
- Excluded unsupported intake, seats, numeric fees, cut-offs, rankings, placement rates, salaries and outcomes.

### Earlier Pack 21 work

- Added national official-page enrichment pack 21 for Indian Institute of Management Bangalore using institution-owned `iimb.ac.in` programme, admissions, fee-source, programme-specific financial-aid, statutory, facility and contact routes only.
- Preserved the existing exact-match `iim-bangalore` canonical identity and added six-month review controls through 2027-01-12.
- Added Pack 21 source audit and regression coverage for identity, official-host ownership, evidence-route integrity, dated review controls, aggregator exclusion, volatile-claim exclusion and runtime fallback.
- Advanced institute runtime fallback through batch 42.
- Pack 21 established 1,641 source rows, 81 merged duplicate source identities, 41 reviewed official-page enrichments and 189 internal course candidates before Pack 22.
- Regenerated institution master data, AISHE enrichment queues, course candidates, coverage reports and SEO manifests.
- Internal course candidates remained 189; rejected generic or unsupported labels remained 223. Candidate priorities are P0 2, P1 10, P2 25 and P3 152. Named-course candidates are 153, degree-family candidates are 27 and combined degree-family candidates are 9. Candidate pages and sitemap entries remain zero.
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

### Earlier Pack 12 work

- Added national official-page enrichment pack 12 for Gati Shakti Vishwavidyalaya using institution-owned `gsv.ac.in` and official Samarth admissions routes only.
- Advanced institute runtime fallback through batch 33.

### Earlier Pack 11 work

- Added national official-page enrichment pack 11 for Galgotias University using institution-owned routes only.
- Advanced institute runtime fallback through batch 32.

### Earlier Pack 10 work

- Added national official-page enrichment pack 10 for FLAME University using institution-owned routes only.
- Advanced institute runtime fallback through batch 31.

## 2026-07-11

### College Library and national institution coverage

- Added deterministic website-status classification for all 71,841 AISHE identities.
- Added generated `data/aishe/official-website-status-index.json` and `data/aishe/official-website-verification-summary.json` to protected builds and generated-output synchronization.
- Classified 61,302 safe website candidates, 9,486 missing values and 1,053 authority, aggregator, social, hosted-platform or invalid values.
- Updated AISHE registry cards to label links as `AISHE-listed website` until ownership is independently verified.
- Added national official-page enrichment packs 1-9, ending with Dhanalakshmi Srinivasan University.
- Added institution-owned programme, admission, fee-source, scholarship or financial-aid, recognition, facility and contact context where directly available.
- Deferred incomplete official-source cases rather than substituting aggregators or inferred claims.

### Course Library evidence

- Added a separate approved public course catalogue and generated internal candidate registry.
- Added internal official-source evidence packs for MBBS, BSc (Hons) Nursing, PhD in Design, MDS and MSc Nursing.
- Public approved courses, candidate pages and candidate sitemap entries remained zero.

### Quality and release system

- Quarantined authority, aggregator, social and generic hosted-platform links from institution website presentation.
- Protected workflows separately validate institution data, duplicate identities, AISHE website status, generated output, SEO pages, crawl access, public-page depth, site integrity, JavaScript syntax and automated tests.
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

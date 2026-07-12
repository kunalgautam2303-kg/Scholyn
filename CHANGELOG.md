# Changelog

## 2026-07-12

### College Library and national institution coverage

- Added national official-page enrichment pack 15 for Gujarat Biotechnology University using institution-owned `gbu.edu.in`, the official admissions portal and institution-owned facility routes only.
- Verified exact AISHE match `U-1135` and preserved the existing `gujarat-biotechnology-university` canonical identity.
- Added current programme-family, 2026 M.Sc. admission, fee-source, fellowship or support, statutory, facility and contact routes without copying unsupported numeric or volatile values.
- Added pack-specific audit and regression coverage for canonical identity, official-host ownership, evidence-route integrity, dated review controls, aggregator exclusion and runtime fallback.
- Advanced institute runtime fallback through batch 36.
- Updated the institution source count to 1,635 while preserving 1,558 canonical institutions, 1,417 public records and 141 internal-only records.
- Increased reviewed official-page institution enrichments to 35 and duplicate source rows merged into canonical identities to 75.
- Regenerated institution master data, AISHE enrichment queues, course candidates, coverage reports and SEO manifests.
- Excluded unsupported intake, seats, numeric fees, cut-offs, rankings, placement rates, salaries and outcomes.

### Course Library evidence

- Internal draft candidates remain 149.
- Rejected generic or unsupported labels remain 198.
- Current candidate distribution remains P0 2, P1 10, P2 22 and P3 115.
- Named-course candidates remain 120; degree-family candidates remain 20 and combined degree-family candidates remain 9.
- Public approved courses, candidate pages and candidate sitemap entries remain zero.

### Release controls

- The initial Pack 15 head passed Site Quality, Scholyn SEO Build and generated-output synchronization.
- README, roadmap, context, changelog and the national ingestion backlog were synchronized to the Pack 15 generated state before the final protected rerun.
- Site Quality, Scholyn SEO Build and generated-output synchronization must all pass again on the final unchanged documentation-complete head before merge.
- No aggregator was used as regulator or institution evidence.

### Earlier Pack 14 work

- Added national official-page enrichment pack 14 for Madhusudan Law University using institution-owned `mlu.ac.in` and official Samarth routes only.
- Advanced institute runtime fallback through batch 35.
- Pack 14 established 1,634 source rows, 74 merged duplicate source identities and 34 reviewed official-page enrichments before Pack 15.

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

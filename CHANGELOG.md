# Changelog

## 2026-07-11

### Added

- Added `data/mbbs-course-official-source-evidence-pack-1.json` as the first internal P1 Course Library evidence pack.
- Recorded current official NTA NEET (UG), MCC undergraduate counselling and AIIMS Examinations authority sources with explicit recheck boundaries.
- Added regression tests that keep MBBS draft, non-indexable and outside `data/courses.json` until the complete publication standard passes.
- Added `data/bsc-hons-nursing-course-official-source-evidence-pack-1.json` as the second internal P1 Course Library evidence pack.
- Recorded AIIMS Examinations, MCC counselling context and six institute-owned candidate sources without generalising them into complete admission or offering claims.
- Added regression tests that keep BSc (Hons) Nursing draft, non-indexable and outside `data/courses.json`.
- Added official-source evidence packs for the remaining P1 candidates: PhD in Design, MDS and MSc Nursing.
- Recorded institute-specific PhD in Design programme evidence, NBEMS/MCC/National Dental Commission MDS authority context and AIIMS examination/institute context for MSc Nursing.
- Added regression tests that keep all five P1 candidates draft, non-indexable and outside the approved public catalogue.

### Quality boundaries

- No P1 course fee, intake, cut-off, ranking, placement, salary, bond, stipend or outcome value was introduced.
- Duration, curriculum, eligibility, current-cycle examination and counselling details, official fees, outcomes, salary context, future scope and FAQs remain unresolved where not verified.
- NEET-MDS and MCC scope is not generalised to excluded or separately administered AIIMS candidates.
- The temporarily unavailable IIT Delhi Design source is recorded as unresolved rather than replaced by an aggregator.
- No aggregator was used as examination, counselling, regulator or institution evidence.

## 2026-07-10

### Added

- Added `scripts/institution-data-utils.mjs` as the shared source-ordering and merge policy for institution batches.
- Added `scripts/check-institution-build-freshness.mjs` to detect stale master data and coverage reports.
- Added unit tests covering source-family precedence, array preservation, empty-value protection, nested merges and stable generated output.
- Added NMC medical-college starter packs 3 through 10 with dedicated source-strength, omitted-claim and canonical-name audits.
- Added ABVMU Uttar Pradesh MBBS medical packs 11 and 12 with 60 current source identities and `data/abvmu-uttar-pradesh-mbbs-registry-completion-audit.json`.
- Added four explicit non-public medical canonical-migration markers for duplicate Fatehpur, Ghazipur, Ayodhya and Jaunpur slugs.
- Added `data/nmc-medical-college-canonical-migration-audit.json` and regression tests for canonical replacement controls.
- Added BCI law-college starter pack 3 with 40 source-limited affiliated-college records and a dedicated regulator-source audit.
- Added COA architecture institution packs 1 through 9, covering 360 India-based undergraduate institutions while excluding two documented Dubai rows.
- Added `data/coa-undergraduate-india-registry-completion-audit.json` to separate identity coverage from approval and enrichment verification.
- Added an independent official serial-to-code sequence, audit and regression test for COA architecture pack 1.
- Added deterministic COA pack materialization from audited seed files and supplemental affiliation controls.
- Added `data/pci-pharmacy-source-access-audit.json` to block pharmacy-college ingestion until the official PCI source is reliably retrievable.
- Added `assets/js/university-source-transparency.js` to distinguish institution websites, admission pages and regulator sources.
- Added pull-request generated-output synchronization for institution master data, public pages, SEO manifests and sitemaps.
- Added retained institution-validation and automated-test diagnostics to the site-quality workflow.
- Added rendered visible-word depth validation for public career, exam and institution pages.
- Added career-source purity, institution-title deduplication and regulator-link normalization tests.
- Added production authentication regression tests for fail-closed Firebase behavior, credential stripping, role immutability and owner-scoped writes.
- Added a compact 71,841-record AISHE national identity-search layer from the official Higher Education Institution Directory.
- Added `data/aishe/search-manifest.json`, `data/aishe/search-index.json`, compact registry validation and reproducible official refresh tooling.
- Added off-main-thread AISHE search with a two-character minimum, 100-result cap, category/state filters and exact curated-duplicate suppression.
- Added a separate registry-only directory section with visible source and decision warnings.
- Added the Course Library data foundation with an approved public catalogue and a separate generated internal candidate registry.
- Added 37 non-public course candidates from explicit curated-institution programme evidence; all remain draft, non-indexable and ineligible for publication.
- Added Course Library candidate validation, generated-output staging and regression tests preventing candidate leakage into public pages or sitemaps.

### Changed

- Institution sources now load by data family before batch number, preventing generic files from overwriting specialist records.
- Duplicate arrays merge uniquely and empty later values no longer erase populated fields.
- Institution duplicate-name validation now evaluates the final effective merged record while retaining source-row schema validation.
- Superseded institution slugs remain non-public migration markers with explicit canonical replacement IDs.
- COA packs 2 through 9 materialize from exact official directory serials and codes rather than manual name inference.
- COA pack 1 is independently locked to official directory serials 1 through 40 without changing valid canonical IDs.
- Runtime institution-detail fallback covers medical packs 1 through 12, all current law packs and COA packs 1 through 9.
- ABVMU pack tests preserve raw 60-record source coverage while checking final public identity uniqueness after canonical migrations.
- Site quality is reported through separate named gates for data validation, SEO generation, crawl access, SEO validation, site integrity, JavaScript syntax and automated tests.
- Career discovery excludes institution, exam, question, course, guide and domain-index JSON files.
- University/college loader records deduplicate by normalized title and retain singular or plural regulator-source schemas.
- Production authentication no longer falls back to browser-only accounts when Firebase is unavailable.
- Local test storage removes password, passwordHash and salt fields from users and sessions.
- Browser self-service cannot create admin roles or mutate an existing role.
- Dashboard stores and authenticated guidance/session records are scoped to the signed-in user.
- AISHE registry identities remain separate from curated Scholyn institutions and never generate entity pages or sitemap URLs.
- Full AISHE state/category shards are optional audit output and are not downloaded by visitors.
- Regulator links are no longer presented as institution websites.
- Unknown or unsupported sitemap dates are omitted rather than fabricated.
- Generated output is deterministic and synchronized before protected merges.
- The current curated institution build contains 1,600 raw source records, 1,558 unique institutions, 1,416 public records and 142 internal-only records.
- Course candidate generation now runs inside the production SEO build and generated-output synchronization workflow.

### Fixed

- Fixed duplicate public identities for four Uttar Pradesh medical colleges spanning packs 8 and 11.
- Fixed missing runtime fallback coverage for ABVMU medical pack 12.
- Fixed tests that compared raw specialist source rows instead of final effective public records.
- Fixed opaque CI diagnostics by separating quality gates and retaining failed test output.
- Fixed prior COA code-to-institution sequence drift in deterministic architecture packs.
- Fixed duplicate TNDALU School of Excellence in Law and Chennai campus identity handling.
- Fixed career inventory inflation caused by university records and career-domain labels being treated as careers.
- Fixed production local-auth behavior that could retain plaintext browser credentials.
- Fixed shared `dashboardStores/main` writes that conflicted with owner-scoped Firestore rules.
- Fixed Course Library validation that incorrectly treated explanatory metadata as a public-data reference to the internal candidate registry.
- Fixed Course Library pipeline tests and staging so the initialization-safe generator and both generated candidate artifacts are validated and committed.

### Repository cleanup

- Closed obsolete draft PRs 1 and 2 after extracting their safe improvements into focused, validated releases.
- Rejected wholesale generic provisional-page publication because it did not meet Scholyn's editorial and evidence standard.

### Blocked by source access

- PCI pharmacy-college approval ingestion remains blocked until the official PCI approved-institution source is reliably retrievable. Aggregator data must not be used as regulator evidence.

## 2026-07-08

### Added

- Added `PROJECT_CONTEXT.md` as the project source of truth for future AI and human development.
- Added `ROADMAP.md` with sprint structure and current priorities.
- Added the content-completeness standard, India institution source registry and national ingestion backlog.
- Added the master university generator and GitHub synchronization workflow.
- Added initial design-institution and central-university batches.

### Changed

- Raised SEO minimum-content thresholds for public entity pages.
- Updated the university directory loader and master generator to consume institution override families.

### Removed

- Removed empty legacy files `data/university-index.json` and `data/university-details.json`.

### Notes

- Source-limited records may appear for discovery, but volatile claims and full SEO publication remain gated until official programme, admission, fee, accreditation, outcome and freshness checks pass.

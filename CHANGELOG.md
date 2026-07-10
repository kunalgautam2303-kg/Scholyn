# Changelog

## 2026-07-10

### Added

- Added `scripts/institution-data-utils.mjs` as the shared source-ordering and merge policy for institution batches.
- Added `scripts/check-institution-build-freshness.mjs` to detect stale master data and coverage reports.
- Added unit tests covering source-family precedence, array preservation, empty-value protection, nested merges, and duplicate object removal.
- Added NMC medical college starter packs 3 through 10 with dedicated source-strength, omitted-claim and canonical-name audits.
- Added BCI law college starter pack 3 with 40 source-limited affiliated-college records and a dedicated regulator-source audit.
- Added COA architecture institution starter pack 1 with 40 source-limited records from the official undergraduate institution directory updated on 9 July 2026.
- Added corrected COA architecture institution starter packs 2 and 3 from exact official directory serial sequences.
- Added COA architecture institution starter pack 4 with 40 source-limited records covering official directory serials 122 through 161.
- Added COA architecture institution starter pack 5 with 40 source-limited Maharashtra records covering official directory serials 162 through 201.
- Added COA architecture institution starter pack 6 with 40 source-limited records across Maharashtra, Meghalaya, Madhya Pradesh, Mizoram, Odisha and Punjab covering official directory serials 202 through 241.
- Added COA architecture institution starter pack 7 with 40 source-limited records across Punjab, Puducherry, Rajasthan and Tamil Nadu covering official directory serials 242 through 281.
- Added COA architecture institution starter pack 8 with 40 source-limited records across Tamil Nadu and Telangana covering official directory serials 282 through 321.
- Added India-only COA architecture institution starter pack 9 covering official directory serials 322 through 362 while excluding the documented Dubai row at serial 340.
- Added `data/coa-undergraduate-india-registry-completion-audit.json` marking identity coverage complete for 360 India-based undergraduate architecture institutions while separating coverage from enrichment and current approval verification.
- Added `tests/architecture-registry-completion.test.mjs` to lock nine-pack count, code, ID, India-only and volatile-claim controls.
- Added `data/coa-architecture-directory-config.json`, pack-specific affiliation controls and audited seed files for deterministic COA pack materialization.
- Added `scripts/materialize-coa-architecture-packs.mjs` to generate COA source packs and audits before validation.
- Added `data/coa-architecture-directory-sequence-correction-audit.json` documenting the manual mapping defect, root cause and prevention controls.
- Added `data/pci-pharmacy-source-access-audit.json` to block pharmacy-college ingestion until the official PCI approved-institution source is reliably retrievable.
- Added `assets/js/university-source-transparency.js` to distinguish institution websites, admission pages and regulator registry sources.
- Added automated tests for medical, law and architecture pack integrity, volatile-claim exclusions, script loading order, detail fallback coverage and cross-pack specialist-institution collisions.
- Added a pull-request generated-output synchronization workflow that builds, validates and commits derived institution source, master, coverage, page and sitemap files to the source branch before merge.

### Changed

- Institution source files now load by data family before batch number, preventing high-numbered generic university batches from overwriting specialist institute, medical-college, law-college or professional-institution records.
- Duplicate institution arrays now merge uniquely instead of discarding previously collected streams, entrance exams, aliases or official links.
- Empty values in later source files no longer erase populated values from earlier verified records.
- The institution GitHub workflow now validates, generates, checks freshness and runs institution-specific tests before committing generated outputs.
- COA packs 2 onward now materialize from compact audited directory seeds before institution validation; manually copied code-to-institution mappings are no longer the source of truth.
- COA pack-specific affiliation maps now load as audited supplemental controls, keeping the base regulator config reviewable as coverage grows.
- COA source identity is controlled by official directory serial plus COA institution code for packs 2 through 9 rather than inferred from institution name alone.
- The generated-output staging workflow now commits materialized COA pack and audit files alongside master data, coverage reports, public pages and sitemaps.
- Pull-request generated-output synchronization now stages `.seo/seo-manifest.json`; a regression test verifies that manifest changes are included, preventing generated pages and sitemaps from being released with a stale canonical SEO manifest.
- Regulator fallback links are no longer presented as an institution's official website; the directory labels NMC, UGC, AICTE, BCI, eCOA/COA and other regulator sources explicitly.
- The institution detail fallback loader now covers all ten medical-college packs, all three law-college packs including the Tamil Nadu companion file, and COA architecture packs 1 through 9.
- Medical pack integrity tests now cover packs 4 through 10 and canonical public names across all ten medical packs.
- Architecture completion tests now enforce 360 unique COA codes and IDs, India-only scope, both documented Dubai exclusions and omission of unverified approval periods, intake, fees and outcomes.
- The India-only COA undergraduate directory is now marked identity-coverage complete, not enrichment-complete; current approval, intake, fees, admissions and institutional websites remain pending official verification.
- COA pack 1 is explicitly retained as a legacy verified transcription and queued for deterministic directory-serial migration without changing valid canonical IDs.
- Corrected the previously missing COA pack 2 release through a fresh validated pull request and added an independent file-presence test to prevent recurrence.
- Corrected COA packs 2 and 3 after official-directory review found code-to-institution mapping drift caused by manual transcription.
- Corrected a release-control gap where medical packs 5 and 6 had been added to the master data but emergency detail fallback and specialist-pack tests still stopped at pack 4.
- The former combined Chennai Dr. Ambedkar Government Law College record is now internal-only and explicitly superseded by the current Pattarai Perambudur and Pudupakkam campus records.
- PCI pharmacy-college ingestion is formally blocked instead of falling back to an aggregator for regulator approval evidence.
- Pull-request quality checks report generated drift without failing valid source changes; the dedicated same-branch sync workflow owns pre-merge generated-output commits, and the main workflow remains a recovery safeguard.
- Consolidated the duplicate School of Excellence in Law, Tamil Nadu Dr. Ambedkar Law University entry under one canonical institution ID so both earlier law batches merge into one public record.

## 2026-07-08

### Added

- Added `PROJECT_CONTEXT.md` as the project source of truth for future AI and human development.
- Added `ROADMAP.md` with sprint structure and current priorities.
- Added content completeness standard for Weeks 1–4.
- Added India institution official source registry.
- Added India institution ingestion backlog.
- Added master university data generator: `scripts/build-universities-master.mjs`.
- Added GitHub workflow to generate `data/universities.json`.
- Added design institution override batches.
- Added central university registry batches.

### Changed

- Raised SEO minimum content thresholds for public entity pages.
- Updated university directory loader to read design, university, institute and college batches.
- Updated master data generator to read all `institution-overrides*.json` files.

### Removed

- Removed empty legacy files `data/university-index.json` and `data/university-details.json`.

### Notes

- Source-limited registry records may appear in the public directory for discovery, but full indexable SEO pages remain blocked until official course, admission, fee, accreditation, outcome and content-completeness checks pass.

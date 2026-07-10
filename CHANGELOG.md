# Changelog

## 2026-07-10

### Added

- Added `scripts/institution-data-utils.mjs` as the shared source-ordering and merge policy for institution batches.
- Added `scripts/check-institution-build-freshness.mjs` to detect stale master data and coverage reports.
- Added unit tests covering source-family precedence, array preservation, empty-value protection, nested merges, and duplicate object removal.
- Added NMC medical college starter pack 3 with 40 source-limited records across 13 states and union territories.
- Added a dedicated audit file for NMC pack 3, including omitted-claim safeguards and the required official-verification pass.
- Added NMC medical college starter pack 4 with 40 source-limited records across Madhya Pradesh, Rajasthan, Bihar and Odisha.
- Added an NMC pack 4 audit that records source strength by state, omitted claims and the required institution-level verification pass.
- Added NMC medical college starter pack 5 with 40 source-limited records across Andhra Pradesh, Kerala and Telangana.
- Added an NMC pack 5 audit covering state-source strength, omitted claims and required NMC and institution-level verification.
- Added NMC medical college starter pack 6 with 40 source-limited records across Assam, Karnataka and Maharashtra.
- Added an NMC pack 6 audit covering state-source strength, omitted claims and required NMC and institution-level verification.
- Added NMC medical college starter pack 7 with 40 source-limited records across Tamil Nadu, Gujarat and Uttar Pradesh.
- Added an NMC pack 7 audit covering state-source strength, omitted claims, seven-pack canonical-name checks and detail-fallback coverage.
- Added NMC medical college starter pack 8 with 40 source-limited records across Tamil Nadu, Gujarat and Uttar Pradesh.
- Added an NMC pack 8 audit covering state-source strength, omitted claims, eight-pack canonical-name checks and detail-fallback coverage.
- Added NMC medical college starter pack 9 with 40 source-limited records across West Bengal, Chhattisgarh and Jammu and Kashmir.
- Added an NMC pack 9 audit covering state-source strength, omitted claims, nine-pack canonical-name checks and detail-fallback coverage.
- Added NMC medical college starter pack 10 with 40 source-limited records across Odisha, Haryana, Punjab, Uttarakhand, Jharkhand and Himachal Pradesh.
- Added an NMC pack 10 audit covering six-state source strength, omitted claims, ten-pack canonical-name checks and detail-fallback coverage.
- Added BCI law college starter pack 3 with 40 source-limited affiliated-college records: 27 from Tamil Nadu Dr. Ambedkar Law University and 13 from Karnataka State Law University.
- Added a BCI pack 3 audit covering source strength, omitted claims, canonical-name controls and institution-level verification requirements.
- Added COA architecture institution starter pack 1 with 40 source-limited records from the official undergraduate institution directory updated on 9 July 2026.
- Added a COA pack 1 audit covering unique institution codes, state distribution, affiliating-university context, omitted claims and current-period re-verification requirements.
- Added `data/pci-pharmacy-source-access-audit.json` to block pharmacy-college ingestion until the official PCI approved-institution source is reliably retrievable.
- Added `assets/js/university-source-transparency.js` to distinguish institution websites, admission pages and regulator registry sources.
- Added automated tests for medical, law and architecture pack integrity, volatile-claim exclusions, script loading order, detail fallback coverage and cross-pack specialist-institution slug collisions.
- Added a pull-request generated-output synchronization workflow that builds, validates and commits derived institution master, coverage, page and sitemap files to the source branch before merge.

### Changed

- Institution source files now load by data family before batch number, preventing high-numbered generic university batches from overwriting specialist institute, medical-college, law-college or professional-institution records.
- Duplicate institution arrays now merge uniquely instead of discarding previously collected streams, entrance exams, aliases or official links.
- Empty values in later source files no longer erase populated values from earlier verified records.
- The institution GitHub workflow now validates, generates, checks freshness and runs institution-specific tests before committing generated outputs.
- Regulator fallback links are no longer presented as an institution's official website; the directory now labels NMC, UGC, AICTE, BCI, eCOA/COA and other regulator sources explicitly.
- The institution detail fallback loader now covers all ten medical-college packs, all three law-college packs including the Tamil Nadu companion file, and COA architecture pack 1.
- Medical pack integrity tests now cover packs 4 through 10 and canonical public names across all ten medical packs.
- Architecture integrity tests enforce unique COA codes, affiliation context, canonical names and omission of unverified approval periods, intake, fees and outcomes.
- Corrected a release-control gap where packs 5 and 6 had been added to the master data but the emergency detail fallback and specialist-pack tests still stopped at pack 4.
- Medical and law college tests now enforce one canonical public name and ID across all active specialist packs.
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

# Changelog

## 2026-07-10

### Added

- Added `scripts/institution-data-utils.mjs` as the shared source-ordering and merge policy for institution batches.
- Added `scripts/check-institution-build-freshness.mjs` to detect stale master data and coverage reports.
- Added unit tests covering source-family precedence, array preservation, empty-value protection, nested merges, and duplicate object removal.

### Changed

- Institution source files now load by data family before batch number, preventing high-numbered generic university batches from overwriting specialist institute, medical-college, or law-college records.
- Duplicate institution arrays now merge uniquely instead of discarding previously collected streams, entrance exams, aliases, or official links.
- Empty values in later source files no longer erase populated values from earlier verified records.
- The institution GitHub workflow now validates, generates, checks freshness, and runs institution-specific tests before committing generated outputs.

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
- Updated university directory loader to read design, university, institute, and college batches.
- Updated master data generator to read all `institution-overrides*.json` files.

### Removed

- Removed empty legacy files `data/university-index.json` and `data/university-details.json`.

### Notes

- Source-limited registry records may appear in the public directory for discovery, but full indexable SEO pages remain blocked until official course, admission, fee, accreditation, outcome, and content-completeness checks pass.

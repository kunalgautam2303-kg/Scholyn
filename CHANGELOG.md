# Changelog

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

- Source-limited institution records are allowed in internal data but must remain `indexable: false` until official course, admission, fee, accreditation, placement, and content completeness checks pass.

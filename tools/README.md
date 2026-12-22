# Scholyn Tools

This directory is the target home for engineering automation:

- build tools;
- data import, normalization, indexing, enrichment, and validation;
- SEO generation and validation;
- repository and site validation;
- migrations;
- release and deployment checks;
- shared filesystem, JSON, path, and logging helpers.

The active ownership map is in [docs/core-structure.md](../docs/core-structure.md).
Five core validators/test tools now live here; their old script entry points
forward to them. For unmigrated tools, the original `scripts/` implementation
remains authoritative; existing tool aliases forward to it instead of carrying
a second implementation. Do not restore duplicate mirrors.

Shared helpers:

- `tools/shared/paths.mjs` centralizes repository path constants.
- `tools/shared/filesystem.mjs` centralizes safe filesystem reads, writes and
  tree walking.
- `tools/shared/json.mjs` centralizes JSON report and data helpers.
- `tools/shared/logger.mjs` centralizes CLI logging helpers.

Repository migration guards:

- `npm run repo:architecture` checks the scaffold, preserved public route files,
  stable npm commands, and generated-output policy.
- `npm run repo:r2` checks the documentation and local-artifact migration phase.
- `npm run repo:r3` inventories the active `scripts/` surface before script
  files move into `tools/`.
- `npm run repo:r4` inventories the active test surface before root tests move
  into categorized `tests/` lanes.
- `npm run repo:r5` checks centralized path/config coverage and inventories
  hard-coded path literals before broader refactors.
- `npm run repo:r6` checks institution directory/detail/registry/evidence
  scaffolds, JSON schema contracts, and data-loading lanes before institution
  data migration.
- `npm run repo:r7` dry-runs the institution directory shard plan from the
  current loader without writing target content files.
- `npm run repo:r7:content` validates written target institution directory and
  details JSON files against `content/institutions/schemas/`.
- `npm run repo:r7:details` plans the first capped enriched-institution details
  batch and validates written target details when they exist.
- `npm run repo:r7:details:write-fixture` validates R7 details write mode,
  loader reads, overwrite refusal, and post-write parity on an ignored fixture
  tree.
- `npm run repo:r7:write-fixture` validates R7 write mode and post-write
  parity on an ignored fixture tree.
- `npm run repo:surface` captures a before/after snapshot of public HTML routes,
  canonical URLs, sitemaps, Firebase files, and public JSON/data counts.

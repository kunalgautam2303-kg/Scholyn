# Repository Migration Guide

This guide records the non-destructive migration protocol for moving Scholyn
toward the target architecture in `docs/architecture.md`.

Current guardrail status and latest validation evidence are tracked in
`docs/repository-migration-status.md`.

## Restore Points

Before any structural migration, create an exact restore point from the current
working branch:

```bash
git checkout phase4/product-scale-mainline
git pull
git branch backup/pre-repository-restructure
git tag pre-repository-restructure
```

Publishing restore refs to GitHub is a separate write action and requires
explicit owner approval:

```bash
git push origin backup/pre-repository-restructure
git push origin pre-repository-restructure
```

Migration work should happen on:

```text
refactor/repository-architecture
```

## Safe Order

Use this sequence and stop after any failed validation:

```text
R0  Backup branch, tag, and baseline validation
R1  Create new architecture folders without moving production code
R2  Move documentation and generated/local artifacts
R3  Reorganize scripts into tools/
R4  Reorganize tests
R5  Introduce centralized path configuration
R6  Build institution directory/details architecture
R7  Migrate existing institution data gradually
R8  Migrate careers, exams, and Study Abroad data
R9  Move application code into src/
R10 Modularize JavaScript, CSS, and components
R11 Optimize static assets
R12 Stop tracking unnecessary generated files
R13 Clean up CI and repository governance
R14 Merge only after production parity validation
```

## Movement Rules

Use `git mv` for real file moves so history is preserved. A migration commit
should move one subsystem and adjust references only as needed to preserve the
same behavior.

Do not combine moves with:

- new product features;
- changed public URLs;
- changed canonical URLs;
- sitemap policy changes;
- Firebase/auth behavior changes;
- UI redesigns;
- factual institution enrichment;
- generated output rewrites unrelated to the move.

## Compatibility Rules

Existing npm commands are part of the public developer interface and must keep
working:

```bash
npm run generate
npm run validate
npm run build
npm run production:build
npm run data:validate
npm run site:validate
npm run site:syntax
npm run seo:validate
npm test
```

If an implementation file moves from `scripts/` to `tools/`, update
`package.json` so the command name remains stable.

Temporary compatibility loaders are allowed while references are migrated. Remove
legacy paths only after all callers have moved and parity checks pass.

## Validation After Each Phase

Run the narrow validator for the subsystem being moved, then run broader checks.
Examples:

```bash
npm run repo:architecture
npm run repo:r2
npm run repo:r3
npm run repo:r4
npm run repo:r5
npm run repo:r6
npm run repo:r7
npm run repo:r7:content
npm run repo:r7:details
npm run repo:r7:details:write-fixture
npm run repo:r7:write-fixture
npm run site:syntax
npm run site:validate
npm run data:aishe:validate
npm run data:institutions:validate
npm run data:phase1:validate
npm run seo:validate
npm test
npm run validate
```

Full generated-output parity should compare page counts, URL sets, canonical
URLs, sitemap entries, institution counts, public JSON indexes, Firebase
deployment files, and deployment-manifest behavior.

Capture the current public surface before moving any route, generator, data, or
SEO subsystem:

```bash
npm run repo:surface
```

When validating a generated `_site/` artifact, capture that surface explicitly:

```bash
npm run repo:surface -- --site
```

To compare a later snapshot against a saved baseline, keep the baseline under
`.artifacts/validation/` and run:

```bash
npm run repo:surface -- --compare .artifacts/validation/public-surface-baseline.json
```

R7 institution directory migration starts in dry-run mode:

```bash
npm run repo:r7
```

Only after the dry-run report has been reviewed and write scope is approved,
materialize directory shards with:

```bash
npm run repo:r7 -- --write
```

The write mode refuses to run if `content/institutions/directory/` already
contains JSON files.

R7 institution details migration is planned separately:

```bash
npm run repo:r7:details
```

The default first batch is 500 publication-index institutions. The planner
must not create detail folders for the full 70,000+ institution directory.

Validate the write path on the ignored fixture tree before materializing real
detail folders:

```bash
npm run repo:r7:details:write-fixture
```

Only after that fixture passes, materialize the approved first details batch
with:

```bash
npm run repo:r7:details -- --write
```

Write mode refuses to run if `content/institutions/details/` already contains
JSON files.

## Completion Rule

The migration is complete only when the final branch:

- keeps current public routes and Firebase behavior intact;
- keeps all core npm commands working;
- passes repository, data, SEO, site, syntax, test, and production-artifact
  validation;
- has synchronized generated output where required;
- deploys the exact validated artifact to Firebase Hosting;
- passes live manifest and smoke verification on `https://scholyn.in/`.

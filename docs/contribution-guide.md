# Scholyn Contribution Guide

This guide records the contribution rules that keep Scholyn changes reviewable
and production-safe.

## Branching

Do not restructure directly on `main`.

Repository architecture work is currently local on:

```text
refactor/repository-architecture
```

Publishing branches, tags, commits or pull requests to GitHub requires explicit
owner approval.

## Change Scope

Keep each change focused:

```text
one subsystem
one migration step
one validation story
```

Do not mix file movement with product features, route changes, SEO policy
changes, UI redesigns or factual data enrichment.

## Validation

Use the narrow validator for the subsystem being changed, then broaden as risk
increases. Common checks include:

```bash
npm run repo:architecture
npm run repo:surface
npm run site:syntax
npm run site:validate
npm run data:aishe:validate
npm run data:institutions:validate
npm run data:phase1:validate
npm run data:study-abroad:validate
npm run seo:validate
npm test
npm run validate
```

Generated-output parity should compare page counts, public paths, canonical
URLs, sitemap locs, institution counts, public JSON indexes, Firebase files and
deployment-manifest behavior.

## Data Evidence

Official regulator, government, university and institution sources are
authoritative only for claims they actually support. Missing facts must remain
missing rather than inferred from aggregators or unsupported pages.

## Generated Output

Do not commit temporary local reports. Use `.artifacts/` for local migration
evidence and `_site/` for the generated production website artifact.

Useful references:

- `docs/migration-guide.md`
- `docs/repository-migration-status.md`
- `docs/project-context.md`

# Scholyn SEO

Scholyn SEO is a source-controlled publication system, not a loose collection of
static pages.

## Publication Model

Public entity pages require enough reviewed, supported content to pass
publication gates. Thin, unofficial, generic or incomplete records must stay out
of indexable generated output and sitemaps.

The publication path is:

```text
source data
-> quality and official-source checks
-> approved public entity records
-> generated clean URLs
-> canonical metadata and JSON-LD
-> typed sitemap coverage
-> crawl and health validation
```

## Main Commands

```bash
npm run seo:pages
npm run seo:sitemaps
npm run seo:reports
npm run seo:validate
npm run seo:crawl
npm run seo:phase3-health
```

`npm run generate` remains the canonical generation entry point and includes SEO
page generation, title disambiguation, publication copy, deindexing, sitemaps and
operations reports.

## Generated Reports

Generated SEO reports live under `.seo/`. Most `.seo/` files are local or CI
artifacts, with existing tracked exceptions for manifests that current tests and
generators still require.

Do not move `.seo/` behavior into `content/`.

## Migration Rule

Moving SEO code into `tools/seo/` must preserve:

```text
public URLs
canonical URLs
sitemap entries
robots policy
noindex policy
JSON-LD behavior
tracked manifest compatibility
existing npm command names
```

After every SEO-related move, run the focused SEO validators and public-surface
comparison before continuing to another subsystem.

Useful references:

- `docs/seo-implementation.md`
- `docs/SEARCH_AI_DISCOVERY.md`
- `docs/phase3-release-controls.md`
- `docs/repository-migration-status.md`

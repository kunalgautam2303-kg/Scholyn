#!/usr/bin/env node
// Study-area pages depend on the SEO manifest for stable institution paths, so
// build them immediately before sitemap generation. This keeps the existing
// npm command surface unchanged while making Design discovery part of every
// canonical generate/build/production path.
await import('../build-study-area-directory.mjs');
await import('../validate-study-area-directory.mjs');
await import('./generate-sitemaps-core.mjs');

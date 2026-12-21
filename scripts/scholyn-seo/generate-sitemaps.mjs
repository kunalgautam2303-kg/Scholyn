#!/usr/bin/env node
// Study-area pages depend on the SEO manifest for stable institution paths, so
// build them immediately before sitemap generation. This keeps the existing
// npm command surface unchanged while making Design discovery part of every
// canonical generate/build/production path.
import { SEO_CONFIG } from './config.mjs';
import { readJsonIfExists } from './utils.mjs';
if (!process.argv.includes('--static-only')) {
  const manifest = await readJsonIfExists(SEO_CONFIG.manifestFile, { pages: [] });
  if (!manifest.pages?.some(page => page.indexable && page.url)) {
    console.warn('No generated SEO manifest: updating the static sitemap only. Run the full SEO build to regenerate entity sitemaps.');
    process.argv.push('--static-only');
  }
}
if (!process.argv.includes('--static-only')) {
  await import('../build-study-area-directory.mjs');
  await import('../validate-study-area-directory.mjs');
}
await import('./generate-sitemaps-core.mjs');

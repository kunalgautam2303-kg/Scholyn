#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { SEO_CONFIG } from './config.mjs';
import { readJsonIfExists } from './utils.mjs';

const manifest = await readJsonIfExists(SEO_CONFIG.manifestFile, { pages: [], rejected: [] });
const pages = manifest.pages || [];
const rejected = manifest.rejected || [];
const errors = [];
const warnings = [];

if (!pages.length) {
  warnings.push(`No public SEO entity pages were generated. This is acceptable when records are blocked by the content completeness gate. Rejected records: ${rejected.length}.`);
}

for (const page of pages) {
  if (!page.pathname?.startsWith('/')) errors.push(`Bad pathname for ${page.title}: ${page.pathname}`);
  if (page.url.includes('?')) errors.push(`Query-string URL is not allowed: ${page.url}`);
  if (!page.url.endsWith('/')) errors.push(`Canonical URL should end with slash: ${page.url}`);

  const html = await safeRead(page.outputFile);
  if (!html) {
    errors.push(`Missing generated file: ${page.outputFile}`);
    continue;
  }
  if (!html.includes(`<link rel="canonical" href="${page.url}">`)) errors.push(`Canonical mismatch in ${page.outputFile}`);
  if (!html.includes('BreadcrumbList')) errors.push(`Missing BreadcrumbList JSON-LD in ${page.outputFile}`);
  // Project-relative and root-relative links both resolve within the canonical site.
  const internal = [...html.matchAll(/<a\s+[^>]*?\bhref="([^"#]+)"/gi)].some(([, href]) => {
    if (!/^(?:\.\.?)?\/(?!\/)/.test(href)) return false;
    const target = new URL(href, page.url);
    return target.origin === new URL(page.url).origin && target.pathname !== page.pathname;
  });
  if (!internal) errors.push(`No crawlable internal links in ${page.outputFile}`);
  if (!/<meta name="description" content=".{40,180}">/i.test(html)) errors.push(`Missing or weak meta description in ${page.outputFile}`);
}

for (const expected of ['sitemap_index.xml', 'sitemap.xml']) {
  const file = path.join(SEO_CONFIG.outputDir, expected);
  if (!(await exists(file))) errors.push(`Missing ${expected}. Run generate-sitemaps.mjs.`);
}

if (errors.length) {
  console.error('SEO validation failed:');
  errors.slice(0, 100).forEach((error) => console.error(`- ${error}`));
  if (errors.length > 100) console.error(`...and ${errors.length - 100} more.`);
  process.exit(1);
}

warnings.forEach((warning) => console.warn(`SEO validation warning: ${warning}`));
console.log(`SEO validation passed for ${pages.length} public entity pages. Rejected by quality gate: ${rejected.length}.`);

async function safeRead(file) {
  try { return await fs.readFile(file, 'utf8'); } catch { return ''; }
}

async function exists(file) {
  try { await fs.access(file); return true; } catch { return false; }
}

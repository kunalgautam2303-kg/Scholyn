#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { SEO_CONFIG } from './config.mjs';
import { readJsonIfExists } from './utils.mjs';

const manifest = await readJsonIfExists(SEO_CONFIG.manifestFile, { pages: [] });
const pages = manifest.pages || [];
const errors = [];

if (!pages.length) errors.push('No SEO pages were generated. Check source JSON and quality gates.');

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
  if (!/<a\s+[^>]*href="\/[^"#]+/i.test(html)) errors.push(`No crawlable internal links in ${page.outputFile}`);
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

console.log(`SEO validation passed for ${pages.length} pages.`);

async function safeRead(file) {
  try { return await fs.readFile(file, 'utf8'); } catch { return ''; }
}

async function exists(file) {
  try { await fs.access(file); return true; } catch { return false; }
}

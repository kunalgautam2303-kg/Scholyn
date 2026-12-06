#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { SEO_CONFIG } from './scholyn-seo/config.mjs';
import { readJsonIfExists } from './scholyn-seo/utils.mjs';

const auditFile = path.join(path.dirname(SEO_CONFIG.manifestFile), 'semantic-publication-audit.json');
const audit = await readJsonIfExists(auditFile, null);
const manifest = await readJsonIfExists(SEO_CONFIG.manifestFile, { pages: [], rejected: [] });
const errors = [];

if (!audit) {
  errors.push(`Missing Phase 2 semantic publication audit: ${auditFile}`);
} else if (audit.status !== 'phase2-binary-publication') {
  errors.push(`Unexpected Phase 2 audit status: ${audit.status || 'missing'}`);
}

const auditRecords = audit?.records || [];
const manifestEntities = (manifest.pages || []).filter((page) => page.kind === 'entity');
const manifestByKey = new Map(manifestEntities.map((page) => [`${page.type}:${page.slug}`, page]));
const rejectedByKey = new Map((manifest.rejected || []).map((report) => [`${report.type}:${report.slug}`, report]));

for (const type of ['careers', 'exams']) {
  const records = auditRecords.filter((record) => record.type === type);
  const approved = records.filter((record) => record.decision === 'approved');
  const excluded = records.filter((record) => record.decision !== 'approved');
  const collection = SEO_CONFIG.collections[type];
  const prefix = collection.prefix.replace(/^\/+/, '');
  const sitemapFile = path.join(SEO_CONFIG.outputDir, `sitemap-${type}.xml`);
  const sitemap = await safeRead(sitemapFile);

  if (!sitemap) errors.push(`Missing Phase 2 sitemap for ${type}: ${sitemapFile}`);

  for (const record of approved) {
    const key = `${type}:${record.slug}`;
    const page = manifestByKey.get(key);
    if (!page || !page.indexable) {
      errors.push(`Approved ${type} record is missing from the indexable manifest: ${record.slug}`);
      continue;
    }

    const expectedUrl = `${SEO_CONFIG.siteUrl}${collection.prefix}/${record.slug}/`.replace(/([^:]\/)\/+/g, '$1');
    if (sitemap && !sitemap.includes(`<loc>${expectedUrl}</loc>`)) {
      errors.push(`Approved ${type} record is missing from sitemap: ${record.slug}`);
    }

    const html = await safeRead(page.outputFile);
    if (!html) {
      errors.push(`Approved ${type} page is missing: ${page.outputFile}`);
    } else if (/<meta\s+name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html)) {
      errors.push(`Approved ${type} page is incorrectly noindex: ${record.slug}`);
    }
  }

  for (const record of excluded) {
    const key = `${type}:${record.slug}`;
    if (manifestByKey.has(key)) {
      errors.push(`Excluded ${type} record leaked into the indexable manifest: ${record.slug}`);
    }

    if ((record.semanticErrors || []).length && !rejectedByKey.has(key)) {
      errors.push(`Semantic rejection is missing from the SEO rejection ledger: ${record.slug}`);
    }

    const expectedUrl = `${SEO_CONFIG.siteUrl}${collection.prefix}/${record.slug}/`.replace(/([^:]\/)\/+/g, '$1');
    if (sitemap && sitemap.includes(`<loc>${expectedUrl}</loc>`)) {
      errors.push(`Excluded ${type} record leaked into sitemap: ${record.slug}`);
    }

    const legacyFile = path.join(SEO_CONFIG.outputDir, prefix, record.slug, 'index.html');
    const html = await safeRead(legacyFile);
    if (html && !/<meta\s+name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html)) {
      errors.push(`Excluded ${type} legacy page remains indexable: ${record.slug}`);
    }
  }
}

const summary = audit?.summary || {};
if (summary.total !== auditRecords.length) {
  errors.push(`Phase 2 audit summary total ${summary.total ?? 'missing'} does not match ${auditRecords.length} records`);
}
if ((summary.approved || 0) + (summary.excluded || 0) !== auditRecords.length) {
  errors.push('Phase 2 audit decisions are not a complete approved/excluded partition');
}

if (errors.length) {
  console.error(`Phase 2 semantic publication validation failed with ${errors.length} error(s).`);
  errors.slice(0, 100).forEach((error) => console.error(`- ${error}`));
  if (errors.length > 100) console.error(`...and ${errors.length - 100} more.`);
  process.exit(1);
}

console.log(`Phase 2 semantic publication validation passed for ${auditRecords.length} career/exam records: ${summary.approved || 0} approved, ${summary.excluded || 0} excluded.`);

async function safeRead(file) {
  try {
    return await fs.readFile(file, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return '';
    throw error;
  }
}

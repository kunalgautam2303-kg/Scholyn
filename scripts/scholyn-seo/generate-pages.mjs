#!/usr/bin/env node
import path from 'node:path';
import { SEO_CONFIG } from './config.mjs';
import { loadCollections } from './data-loader.mjs';
import { qualityReport } from './content-quality.mjs';
import { absoluteUrl, ensureDir, lastmod, publicPathFor, writeFileSafe } from './utils.mjs';
import { renderEntityPage } from './renderers.mjs';

const collections = await loadCollections();
const manifest = [];
const rejected = [];

await ensureDir(SEO_CONFIG.outputDir);

for (const [type, records] of Object.entries(collections)) {
  const collectionConfig = SEO_CONFIG.collections[type];
  for (const entity of records) {
    const report = qualityReport(type, entity, collectionConfig);
    if (!report.publishable) {
      rejected.push(report);
      continue;
    }

    const pathname = publicPathFor(collectionConfig.prefix, entity.slug);
    const outputFile = path.join(SEO_CONFIG.outputDir, pathname, 'index.html');
    const html = renderEntityPage(type, entity, collections);
    await writeFileSafe(outputFile, html);

    manifest.push({
      type,
      title: report.title,
      slug: report.slug,
      pathname,
      url: absoluteUrl(SEO_CONFIG.siteUrl, pathname),
      outputFile: outputFile.replace(/\\/g, '/'),
      lastmod: lastmod(entity),
      indexable: true
    });
  }
}

await writeFileSafe(SEO_CONFIG.manifestFile, JSON.stringify({ generatedAt: new Date().toISOString(), pages: manifest, rejected }, null, 2));

console.log(`SEO pages generated: ${manifest.length}`);
console.log(`SEO records rejected by quality gate: ${rejected.length}`);
if (rejected.length) {
  console.log('First rejected records:');
  for (const item of rejected.slice(0, 10)) console.log(`- [${item.type}] ${item.title || item.slug || 'Untitled'}: ${item.errors.join('; ')}`);
}

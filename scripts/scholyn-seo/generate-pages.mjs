#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { SEO_CONFIG } from './config.mjs';
import { loadCollections } from './data-loader.mjs';
import { qualityReport } from './content-quality.mjs';
import { applyInternalLinkGraph, buildInternalLinkGraph } from './internal-links.mjs';
import { absoluteUrl, ensureDir, lastmod, publicPathFor, writeFileSafe } from './utils.mjs';
import { renderCollectionHub, renderEntityPage } from './renderers.mjs';

const loadedCollections = await loadCollections();
const rejected = [];
const reports = [];
const publishableCollections = {};

for (const [type, records] of Object.entries(loadedCollections)) {
  const collectionConfig = SEO_CONFIG.collections[type];
  publishableCollections[type] = [];
  for (const entity of records) {
    const report = qualityReport(type, entity, collectionConfig);
    reports.push(report);
    if (report.publishable) publishableCollections[type].push(entity);
    else rejected.push(report);
  }
}

const graph = buildInternalLinkGraph(publishableCollections);
const linkedCollections = applyInternalLinkGraph(publishableCollections, graph);
const manifest = [];

await ensureDir(SEO_CONFIG.outputDir);

for (const [type, records] of Object.entries(linkedCollections)) {
  const collectionConfig = SEO_CONFIG.collections[type];
  for (const entity of records) {
    const pathname = publicPathFor(collectionConfig.prefix, entity.slug);
    const outputFile = path.join(SEO_CONFIG.outputDir, pathname, 'index.html');
    const html = renderEntityPage(type, entity, linkedCollections);
    await writeFileSafe(outputFile, html);

    manifest.push({
      type,
      kind: 'entity',
      title: entity.title,
      slug: entity.slug,
      pathname,
      url: absoluteUrl(SEO_CONFIG.siteUrl, pathname),
      outputFile: outputFile.replace(/\\/g, '/'),
      lastmod: lastmod(entity),
      nextReviewAt: entity.nextReviewAt,
      reviewStatus: entity.reviewStatus,
      indexable: true,
      relatedLinks: entity._relatedLinks || []
    });
  }

  if (records.length || ['careers', 'universities'].includes(type)) {
    const hub = await createOrUpdateCollectionHub(type, records);
    if (records.length) manifest.push(hub);
  }
}

const inventory = Object.fromEntries(Object.entries(loadedCollections).map(([type, records]) => [
  type,
  {
    records: records.length,
    publishable: publishableCollections[type].length,
    rejected: records.length - publishableCollections[type].length,
    target: SEO_CONFIG.productionTargets[type] || 0
  }
]));
const generatedAt = manifest.map(page => page.lastmod).filter(Boolean).sort().at(-1) || '';

await writeFileSafe(SEO_CONFIG.manifestFile, JSON.stringify({
  generatedAt,
  policy: 'Only complete, approved, current, official-source-backed records are indexable.',
  inventory,
  pages: manifest,
  rejected
}, null, 2));

console.log(`SEO entity pages generated: ${manifest.filter((page) => page.kind === 'entity').length}`);
console.log(`SEO collection hubs generated or updated: ${manifest.filter((page) => page.kind === 'hub').length}`);
console.log(`SEO records rejected by quality gate: ${rejected.length}`);
if (rejected.length) {
  console.log('First rejected records:');
  for (const item of rejected.slice(0, 10)) console.log(`- [${item.type}] ${item.title || item.slug || 'Untitled'}: ${item.errors.join('; ')}`);
}

async function createOrUpdateCollectionHub(type, records) {
  const prefix = SEO_CONFIG.collections[type].prefix;
  const hubPath = `${prefix}/`;
  const existingHubPaths = {
    careers: path.join(SEO_CONFIG.outputDir, 'careers', 'index.html'),
    universities: path.join(SEO_CONFIG.outputDir, 'universities', 'index.html')
  };
  const outputFile = existingHubPaths[type] || path.join(SEO_CONFIG.outputDir, prefix, 'index.html');

  if (existingHubPaths[type]) {
    const current = await fs.readFile(outputFile, 'utf8');
    const block = approvedLinksBlock(type, records);
    const start = '<!-- SCHOLYN_APPROVED_LINKS_START -->';
    const end = '<!-- SCHOLYN_APPROVED_LINKS_END -->';
    const pattern = new RegExp(`${start}[\\s\\S]*?${end}`, 'i');
    const updated = records.length
      ? (pattern.test(current) ? current.replace(pattern, block) : current.replace(/<\/main>/i, `${block}\n</main>`))
      : current.replace(pattern, '');
    await writeFileSafe(outputFile, updated);
  } else {
    await writeFileSafe(outputFile, renderCollectionHub(type, records));
  }

  const mostRecent = records.map(lastmod).sort().at(-1) || '';
  return {
    type,
    kind: 'hub',
    title: `${type} hub`,
    slug: '',
    pathname: hubPath,
    url: absoluteUrl(SEO_CONFIG.siteUrl, hubPath),
    outputFile: outputFile.replace(/\\/g, '/'),
    lastmod: mostRecent,
    indexable: true
  };
}

function approvedLinksBlock(type, records) {
  const prefix = SEO_CONFIG.collections[type].prefix;
  return `<!-- SCHOLYN_APPROVED_LINKS_START -->
<section class="container" aria-labelledby="approved-${type}-title">
  <h2 id="approved-${type}-title">Verified ${type}</h2>
  <p>These pages passed Scholyn's source, completeness and freshness checks.</p>
  <ul>${records.map((record) => `<li><a href="${publicPathFor(prefix, record.slug)}">${escapeText(record.title)}</a></li>`).join('')}</ul>
</section>
<!-- SCHOLYN_APPROVED_LINKS_END -->`;
}

function escapeText(value) {
  return String(value || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

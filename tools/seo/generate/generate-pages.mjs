#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { SEO_CONFIG } from './config.mjs';
import { loadCollections } from './data-loader.mjs';
import { buildPublicationReports, publicationAuditRecord } from './publication-quality.mjs';
import { applyInternalLinkGraph, buildInternalLinkGraph } from './internal-links.mjs';
import { absoluteUrl, ensureDir, lastmod, publicPathFor, writeFileSafe } from './utils.mjs';
import { renderCollectionHub, renderEntityPage } from './renderers.mjs';

const INSTITUTION_TYPES = new Set(['universities', 'colleges']);
const PHASE2_TYPES = new Set(['careers', 'exams', 'courses']);
const MISSING_RENDERED_PROGRAMME_COPY = /(?:programme|program|course).{0,80}(?:will be added soon|not verified from official source yet|official-source review pending|pending official review|not found|not published|not available)|no current official (?:programme|program|course)/i;

const loadedCollections = await loadCollections();
const rejected = [];
const reports = [];
const semanticAuditRecords = [];
const qualityCollections = {};

for (const [type, records] of Object.entries(loadedCollections)) {
  const collectionConfig = SEO_CONFIG.collections[type];
  const publicationReports = buildPublicationReports(type, records, collectionConfig);
  qualityCollections[type] = [];

  for (let index = 0; index < records.length; index += 1) {
    const entity = records[index];
    const report = publicationReports[index];
    reports.push(report);
    if (PHASE2_TYPES.has(type)) semanticAuditRecords.push(publicationAuditRecord(type, entity, report));
    if (report.publishable) qualityCollections[type].push(entity);
    else rejected.push(report);
  }
}

// Render institution candidates once before building the final internal-link graph.
// Programme-backed institutions may have other source-limited sections, but the
// public page itself must still render a real offered-programme section.
const previewGraph = buildInternalLinkGraph(qualityCollections);
const previewCollections = applyInternalLinkGraph(qualityCollections, previewGraph);
const publishableCollections = Object.fromEntries(
  Object.keys(previewCollections).map(type => [type, []])
);

for (const [type, records] of Object.entries(previewCollections)) {
  for (const entity of records) {
    if (INSTITUTION_TYPES.has(type)) {
      const previewHtml = renderEntityPage(type, entity, previewCollections);
      if (MISSING_RENDERED_PROGRAMME_COPY.test(previewHtml)) {
        rejected.push({
          type,
          title: entity.title || entity.name || entity.slug,
          slug: entity.slug,
          publishable: false,
          errors: ['Rendered public institution profile does not expose verified offered-programme information'],
          warnings: []
        });
        continue;
      }
    }
    publishableCollections[type].push(entity);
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

    if (INSTITUTION_TYPES.has(type) && MISSING_RENDERED_PROGRAMME_COPY.test(html)) {
      throw new Error(`Institution programme-publication invariant failed after final link rendering: ${type}/${entity.slug}`);
    }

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

const institutionPublicationRecords = buildInstitutionPublicationRecords(linkedCollections);
await writeFileSafe(path.join(SEO_CONFIG.dataDir, 'generated', 'institutions', 'publication-index.json'), JSON.stringify({
  schemaVersion: 1,
  status: 'programme-verified-public-only',
  generatedAt: institutionPublicationRecords.map(record => record.lastVerifiedAt).filter(Boolean).sort().at(-1) || '',
  policy: 'Institution profiles are public when Scholyn has verified offered-programme information backed by an official programme or course source. Other fields may remain source-limited until verified.',
  requiredSections: ['offered programmes', 'official programme/course source'],
  records: institutionPublicationRecords
}, null, 2));

const phase2AuditFile = path.join(path.dirname(SEO_CONFIG.manifestFile), 'semantic-publication-audit.json');
const phase2Summary = summarizePhase2Audit(semanticAuditRecords);
await writeFileSafe(phase2AuditFile, JSON.stringify({
  schemaVersion: 1,
  status: 'phase2-binary-publication',
  policy: 'Career, exam and course entity pages are indexable only when they pass Scholyn base evidence, completeness, approval and freshness gates. Career pages additionally pass title-role, non-template and FAQ integrity checks; Course pages additionally pass non-template, malformed-copy and FAQ uniqueness checks. Every excluded record remains outside the indexable entity manifest and sitemap.',
  summary: phase2Summary,
  records: semanticAuditRecords
}, null, 2));

const inventory = Object.fromEntries(Object.entries(loadedCollections).map(([type, records]) => [
  type,
  {
    records: records.length,
    publishable: publishableCollections[type]?.length || 0,
    rejected: records.length - (publishableCollections[type]?.length || 0),
    target: SEO_CONFIG.productionTargets[type] || 0
  }
]));
const generatedAt = manifest.map(page => page.lastmod).filter(Boolean).sort().at(-1) || '';

await writeFileSafe(SEO_CONFIG.manifestFile, JSON.stringify({
  generatedAt,
  policy: 'Institution pages are indexable when offered programmes are verified from an official programme/course source. Career, exam and course entities use Phase 2 binary publication, with Career and Course semantic integrity enforced before rendering.',
  inventory,
  pages: manifest,
  rejected
}, null, 2));

console.log(`SEO entity pages generated: ${manifest.filter((page) => page.kind === 'entity').length}`);
console.log(`SEO collection hubs generated or updated: ${manifest.filter((page) => page.kind === 'hub').length}`);
console.log(`Programme-backed public institution profiles: ${institutionPublicationRecords.length}`);
console.log(`Phase 2 semantic publication: ${phase2Summary.approved} approved, ${phase2Summary.excluded} excluded across careers, exams and courses.`);
console.log(`SEO records rejected by quality gate: ${rejected.length}`);
if (rejected.length) {
  console.log('First rejected records:');
  for (const item of rejected.slice(0, 10)) console.log(`- [${item.type}] ${item.title || item.slug || 'Untitled'}: ${(item.errors || []).join('; ')}`);
}

function summarizePhase2Audit(records) {
  const summary = {
    total: records.length,
    approved: records.filter((record) => record.decision === 'approved').length,
    excluded: records.filter((record) => record.decision !== 'approved').length,
    semanticExcluded: records.filter((record) => (record.semanticErrors || []).length > 0).length,
    byType: {}
  };

  for (const type of PHASE2_TYPES) {
    const rows = records.filter((record) => record.type === type);
    summary.byType[type] = {
      total: rows.length,
      approved: rows.filter((record) => record.decision === 'approved').length,
      excluded: rows.filter((record) => record.decision !== 'approved').length,
      semanticExcluded: rows.filter((record) => (record.semanticErrors || []).length > 0).length
    };
  }
  return summary;
}

function buildInstitutionPublicationRecords(collections) {
  const records = [];
  for (const type of ['universities', 'colleges']) {
    const prefix = SEO_CONFIG.collections[type]?.prefix;
    if (!prefix) continue;
    for (const entity of collections[type] || []) {
      records.push({
        id: entity.id || entity.slug,
        slug: entity.slug,
        title: entity.title,
        aisheCode: entity.aisheCode || '',
        type,
        pathname: publicPathFor(prefix, entity.slug),
        lastVerifiedAt: entity.lastVerifiedAt || entity.lastReviewedAt || ''
      });
    }
  }
  return [...new Map(records.map(record => [`${record.type}:${record.id || record.slug}`, record])).values()]
    .sort((first, second) => String(first.title || '').localeCompare(String(second.title || '')) || String(first.id || '').localeCompare(String(second.id || '')));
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
    const start = '<!-- SCHOLYN_APPROVED_LINKS_START -->';
    const end = '<!-- SCHOLYN_APPROVED_LINKS_END -->';
    const pattern = new RegExp(`${start}[\\s\\S]*?${end}`, 'i');
    // Careers use one unified card grid. Pre-render the approved cards for
    // crawlability, then let career-library.js hydrate/search the same surface.
    if (type === 'careers') {
      let updated = current.replace(pattern, '');
      const cards = careerCardsBlock(records);
      const cardsStart = '<!-- SCHOLYN_CAREER_CARDS_START -->';
      const cardsEnd = '<!-- SCHOLYN_CAREER_CARDS_END -->';
      const cardsPattern = new RegExp(`${cardsStart}[\\s\\S]*?${cardsEnd}`, 'i');
      if (cardsPattern.test(updated)) {
        updated = updated.replace(cardsPattern, cards);
      } else {
        updated = updated.replace(
          '<div id="careerGrid" class="career-grid"></div>',
          `<div id="careerGrid" class="career-grid">\n${cards}\n</div>`
        );
      }
      await writeFileSafe(outputFile, updated);
    } else {
      const block = approvedLinksBlock(type, records);
      const updated = records.length
        ? (pattern.test(current) ? current.replace(pattern, block) : current.replace(/<\/main>/i, `${block}\n</main>`))
        : current.replace(pattern, '');
      await writeFileSafe(outputFile, updated);
    }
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
  const description = INSTITUTION_TYPES.has(type)
    ? 'These institution pages have verified offered-programme information backed by official programme or course sources.'
    : "These pages passed Scholyn's source, completeness, freshness and semantic publication checks.";
  return `<!-- SCHOLYN_APPROVED_LINKS_START -->
<section class="container" aria-labelledby="approved-${type}-title">
  <h2 id="approved-${type}-title">Verified ${type}</h2>
  <p>${description}</p>
  <ul>${records.map((record) => `<li><a href="${publicPathFor(prefix, record.slug)}">${escapeText(record.title)}</a></li>`).join('')}</ul>
</section>
<!-- SCHOLYN_APPROVED_LINKS_END -->`;
}

function careerCardsBlock(records) {
  const prefix = SEO_CONFIG.collections.careers.prefix;
  const sorted = [...records].sort((a, b) => String(a.title || '').localeCompare(String(b.title || '')));
  const cards = sorted.map((record) => {
    const domain = typeof record.domain === 'string'
      ? record.domain
      : record.domain?.name || record.identity?.careerFamily || 'Career';
    const summary = compactText(record.overview || record.summary?.oneLine || '', 150);
    const eligibility = compactText(record.eligibility || '', 72);
    return `<article class="career-card library-item" data-search-text="${escapeText([record.title, domain, summary, eligibility].filter(Boolean).join(' ').toLowerCase())}">
  <span class="career-tag">${escapeText(domain)}</span>
  <h3>${escapeText(record.title)}</h3>
  <p>${escapeText(summary)}</p>
  <div class="career-meta"><span><i class="bi bi-patch-check"></i> Source-reviewed profile</span>${eligibility ? `<span><i class="bi bi-mortarboard"></i> ${escapeText(eligibility)}</span>` : ''}</div>
  <a href="${publicPathFor(prefix, record.slug)}">View Career <i class="bi bi-arrow-right"></i></a>
</article>`;
  }).join('\n');
  return `<!-- SCHOLYN_CAREER_CARDS_START -->\n${cards}\n<!-- SCHOLYN_CAREER_CARDS_END -->`;
}

function compactText(value, limit) {
  const text = String(value || '').replace(/\\s+/g, ' ').trim();
  return text.length <= limit ? text : `${text.slice(0, limit).trim()}...`;
}

function escapeText(value) {
  return String(value || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

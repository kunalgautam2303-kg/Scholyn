#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { SEO_CONFIG } from './config.mjs';
import { loadCollections } from './data-loader.mjs';
import { buildPublicationReports, publicationAuditRecord } from './publication-quality.mjs';
import { applyInternalLinkGraph, buildInternalLinkGraph } from './internal-links.mjs';
import { absoluteUrl, ensureDir, lastmod, publicPathFor, withDocumentLineEndings, writeFileSafe } from './utils.mjs';
import { renderCollectionHub, renderEntityPage } from './renderers.mjs';
import { isGovernmentPublicExam, publicEducationPolicyText } from '../public-education-policy.mjs';
import { selectUniversityDiscoveryRecords } from './university-discovery.mjs';
import { buildPublicSearchIndex } from './public-search-index.mjs';
import { addRoadmapHub } from '../skills-roadmap-links.mjs';

const INSTITUTION_TYPES = new Set(['universities', 'colleges']);
const PHASE2_TYPES = new Set(['careers', 'exams', 'courses', 'questions', 'compare']);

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
    if (type === 'exams' && !isGovernmentPublicExam(entity)) {
      const policyError = 'Excluded by Scholyn government/public examination publication policy.';
      report.semanticErrors = [...new Set([...(report.semanticErrors || []), policyError])];
      report.errors = [...new Set([...(report.errors || []), policyError])];
      report.publishable = false;
    }
    reports.push(report);
    if (PHASE2_TYPES.has(type)) semanticAuditRecords.push(publicationAuditRecord(type, entity, report));
    if (report.publishable) qualityCollections[type].push(entity);
    else rejected.push(report);
  }
}

const publishableCollections = qualityCollections;
const renderableCollections = Object.fromEntries(Object.entries(publishableCollections).map(([type, records]) => [
  type,
  INSTITUTION_TYPES.has(type) ? records.filter(hasInstitutionDetailContent) : records
]));

// The complete institution catalogue is published by the Phase 1 catalogue
// builder. This SEO pass keeps the existing rich, course-bearing clean URLs,
// while basic AISHE identities use their /institutions/... profile and other
// basic canonical records use the existing dynamic details route. Rendering
// only records with detail content avoids duplicating more than 70,000 pages.
const graph = buildInternalLinkGraph(renderableCollections);
const linkedCollections = applyInternalLinkGraph(renderableCollections, graph);
const manifest = [];

// One small browser index, generated from the same approved canonical records
// that generate entity pages. This prevents a homepage search from promising
// Course/Exam results but directing students to an unrelated Career search.
const publicSearchIndex = buildPublicSearchIndex(linkedCollections);
await writeFileSafe(path.join(SEO_CONFIG.dataDir, 'generated', 'public-search-index.json'),
  JSON.stringify(publicSearchIndex, null, 2) + '\n');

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

const institutionPublicationRecords = buildInstitutionPublicationRecords(publishableCollections);
const institutionCoverage = summarizeInstitutionCoverage(institutionPublicationRecords);
await writeFileSafe(path.join(SEO_CONFIG.dataDir, 'generated', 'institutions', 'publication-index.json'), JSON.stringify({
  schemaVersion: 1,
  status: 'government-public-only',
  generatedAt: institutionPublicationRecords.map(record => record.lastVerifiedAt).filter(Boolean).sort().at(-1) || '',
  policy: publicEducationPolicyText(),
  publicationControls: {
    governmentPublicInstitutionsOnly: true,
    privateInstitutionsPublished: false,
    governmentPublicExamsOnly: true,
    privateUniversityEntranceTestsPublished: false,
    unsupportedDeepClaimsPublished: false
  },
  requiredSections: ['institution identity'],
  coverage: institutionCoverage,
  recordScope: 'course-detail-path-overrides',
  records: institutionPublicationRecords.filter(record => record.profileKind === 'course-detail')
}, null, 2));

const phase2AuditFile = path.join(path.dirname(SEO_CONFIG.manifestFile), 'semantic-publication-audit.json');
const phase2Summary = summarizePhase2Audit(semanticAuditRecords);
await writeFileSafe(phase2AuditFile, JSON.stringify({
  schemaVersion: 1,
  status: 'phase2-binary-publication',
  policy: 'Career, exam, course and Question entity pages are indexable only when they pass Scholyn base evidence, completeness, approval and freshness gates. Careers, Courses, Exams and Questions also pass type-specific semantic integrity checks. Every excluded record remains outside the indexable entity manifest and sitemap.',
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
  policy: `Government/public institution and examination publication scope. ${publicEducationPolicyText()} Career, course and Question entities continue to use binary quality publication controls with type-specific semantic integrity.`,
  inventory,
  pages: manifest,
  rejected
}, null, 2));

console.log(`SEO entity pages generated: ${manifest.filter((page) => page.kind === 'entity').length}`);
console.log(`SEO collection hubs generated or updated: ${manifest.filter((page) => page.kind === 'hub').length}`);
console.log(`Government/public institution profiles: ${institutionPublicationRecords.length}`);
console.log(`Semantic publication: ${phase2Summary.approved} approved, ${phase2Summary.excluded} excluded across careers, exams, courses and questions.`);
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
      const pathname = institutionProfilePath(entity, prefix);
      records.push({
        id: entity.id || entity.slug,
        slug: entity.slug,
        title: entity.title,
        aisheCode: entity.aisheCode || '',
        type,
        pathname,
        profileKind: hasInstitutionDetailContent(entity)
          ? 'course-detail'
          : entity.aisheCode
            ? 'basic-aishe-profile'
            : 'basic-dynamic-profile',
        lastVerifiedAt: entity.lastVerifiedAt || entity.lastReviewedAt || ''
      });
    }
  }
  return [...new Map(records.map(record => [`${record.type}:${record.id || record.slug}`, record])).values()]
    .sort((first, second) => String(first.title || '').localeCompare(String(second.title || '')) || String(first.id || '').localeCompare(String(second.id || '')));
}

function summarizeInstitutionCoverage(records) {
  const byProfileKind = Object.fromEntries([
    'course-detail',
    'basic-aishe-profile',
    'basic-dynamic-profile'
  ].map(kind => [kind, records.filter(record => record.profileKind === kind).length]));
  return {
    publicProfileCount: records.length,
    courseDetailProfileCount: byProfileKind['course-detail'],
    basicAisheProfileCount: byProfileKind['basic-aishe-profile'],
    basicDynamicProfileCount: byProfileKind['basic-dynamic-profile']
  };
}

function institutionProfilePath(entity, prefix) {
  if (hasInstitutionDetailContent(entity)) return publicPathFor(prefix, entity.slug);
  const aisheCode = String(entity?.aisheCode || '').trim().toLowerCase();
  if (/^[ucs]-\d+$/i.test(aisheCode)) {
    const segment = aisheCode.startsWith('u-')
      ? 'universities'
      : aisheCode.startsWith('c-')
        ? 'colleges'
        : 'standalone-institutions';
    return `/institutions/${segment}/${aisheCode}/`;
  }
  return `/universities/details.html?id=${encodeURIComponent(entity.id || entity.slug)}`;
}

function hasInstitutionDetailContent(entity) {
  return asArray(entity?.coursesOffered || entity?.programs || entity?.programmes || entity?.courses).length > 0;
}

function asArray(value) {
  return Array.isArray(value) ? value : value ? [value] : [];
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
      const cards = withDocumentLineEndings(careerCardsBlock(records), current);
      const cardsStart = '<!-- SCHOLYN_CAREER_CARDS_START -->';
      const cardsEnd = '<!-- SCHOLYN_CAREER_CARDS_END -->';
      const cardsPattern = new RegExp(`${cardsStart}[\\s\\S]*?${cardsEnd}`, 'i');
      if (cardsPattern.test(updated)) {
        updated = updated.replace(cardsPattern, cards);
      } else {
        updated = updated.replace(
          '<div id="careerGrid" class="career-grid"></div>',
          withDocumentLineEndings(`<div id="careerGrid" class="career-grid">\n${cards}\n</div>`, current)
        );
      }
      await writeFileSafe(outputFile, addRoadmapHub(updated, type));
    } else {
      const block = withDocumentLineEndings(approvedLinksBlock(type, records), current);
      const updated = records.length
        ? (pattern.test(current) ? current.replace(pattern, block) : current.replace(/<\/main>/i, `${block}\n</main>`))
        : current.replace(pattern, '');
      await writeFileSafe(outputFile, addRoadmapHub(updated, type));
    }
  } else {
    await writeFileSafe(outputFile, addRoadmapHub(renderCollectionHub(type, records), type));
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
  const discoveryRecords = type === 'universities' ? selectUniversityDiscoveryRecords(records) : records;
  const prefix = SEO_CONFIG.collections[type].prefix;
  const description = INSTITUTION_TYPES.has(type)
    ? 'These public institution profiles show the information currently available in Scholyn and are improved over time.'
    : "These pages passed Scholyn's source, completeness, freshness and semantic publication checks.";
  return `<!-- SCHOLYN_APPROVED_LINKS_START -->
<section class="container" aria-labelledby="approved-${type}-title">
  <h2 id="approved-${type}-title">Available ${type}</h2>
  <p>${description}</p>
  <ul>${discoveryRecords.map((record) => `<li><a href="${publicPathFor(prefix, record.slug)}">${escapeText(record.title)}</a></li>`).join('')}</ul>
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

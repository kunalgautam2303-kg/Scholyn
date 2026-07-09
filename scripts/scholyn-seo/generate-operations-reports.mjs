#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { SEO_CONFIG } from './config.mjs';
import { loadCollections } from './data-loader.mjs';
import { ensureDir, readJsonIfExists, slugify, writeFileSafe } from './utils.mjs';

const manifest = await readJsonIfExists(SEO_CONFIG.manifestFile, { pages: [], rejected: [], inventory: {} });
const deindexReport = await readJsonIfExists('.seo/deindexed-pages.json', { changed: [], alreadyNoindex: [] });
const entityPages = (manifest.pages || []).filter((page) => page.kind === 'entity' && page.indexable);
const hubPages = (manifest.pages || []).filter((page) => page.kind === 'hub' && page.indexable);
const collections = await loadCollections();
const searchRows = await readSearchConsoleRows('ops/search-console-weekly.csv');

const freshness = buildFreshnessReport(entityPages, manifest.rejected || []);
const links = buildInternalLinkReport(entityPages, hubPages);
const indexing = buildIndexingPriority(entityPages, hubPages);
const questionBacklog = buildQuestionBacklog(collections, 250);
const pageAudit = await auditGeneratedPages(entityPages);
const weekly = buildWeeklyReport({
  manifest,
  entityPages,
  hubPages,
  deindexReport,
  freshness,
  links,
  pageAudit,
  searchRows
});

await ensureDir('.seo');
await Promise.all([
  writeFileSafe('.seo/freshness-report.json', JSON.stringify(freshness, null, 2)),
  writeFileSafe('.seo/internal-link-report.json', JSON.stringify(links, null, 2)),
  writeFileSafe('.seo/indexing-priority.json', JSON.stringify(indexing, null, 2)),
  writeFileSafe('.seo/question-research-backlog.json', JSON.stringify(questionBacklog, null, 2)),
  writeFileSafe('.seo/weekly-search-report.json', JSON.stringify(weekly, null, 2)),
  writeFileSafe('.seo/weekly-search-report.md', renderWeeklyMarkdown(weekly))
]);

console.log(`Operations reports generated. Priority URLs: ${indexing.queue.length}. Freshness overdue: ${freshness.overdue.length}. Question research candidates: ${questionBacklog.candidates.length}.`);

function buildFreshnessReport(pages, rejected) {
  const today = new Date().toISOString().slice(0, 10);
  const overdue = pages.filter((page) => page.nextReviewAt && page.nextReviewAt < today);
  const dueSoon = pages.filter((page) => page.nextReviewAt && page.nextReviewAt >= today && daysBetween(today, page.nextReviewAt) <= 30);
  const missing = pages.filter((page) => !page.nextReviewAt || !page.lastmod);
  const staleRejected = rejected.filter((report) => report.errors?.some((error) => /Freshness review is overdue|Missing nextReviewAt|Missing lastVerifiedAt/.test(error)));
  return {
    generatedAt: new Date().toISOString(),
    policyDays: SEO_CONFIG.freshness,
    publishedCount: pages.length,
    overdue,
    dueSoon,
    missing,
    staleRejectedCount: staleRejected.length,
    staleRejected: staleRejected.slice(0, 500)
  };
}

function buildInternalLinkReport(pages, hubs) {
  const inbound = new Map(pages.map((page) => [page.pathname, []]));
  for (const page of pages) {
    for (const link of page.relatedLinks || []) {
      if (inbound.has(link.href)) inbound.get(link.href).push(page.pathname);
    }
  }
  for (const hub of hubs) {
    for (const page of pages.filter((candidate) => candidate.type === hub.type)) {
      inbound.get(page.pathname)?.push(hub.pathname);
    }
  }
  const pageLinks = pages.map((page) => ({
    pathname: page.pathname,
    type: page.type,
    outboundCount: (page.relatedLinks || []).length + 2,
    inboundCount: (inbound.get(page.pathname) || []).length,
    inboundFrom: [...new Set(inbound.get(page.pathname) || [])]
  }));
  return {
    generatedAt: new Date().toISOString(),
    publicEntityCount: pages.length,
    orphanCount: pageLinks.filter((page) => page.inboundCount === 0).length,
    orphans: pageLinks.filter((page) => page.inboundCount === 0),
    pages: pageLinks
  };
}

function buildIndexingPriority(pages, hubs) {
  const fixed = [
    { type: 'static', kind: 'hub', title: 'Scholyn Home', url: `${SEO_CONFIG.siteUrl}/`, pathname: '/', score: 1200 },
    { type: 'careers', kind: 'hub', title: 'Career Library', url: `${SEO_CONFIG.siteUrl}/careers/`, pathname: '/careers/', score: 1150 },
    { type: 'exams', kind: 'hub', title: 'Entrance Exam Library', url: `${SEO_CONFIG.siteUrl}/careers/exams.html`, pathname: '/careers/exams.html', score: 1125 },
    { type: 'universities', kind: 'hub', title: 'University Directory', url: `${SEO_CONFIG.siteUrl}/universities/`, pathname: '/universities/', score: 1100 }
  ];
  const typeScore = { questions: 900, careers: 850, exams: 825, universities: 700, colleges: 700, courses: 675, compare: 625, guides: 600 };
  const pageItems = [...hubs, ...pages].map((page) => ({
    type: page.type,
    kind: page.kind,
    title: page.title,
    url: page.url,
    pathname: page.pathname,
    score: (typeScore[page.type] || 500) + (page.kind === 'hub' ? 150 : 0)
  }));
  const queue = [...new Map([...fixed, ...pageItems].map((item) => [item.url, item])).values()]
    .sort((a, b) => b.score - a.score || a.url.localeCompare(b.url))
    .map((item, index) => ({
      priority: index + 1,
      tier: index < 10 ? 'manual-indexing-candidate' : index < 75 ? 'high-priority-sitemap' : 'sitemap-and-internal-links',
      status: 'not-submitted',
      ...item
    }));
  return {
    generatedAt: new Date().toISOString(),
    policy: 'Request manual indexing only for a small highest-value set; use sitemaps and internal links for scale.',
    queue
  };
}

function buildQuestionBacklog(allCollections, limit) {
  const seeds = [
    ['can-pcb-student-do-btech', 'Can a PCB student do BTech?', 'eligibility-switch'],
    ['best-stream-for-ui-ux', 'Which stream is best for UI UX design?', 'stream-choice'],
    ['commerce-student-study-psychology', 'Can a commerce student study psychology?', 'eligibility-switch'],
    ['cuet-subjects-for-bba', 'Which CUET subjects are required for BBA?', 'exam-subjects'],
    ['what-if-i-fail-jee', 'What should I do if I do not qualify JEE?', 'backup-pathways']
  ].map(([id, question, cluster]) => candidate(id, question, cluster, 'strategy-brief'));

  const templates = {
    careers: [
      ['subjects', (title) => `Which Class 11 subjects help prepare for ${title}?`],
      ['entrance-exams', (title) => `Which entrance exams can lead to ${title}?`],
      ['skills', (title) => `What skills should a school student build for ${title}?`],
      ['comparison', (title) => `How should students compare ${title} with related careers?`]
    ],
    exams: [
      ['eligibility', (title) => `Who is eligible for ${title}?`],
      ['course-access', (title) => `Which courses and institutions accept ${title}?`],
      ['preparation', (title) => `How should a Class 11 or 12 student plan for ${title}?`],
      ['counselling', (title) => `What happens after the ${title} result?`]
    ],
    universities: [
      ['verification', (title) => `How can students verify courses and fees at ${title}?`],
      ['admission-checklist', (title) => `What should students check before applying to ${title}?`]
    ]
  };

  const generated = [];
  for (const [type, typeTemplates] of Object.entries(templates)) {
    for (const entity of allCollections[type] || []) {
      for (const [cluster, makeQuestion] of typeTemplates) {
        const question = makeQuestion(entity.title);
        generated.push({
          ...candidate(slugify(question), question, cluster, 'entity-graph-hypothesis'),
          relatedEntity: entity.title,
          relatedEntityType: type,
          relatedEntitySlug: entity.slug
        });
      }
    }
  }

  const candidates = [...new Map([...seeds, ...generated].map((item) => [item.id, item])).values()].slice(0, limit);
  return {
    generatedAt: new Date().toISOString(),
    target: limit,
    warning: 'Candidates are research hypotheses, not publishable pages. Add real demand evidence, an original answer and verified primary sources before approval.',
    acceptedDemandSignals: ['Search Console query', 'student or counsellor question', 'search autocomplete observation', 'forum language observation', 'official admission document', 'school outreach note'],
    candidates
  };
}

function candidate(id, question, cluster, origin) {
  return {
    id,
    question,
    cluster,
    origin,
    demandEvidence: [],
    primarySourcePlan: [],
    relatedEntity: '',
    status: 'research-needed',
    reviewStatus: 'draft',
    indexable: false
  };
}

async function auditGeneratedPages(pages) {
  const rows = [];
  const titleMap = new Map();
  for (const page of pages) {
    const html = await fs.readFile(page.outputFile, 'utf8');
    const title = html.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.trim() || '';
    const description = html.match(/<meta\s+name="description"\s+content="([^"]*)"/i)?.[1]?.trim() || '';
    const canonical = html.match(/<link\s+rel="canonical"\s+href="([^"]*)"/i)?.[1] || '';
    titleMap.set(title, [...(titleMap.get(title) || []), page.pathname]);
    rows.push({
      pathname: page.pathname,
      title,
      descriptionLength: description.length,
      canonical,
      hasBreadcrumbSchema: html.includes('"BreadcrumbList"'),
      hasVisibleLastReviewed: /Last reviewed:/i.test(html)
    });
  }
  return {
    pages: rows,
    duplicateTitles: [...titleMap.entries()].filter(([title, paths]) => title && paths.length > 1).map(([title, paths]) => ({ title, paths })),
    missingDescriptions: rows.filter((row) => row.descriptionLength < 40 || row.descriptionLength > 180),
    canonicalMismatches: rows.filter((row) => row.canonical !== `${SEO_CONFIG.siteUrl}${row.pathname}`)
  };
}

function buildWeeklyReport(input) {
  const zeroImpression = input.searchRows.filter((row) => Number(row.impressions || 0) === 0);
  const discoveredNotIndexed = input.searchRows.filter((row) => row.indexStatus === 'discovered-not-indexed');
  const crawledNotIndexed = input.searchRows.filter((row) => row.indexStatus === 'crawled-not-indexed');
  const totals = input.searchRows.reduce((sum, row) => ({
    impressions: sum.impressions + Number(row.impressions || 0),
    clicks: sum.clicks + Number(row.clicks || 0),
    conversions: sum.conversions + Number(row.conversions || 0)
  }), { impressions: 0, clicks: 0, conversions: 0 });
  return {
    generatedAt: new Date().toISOString(),
    inputRows: input.searchRows.length,
    totals: {
      ...totals,
      ctr: totals.impressions ? Number((totals.clicks / totals.impressions).toFixed(4)) : 0,
      publicEntityPages: input.entityPages.length,
      publicHubs: input.hubPages.length,
      deindexedWeakPages: new Set([...(input.deindexReport.changed || []), ...(input.deindexReport.alreadyNoindex || [])]).size
    },
    coverage: input.manifest.inventory || {},
    indexing: {
      discoveredNotIndexed,
      crawledNotIndexed,
      zeroImpression
    },
    quality: {
      overdueFreshness: input.freshness.overdue.length,
      dueSoonFreshness: input.freshness.dueSoon.length,
      orphanPages: input.links.orphanCount,
      duplicateTitles: input.pageAudit.duplicateTitles,
      missingDescriptions: input.pageAudit.missingDescriptions,
      canonicalMismatches: input.pageAudit.canonicalMismatches
    },
    actions: recommendedActions(input, { zeroImpression, discoveredNotIndexed, crawledNotIndexed })
  };
}

function recommendedActions(input, search) {
  const actions = [];
  if (!input.searchRows.length) actions.push('Export the latest Search Console page/query data into ops/search-console-weekly.csv.');
  if (input.freshness.overdue.length) actions.push(`Review or deindex ${input.freshness.overdue.length} overdue factual pages.`);
  if (input.links.orphanCount) actions.push(`Add inbound links to ${input.links.orphanCount} orphan pages.`);
  if (search.crawledNotIndexed.length) actions.push(`Improve ${search.crawledNotIndexed.length} crawled-not-indexed pages before publishing new long-tail pages.`);
  if (search.zeroImpression.length) actions.push(`Review ${search.zeroImpression.length} zero-impression pages for intent mismatch, duplication or weak depth.`);
  if (!actions.length) actions.push('Continue the approved research, publication and refresh queue.');
  return actions;
}

async function readSearchConsoleRows(file) {
  try {
    const text = await fs.readFile(file, 'utf8');
    const [headerLine, ...lines] = text.trim().split(/\r?\n/).filter(Boolean);
    if (!headerLine) return [];
    const headers = headerLine.split(',').map((value) => value.trim());
    return lines.map((line) => Object.fromEntries(line.split(',').map((value, index) => [headers[index], value.trim()])));
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

function renderWeeklyMarkdown(report) {
  return `# Scholyn Weekly Search + AI Discovery Report

Generated: ${report.generatedAt}

## Snapshot

- Public entity pages: ${report.totals.publicEntityPages}
- Public collection hubs: ${report.totals.publicHubs}
- Weak/unapproved pages held at noindex: ${report.totals.deindexedWeakPages}
- Search Console rows imported: ${report.inputRows}
- Impressions: ${report.totals.impressions}
- Clicks: ${report.totals.clicks}
- CTR: ${(report.totals.ctr * 100).toFixed(2)}%
- Account creations/conversions: ${report.totals.conversions}

## Quality

- Overdue freshness reviews: ${report.quality.overdueFreshness}
- Due within 30 days: ${report.quality.dueSoonFreshness}
- Orphan public pages: ${report.quality.orphanPages}
- Duplicate titles: ${report.quality.duplicateTitles.length}
- Weak descriptions: ${report.quality.missingDescriptions.length}
- Canonical mismatches: ${report.quality.canonicalMismatches.length}

## Monday actions

${report.actions.map((action) => `- ${action}`).join('\n')}
`;
}

function daysBetween(first, second) {
  return Math.ceil((Date.parse(`${second}T00:00:00Z`) - Date.parse(`${first}T00:00:00Z`)) / 86400000);
}

#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { SEO_CONFIG } from './scholyn-seo/config.mjs';

const ROOT = process.cwd();
const REPORT = path.join(ROOT, '.seo', 'phase3-health.json');
const MANIFEST = path.resolve(ROOT, SEO_CONFIG.manifestFile);
const SITEMAP_INDEX = path.join(ROOT, 'sitemap_index.xml');
const CORE_PAGES = [
  'index.html',
  'careers/index.html',
  'careers/exams.html',
  'courses/index.html',
  'courses/barch/index.html',
  'assessment/index.html',
  'careers/guides.html',
  'student/dashboard.html',
  'counselor/dashboard.html',
  'school/dashboard.html',
  'counselor-academy/index.html'
];
const MAX_SINGLE_LOCAL_JS_BYTES = Number(process.env.SCHOLYN_MAX_SINGLE_JS_BYTES || 550_000);
const MAX_CORE_PAGE_LOCAL_JS_BYTES = Number(process.env.SCHOLYN_MAX_PAGE_JS_BYTES || 900_000);
const BUILD_ONLY_PREFIXES = ['_site/', 'tmp/', 'coverage/', 'artifacts/', 'reports/generated/', '.codex-qa/'];
const MAX_TRACKED_BUILD_ONLY_BYTES = 5_000_000;

const errors = [];
const warnings = [];
const manifest = await readJson(MANIFEST, { pages: [] });
const indexablePages = (manifest.pages || []).filter(page => page?.indexable && page?.url && !String(page.url).includes('?'));
const sitemapState = await auditSitemaps(indexablePages);
const pageState = await auditCanonicalAndStructuredData(indexablePages);
const performanceState = await auditPerformance();
const repositoryState = await auditRepositoryHealth();
const freshnessState = auditFreshness(indexablePages);

const report = {
  schemaVersion: 1,
  policy: 'phase3-seo-performance-repository-health',
  sitemap: sitemapState,
  canonicalAndStructuredData: pageState,
  performance: performanceState,
  repository: repositoryState,
  crawlAndFreshness: freshnessState,
  errors: [...errors],
  warnings: [...warnings]
};

await fs.mkdir(path.dirname(REPORT), { recursive: true });
await fs.writeFile(REPORT, `${JSON.stringify(report, null, 2)}\n`);

if (errors.length) {
  console.error(`Phase 3 health validation failed with ${errors.length} error(s).`);
  for (const error of errors.slice(0, 80)) console.error(`- ${error}`);
  process.exit(1);
}

console.log(`Phase 3 health validation passed: ${sitemapState.uniqueManagedUrls} managed sitemap URL(s), ${pageState.checkedPages} canonical page(s), ${performanceState.corePagesChecked} core performance page(s).`);

async function auditSitemaps(pages) {
  const xml = await readText(SITEMAP_INDEX);
  const childUrls = extractLocs(xml);
  const childFiles = childUrls.map(url => pathnameFromUrl(url).replace(/^\//, '')).filter(Boolean);
  const managedUrlCounts = new Map();
  const childSummaries = [];

  for (const file of childFiles) {
    const childPath = path.join(ROOT, file);
    const childXml = await readText(childPath);
    const urls = extractLocs(childXml);
    if (!urls.length) errors.push(`Sitemap index includes empty child sitemap: ${file}`);
    childSummaries.push({ file, urls: urls.length });
    if (file === 'sitemap-study-abroad.xml' || file.startsWith('sitemap-institution')) continue;
    for (const url of urls) managedUrlCounts.set(url, (managedUrlCounts.get(url) || 0) + 1);
  }

  const careerApproved = pages.filter(page => page.type === 'careers').length;
  const courseHubUrl = `${SEO_CONFIG.siteUrl}/courses/`;
  const courseEntityUrls = new Set(
    pages
      .filter(page => page.type === 'courses')
      .map(page => page.url)
      .filter(url => url && url !== courseHubUrl)
  );
  const courseManagedUrls = new Set(courseEntityUrls);
  if (courseEntityUrls.size > 0) courseManagedUrls.add(courseHubUrl);

  const expected = new Set([
    `${SEO_CONFIG.siteUrl}/`,
    `${SEO_CONFIG.siteUrl}/careers/`,
    `${SEO_CONFIG.siteUrl}/careers/exams.html`,
    `${SEO_CONFIG.siteUrl}/universities/`,
    ...courseManagedUrls,
    ...pages.map(page => page.url)
  ]);

  for (const url of expected) {
    const count = managedUrlCounts.get(url) || 0;
    if (count !== 1) errors.push(`Approved canonical URL must appear in exactly one managed sitemap; found ${count}: ${url}`);
  }

  for (const [url, count] of managedUrlCounts) {
    if (count !== 1) errors.push(`Duplicate managed sitemap URL (${count} copies): ${url}`);
  }

  const careerSitemap = childSummaries.find(item => item.file === 'sitemap-careers.xml');
  const courseSitemap = childSummaries.find(item => item.file === 'sitemap-courses.xml');
  if (careerApproved > 0 && !careerSitemap) errors.push('Approved Career pages exist but sitemap-careers.xml is not indexed.');
  if (courseEntityUrls.size > 0 && !courseSitemap) errors.push('Approved Course pages exist but sitemap-courses.xml is not indexed.');
  if (courseEntityUrls.size > 0 && courseSitemap && courseSitemap.urls !== courseManagedUrls.size) {
    errors.push(`Course sitemap must contain the Course Library hub plus every approved Course page; expected ${courseManagedUrls.size}, found ${courseSitemap.urls}.`);
  }

  return {
    childSitemaps: childSummaries,
    uniqueManagedUrls: managedUrlCounts.size,
    expectedManagedUrls: expected.size,
    approvedCareers: careerApproved,
    approvedCourses: courseEntityUrls.size,
    managedCourseUrls: courseManagedUrls.size
  };
}

async function auditCanonicalAndStructuredData(pages) {
  let structuredBlocks = 0;
  let checkedPages = 0;
  const byType = {};

  for (const page of pages) {
    const outputFile = resolveOutputFile(page);
    if (!outputFile) continue;
    const html = await readText(outputFile);
    checkedPages += 1;
    byType[page.type || 'unknown'] = (byType[page.type || 'unknown'] || 0) + 1;

    const canonical = html.match(/<link\b[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["'][^>]*>/i)?.[1]
      || html.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*rel=["']canonical["'][^>]*>/i)?.[1]
      || '';
    if (canonical !== page.url) errors.push(`Canonical mismatch for ${page.url}: ${canonical || '(missing)'}`);

    for (const match of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
      structuredBlocks += 1;
      const payload = decodeHtmlEntities(match[1]).trim();
      if (!payload) continue;
      try {
        JSON.parse(payload);
      } catch (error) {
        errors.push(`Invalid JSON-LD on ${page.url}: ${error.message}`);
      }
    }
  }

  return { checkedPages, structuredDataBlocks: structuredBlocks, pagesByType: byType };
}

async function auditPerformance() {
  const jsFiles = await walk(path.join(ROOT, 'assets', 'js'));
  const jsSizes = [];
  for (const file of jsFiles.filter(file => file.endsWith('.js'))) {
    const stat = await fs.stat(file);
    const relative = rel(file);
    jsSizes.push({ file: relative, bytes: stat.size });
    if (stat.size > MAX_SINGLE_LOCAL_JS_BYTES) errors.push(`Local JavaScript bundle exceeds ${MAX_SINGLE_LOCAL_JS_BYTES} bytes: ${relative} (${stat.size})`);
  }
  jsSizes.sort((a, b) => b.bytes - a.bytes);

  const pageBudgets = [];
  for (const page of CORE_PAGES) {
    const full = path.join(ROOT, page);
    if (!(await exists(full))) continue;
    const html = await readText(full);
    const scripts = [...html.matchAll(/<script\b[^>]*src=["']([^"']+)["'][^>]*>/gi)].map(match => match[1]);
    let bytes = 0;
    const local = [];
    for (const src of scripts) {
      if (/^(?:https?:)?\/\//i.test(src)) continue;
      const localPath = path.resolve(path.dirname(full), src.split(/[?#]/)[0]);
      if (!(await exists(localPath))) continue;
      const stat = await fs.stat(localPath);
      bytes += stat.size;
      local.push({ src, bytes: stat.size });
    }
    if (bytes > MAX_CORE_PAGE_LOCAL_JS_BYTES) errors.push(`Core page local-JS budget exceeds ${MAX_CORE_PAGE_LOCAL_JS_BYTES} bytes: ${page} (${bytes})`);
    pageBudgets.push({ page, localJavaScriptBytes: bytes, scripts: local });
  }

  return {
    maxSingleLocalJavaScriptBytes: MAX_SINGLE_LOCAL_JS_BYTES,
    maxCorePageLocalJavaScriptBytes: MAX_CORE_PAGE_LOCAL_JS_BYTES,
    largestLocalJavaScript: jsSizes.slice(0, 15),
    corePagesChecked: pageBudgets.length,
    corePageBudgets: pageBudgets
  };
}

async function auditRepositoryHealth() {
  let tracked = [];
  try {
    tracked = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
  } catch (error) {
    warnings.push(`Could not inspect tracked files: ${error.message}`);
  }
  const oversizedBuildOnly = [];
  for (const file of tracked) {
    const normalized = file.replace(/\\/g, '/');
    if (!BUILD_ONLY_PREFIXES.some(prefix => normalized.startsWith(prefix))) continue;
    const full = path.join(ROOT, file);
    if (!(await exists(full))) continue;
    const stat = await fs.stat(full);
    if (stat.size > MAX_TRACKED_BUILD_ONLY_BYTES) {
      oversizedBuildOnly.push({ file: normalized, bytes: stat.size });
      errors.push(`Build-only/derived file should not live in normal Git history: ${normalized} (${stat.size} bytes)`);
    }
  }
  return { trackedFilesInspected: tracked.length, oversizedBuildOnly };
}

function auditFreshness(pages) {
  const now = process.env.SCHOLYN_REFERENCE_DATE ? new Date(`${process.env.SCHOLYN_REFERENCE_DATE}T00:00:00Z`) : new Date();
  const byType = {};
  let staleIndexable = 0;
  for (const page of pages) {
    const type = page.type || 'unknown';
    byType[type] ||= { indexable: 0, withFreshnessDate: 0, stale: 0 };
    byType[type].indexable += 1;
    const dateValue = page.lastVerifiedAt || page.lastReviewedAt || page.lastmod || page.updatedAt || '';
    const match = String(dateValue).match(/^\d{4}-\d{2}-\d{2}/)?.[0];
    if (!match) continue;
    byType[type].withFreshnessDate += 1;
    const days = SEO_CONFIG.freshness?.[type];
    if (!days) continue;
    const ageDays = Math.floor((now - new Date(`${match}T00:00:00Z`)) / 86_400_000);
    if (ageDays > days) {
      byType[type].stale += 1;
      staleIndexable += 1;
    }
  }
  if (staleIndexable) warnings.push(`${staleIndexable} indexable page(s) are older than their configured freshness window; review queue should prioritize them.`);
  return { indexableTotal: pages.length, staleIndexable, byType };
}

function resolveOutputFile(page) {
  const value = page.outputFile || page.file || '';
  if (value) return path.isAbsolute(value) ? value : path.join(ROOT, value);
  if (!page.pathname) return '';
  const pathname = String(page.pathname).replace(/^\//, '');
  return path.join(ROOT, pathname.endsWith('.html') ? pathname : pathname, pathname.endsWith('.html') ? '' : 'index.html');
}

function extractLocs(xml) {
  return [...String(xml).matchAll(/<loc>([\s\S]*?)<\/loc>/gi)].map(match => decodeXml(match[1].trim()));
}

function pathnameFromUrl(value) {
  try { return new URL(value).pathname; } catch { return ''; }
}

async function readJson(file, fallback) {
  try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch { return fallback; }
}
async function readText(file) {
  try { return await fs.readFile(file, 'utf8'); } catch (error) { errors.push(`Missing required Phase 3 artifact: ${rel(file)}`); return ''; }
}
async function exists(file) { try { await fs.access(file); return true; } catch { return false; } }
async function walk(dir) {
  if (!(await exists(dir))) return [];
  const out = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await walk(full)); else out.push(full);
  }
  return out;
}
function rel(file) { return path.relative(ROOT, file).replace(/\\/g, '/'); }
function decodeXml(value) { return value.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'"); }
function decodeHtmlEntities(value) { return value.replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'); }

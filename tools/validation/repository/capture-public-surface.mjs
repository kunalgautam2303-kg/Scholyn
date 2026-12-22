#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { PATHS, fromRoot, relativeToRoot } from '../../shared/paths.mjs';
import { exists, isDirectory, readText } from '../../shared/filesystem.mjs';
import { readJson, sortObject, writeJson } from '../../shared/json.mjs';
import { error as logError, errorList, info } from '../../shared/logger.mjs';

const SITE_ORIGIN = 'https://scholyn.in';

// Source ownership lanes are not deployed routes. Everything else is discovered
// dynamically so newly added public hubs cannot silently escape migration QA.
const NON_ROUTE_SOURCE_ROOTS = new Set([
  'src', 'content', 'public', 'tools', 'tests', 'docs', 'config', 'scripts',
  'data', 'assets', 'schemas', 'reports', 'coverage', 'artifacts'
]);

const CORE_PUBLIC_FILES = [
  'index.html',
  'careers/index.html',
  'careers/exams.html',
  'schools/index.html',
  'career-guidance/index.html',
  'discover/index.html',
  'skills/index.html',
  'courses-after-12th/index.html',
  'for-parents/index.html',
  'science-stream/index.html',
  'commerce-stream/index.html',
  'humanities-stream/index.html',
  'universities/index.html',
  'institutions/index.html',
  'study-abroad/index.html',
  'auth/login.html',
  'student/dashboard.html',
  'school/dashboard.html',
  'counselor/dashboard.html',
  'dashboard/dashboard.html',
  'robots.txt',
  'sitemap.xml',
  'sitemap_index.xml'
];

const CORE_SOURCE_FILES = [
  'firebase.json',
  'firestore.rules'
];

const DATA_SOURCES = [
  'data/generated/institutions/publication-index.json',
  'data/generated/institutions/coverage-report.json',
  'data/generated/institutions/search-index.json',
  'data/generated/institutions/universities.json',
  'data/registry/aishe/search-manifest.json',
  'data/careers.json',
  'data/exams.json',
  'data/study-abroad.json'
];

const options = parseOptions(process.argv.slice(2));

if (options.help) {
  printHelp();
  process.exit(0);
}

const errors = [];
const warnings = [];
const mode = options.site ? 'site' : 'source';
const snapshotRoot = options.site ? PATHS.site : PATHS.root;
const defaultReportName = options.site ? 'public-surface-site.json' : 'public-surface.json';
const outputPath = options.output
  ? path.resolve(PATHS.root, options.output)
  : fromRoot('.artifacts', 'validation', defaultReportName);

if (!(await isDirectory(snapshotRoot))) {
  errors.push(`Snapshot root is missing: ${relativeToRoot(snapshotRoot)}`);
}

const missingCoreFiles = [];
for (const file of CORE_PUBLIC_FILES) {
  if (!(await exists(path.join(snapshotRoot, file)))) missingCoreFiles.push(file);
}
if (!options.site) {
  for (const file of CORE_SOURCE_FILES) {
    if (!(await exists(path.join(snapshotRoot, file)))) missingCoreFiles.push(file);
  }
}
if (missingCoreFiles.length) {
  errors.push(`Core public-surface file(s) missing: ${missingCoreFiles.join(', ')}`);
}

const htmlFiles = await collectHtmlFiles(snapshotRoot);
if (!htmlFiles.length) errors.push('No public HTML files were found to snapshot.');

const pages = await summarizeHtmlFiles(snapshotRoot, htmlFiles);
const html = summarizePages(pages);
const sitemaps = await summarizeSitemaps(snapshotRoot);
const data = await summarizeDataSources(snapshotRoot);
const sourceConfiguration = options.site ? {} : Object.fromEntries(await Promise.all(CORE_SOURCE_FILES.map(async file => [file, sha256(await readText(path.join(snapshotRoot, file)))])));

const report = {
  schemaVersion: 1,
  status: 'pending',
  generatedAt: new Date().toISOString(),
  mode,
  policy: 'Public-surface snapshots are used before and after repository moves to prove that URLs, canonical URLs, sitemaps, core data counts, Firebase files and generated public indexes have not drifted unexpectedly.',
  snapshotRoot: relativeToRoot(snapshotRoot),
  siteOrigin: SITE_ORIGIN,
  corePublicFiles: CORE_PUBLIC_FILES,
  coreSourceFiles: options.site ? [] : CORE_SOURCE_FILES,
  missingCoreFiles,
  html,
  sitemaps,
  data,
  sourceConfiguration,
  warnings,
  errors
};

if (options.compare) {
  const baselinePath = path.resolve(PATHS.root, options.compare);
  const baseline = await readJson(baselinePath, null);
  if (!baseline) {
    errors.push(`Could not read comparison baseline: ${relativeToRoot(baselinePath)}`);
  } else {
    report.comparison = compareSnapshots(baseline, report);
    warnings.push(...report.comparison.warnings);
    if (!options.allowDrift) errors.push(...report.comparison.errors);
  }
}

report.status = errors.length ? 'failed' : 'passed';

await writeJson(outputPath, report);

if (errors.length) {
  logError(`Public-surface snapshot failed with ${errors.length} error(s).`);
  errorList(errors);
  logError(`Report: ${relativeToRoot(outputPath)}`);
  process.exit(1);
}

info('Public-surface snapshot captured.');
info(`Mode: ${mode}; HTML pages: ${html.total}; indexable: ${html.indexable}; noindex: ${html.noindex}.`);
info(`Sitemap files: ${sitemaps.files.length}; unique locs: ${sitemaps.uniqueLocs}.`);
info(`Data sources present: ${data.present}; warnings: ${warnings.length}.`);
info(`Report: ${relativeToRoot(outputPath)}`);

async function collectHtmlFiles(root) {
  if (!(await isDirectory(root))) return [];
  const files = [];
  const entries = await fs.readdir(root, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.isFile() && entry.name.toLowerCase().endsWith('.html') && !entry.name.toLowerCase().endsWith('.source.html')) {
      files.push(path.join(root, entry.name));
    }
  }

  for (const entry of entries) {
    if (!entry.isDirectory() || shouldSkipRouteDirectory(entry.name)) continue;
    if (!options.site && NON_ROUTE_SOURCE_ROOTS.has(entry.name)) continue;
    await walkHtml(path.join(root, entry.name), files);
  }

  return Array.from(new Set(files)).sort((first, second) => relativeToSnapshot(root, first).localeCompare(relativeToSnapshot(root, second)));
}

async function walkHtml(dir, output) {
  let entries = [];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return output;
  }

  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (shouldSkipRouteDirectory(entry.name)) continue;
      await walkHtml(full, output);
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.html') && !entry.name.toLowerCase().endsWith('.source.html')) {
      output.push(full);
    }
  }
  return output;
}

async function summarizeHtmlFiles(root, files) {
  const pages = [];
  for (const file of files) {
    const rel = relativeToSnapshot(root, file);
    const text = await readText(file);
    const canonical = matchCanonical(text);
    const robots = matchMetaContent(text, 'robots');
    const title = matchTitle(text);
    const noindex = /\bnoindex\b/i.test(robots);
    const pathName = publicPathFromHtml(rel);
    const canonicalPath = canonical ? urlPath(canonical) : '';
    pages.push({
      file: rel,
      path: pathName,
      title,
      canonical,
      canonicalPath,
      robots,
      noindex,
      contentHash: sha256(text)
    });
  }
  return pages;
}

function summarizePages(pages) {
  const routeRootCounts = {};
  const originCounts = {};
  const duplicateCanonicals = [];
  const canonicalMap = new Map();

  for (const page of pages) {
    const root = page.file.includes('/') ? page.file.split('/')[0] : '.';
    routeRootCounts[root] = (routeRootCounts[root] || 0) + 1;

    if (page.canonical) {
      const origin = originOf(page.canonical);
      originCounts[origin] = (originCounts[origin] || 0) + 1;
      const current = canonicalMap.get(page.canonical) || [];
      current.push(page.file);
      canonicalMap.set(page.canonical, current);
    }
  }

  for (const [canonical, files] of canonicalMap.entries()) {
    if (files.length > 1) {
      duplicateCanonicals.push({
        canonical,
        fileCount: files.length,
        files: files.slice(0, 25)
      });
    }
  }

  const indexable = pages.filter(page => !page.noindex).length;
  const noindex = pages.length - indexable;
  const withCanonical = pages.filter(page => page.canonical).length;
  const missingCanonical = pages.filter(page => !page.noindex && !page.canonical).map(page => page.file);

  if (missingCanonical.length) {
    warnings.push(`Indexable public HTML pages without canonicals: ${missingCanonical.length}`);
  }
  if (duplicateCanonicals.length) {
    warnings.push(`Duplicate canonical URLs detected: ${duplicateCanonicals.length}`);
  }

  const summary = {
    total: pages.length,
    indexable,
    noindex,
    withCanonical,
    missingCanonicalCount: missingCanonical.length,
    missingCanonical: missingCanonical.slice(0, 100),
    duplicateCanonicalCount: duplicateCanonicals.length,
    duplicateCanonicals: duplicateCanonicals.slice(0, 100),
    routeRootCounts: sortObject(routeRootCounts),
    canonicalOriginCounts: sortObject(originCounts),
    pagePathHash: sha256List(pages.map(page => page.path)),
    canonicalHash: sha256List(pages.map(page => page.canonical).filter(Boolean)),
    metadataHash: sha256List(pages.map(page => `${page.file}\t${page.title}\t${page.canonical}\t${page.robots}`)),
    contentHash: sha256List(pages.map(page => `${page.file}\t${page.contentHash}`)),
    pageSample: pages.slice(0, 100)
  };

  if (options.includePages) summary.pages = pages;
  return summary;
}

async function summarizeSitemaps(root) {
  const files = [];
  const locs = [];
  let entries = [];
  try {
    entries = await fs.readdir(root, { withFileTypes: true });
  } catch {
    return {
      files,
      totalLocs: 0,
      uniqueLocs: 0,
      locHash: sha256List([]),
      filesHash: sha256List([])
    };
  }

  for (const entry of entries) {
    if (!entry.isFile() || !/^sitemap.*\.xml$/i.test(entry.name)) continue;
    const filePath = path.join(root, entry.name);
    const xml = await readText(filePath);
    const fileLocs = Array.from(xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/gi)).map(match => match[1].trim());
    const type = /<sitemapindex\b/i.test(xml) ? 'sitemapindex' : 'urlset';
    files.push({
      file: entry.name,
      type,
      locs: fileLocs.length,
      hash: sha256(xml)
    });
    locs.push(...fileLocs);
  }

  files.sort((first, second) => first.file.localeCompare(second.file));
  const uniqueLocs = Array.from(new Set(locs)).sort();
  return {
    files,
    totalLocs: locs.length,
    uniqueLocs: uniqueLocs.length,
    duplicateLocs: locs.length - uniqueLocs.length,
    locHash: sha256List(uniqueLocs),
    filesHash: sha256List(files.map(file => `${file.file}\t${file.type}\t${file.locs}\t${file.hash}`))
  };
}

async function summarizeDataSources(root) {
  const sources = {};
  for (const rel of DATA_SOURCES) {
    const filePath = path.join(root, rel);
    const text = await readText(filePath);
    if (!text) {
      sources[rel] = { present: false };
      continue;
    }
    const json = JSON.parse(text);
    sources[rel] = {
      present: true,
      hash: sha256(text),
      counts: countInterestingCollections(json)
    };
  }

  const present = Object.values(sources).filter(source => source.present).length;
  const missing = Object.entries(sources).filter(([, source]) => !source.present).map(([rel]) => rel);
  if (missing.length) warnings.push(`Public JSON/data source(s) missing from snapshot root: ${missing.join(', ')}`);

  return {
    present,
    missing,
    sources,
    countHash: sha256(JSON.stringify(Object.fromEntries(Object.entries(sources).map(([rel, source]) => [rel, source.counts || {}])))),
    contentHash: sha256(JSON.stringify(Object.fromEntries(Object.entries(sources).map(([rel, source]) => [rel, source.hash || null]))))
  };
}

function countInterestingCollections(value) {
  const counts = {};
  if (Array.isArray(value)) {
    counts.records = value.length;
    return counts;
  }
  if (!value || typeof value !== 'object') return counts;

  addCount(counts, 'records', value.records);
  addCount(counts, 'items', value.items);
  addCount(counts, 'domains', value.domains);
  addCount(counts, 'exams', value.exams);
  addCount(counts, 'countries', value.countries);
  addCount(counts, 'universities', value.universities);
  addCount(counts, 'programPathways', value.programPathways);
  addCount(counts, 'scholarships', value.scholarships);
  addCount(counts, 'sections', value.sections);

  for (const key of [
    'publicMasterRecordCount',
    'internalOnlyMasterRecordCount',
    'rawSourceRecordCount',
    'uniqueSourceRecordCount',
    'sourceFileCount',
    'migrationConflictCount',
    'unresolvedMigrationConflictCount'
  ]) {
    if (Number.isFinite(value[key])) counts[key] = value[key];
  }

  if (value.counts && typeof value.counts === 'object') {
    for (const [key, count] of Object.entries(value.counts)) {
      if (Number.isFinite(count)) counts[`counts.${key}`] = count;
    }
  }

  if (value.searchIndex && Number.isFinite(value.searchIndex.records)) {
    counts['searchIndex.records'] = value.searchIndex.records;
  }

  return sortObject(counts);
}

function addCount(target, key, value) {
  if (Array.isArray(value)) target[key] = value.length;
  else if (value && typeof value === 'object') target[key] = Object.keys(value).length;
}

function compareSnapshots(previous, next) {
  const errors = [];
  const warnings = [];

  compareValue(errors, previous.mode, next.mode, 'snapshot mode');
  compareValue(errors, previous.html?.total, next.html.total, 'HTML page count');
  compareValue(errors, previous.html?.pagePathHash, next.html.pagePathHash, 'HTML public path set');
  compareValue(errors, previous.html?.canonicalHash, next.html.canonicalHash, 'canonical URL set');
  compareValue(errors, previous.html?.metadataHash, next.html.metadataHash, 'HTML metadata');
  compareValue(errors, previous.sitemaps?.uniqueLocs, next.sitemaps.uniqueLocs, 'unique sitemap loc count');
  compareValue(errors, previous.sitemaps?.locHash, next.sitemaps.locHash, 'sitemap loc set');
  compareValue(errors, previous.sitemaps?.filesHash, next.sitemaps.filesHash, 'sitemap file fingerprints');
  compareValue(errors, previous.data?.countHash, next.data.countHash, 'public data counts');
  if (previous.sourceConfiguration || options.strictContent) compareValue(errors, JSON.stringify(previous.sourceConfiguration), JSON.stringify(next.sourceConfiguration), 'Firebase configuration and rules fingerprints');

  if (previous.html?.contentHash !== next.html.contentHash) {
    (options.strictContent ? errors : warnings).push('HTML content fingerprints differ. This requires a deliberate public-output change.');
  }
  if (previous.data?.contentHash !== next.data.contentHash) {
    (options.strictContent ? errors : warnings).push('Public data content fingerprints differ. Confirm this was not caused by a file move.');
  }

  return {
    status: errors.length ? 'different' : 'matched',
    errors,
    warnings
  };
}

function compareValue(errors, previous, next, label) {
  if (previous !== next) errors.push(`${label} changed: ${previous ?? '(missing)'} -> ${next ?? '(missing)'}`);
}

function parseOptions(args) {
  const parsed = {
    site: false,
    output: '',
    compare: '',
    allowDrift: false,
    strictContent: false,
    includePages: false,
    help: false
  };

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--site') parsed.site = true;
    else if (arg === '--allow-drift') parsed.allowDrift = true;
    else if (arg === '--strict-content') parsed.strictContent = true;
    else if (arg === '--include-pages') parsed.includePages = true;
    else if (arg === '--help' || arg === '-h') parsed.help = true;
    else if (arg === '--output') parsed.output = args[++index] || '';
    else if (arg === '--compare') parsed.compare = args[++index] || '';
    else throw new Error(`Unknown option: ${arg}`);
  }

  return parsed;
}

function printHelp() {
  console.log(`Capture Scholyn public-surface metadata.

Usage:
  node tools/validation/repository/capture-public-surface.mjs [--site] [--output PATH] [--compare PATH] [--allow-drift] [--strict-content] [--include-pages]

Options:
  --site         Snapshot _site/ instead of the source root.
  --output PATH  Write the report to PATH. Defaults to .artifacts/validation/public-surface.json.
  --compare PATH Compare this snapshot with a prior report and fail on public-surface drift.
  --allow-drift  Record comparison differences without failing.
  --strict-content Fail on HTML and public data byte drift in a pure refactor.
  --include-pages Include every page record in the report. Omit for compact hash-based reports.
`);
}

function matchCanonical(html) {
  return html.match(/<link\b[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["'][^>]*>/i)?.[1]
    || html.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*rel=["']canonical["'][^>]*>/i)?.[1]
    || '';
}

function matchMetaContent(html, name) {
  const metaTags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of metaTags) {
    if (attribute(tag, 'name').toLowerCase() === name.toLowerCase()) return attribute(tag, 'content');
  }
  return '';
}

function matchTitle(html) {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!match) return '';
  return decodeHtml(match[1].replace(/\s+/g, ' ').trim());
}

function attribute(tag, name) {
  const match = tag.match(new RegExp(`\\b${escapeRegExp(name)}=["']([^"']*)["']`, 'i'));
  return match?.[1] || '';
}

function publicPathFromHtml(rel) {
  let publicPath = `/${rel.replace(/\\/g, '/')}`;
  if (publicPath.endsWith('/index.html')) publicPath = publicPath.slice(0, -'index.html'.length);
  return publicPath;
}

function urlPath(value) {
  try {
    const url = new URL(value, SITE_ORIGIN);
    return url.pathname;
  } catch {
    return '';
  }
}

function originOf(value) {
  try {
    return new URL(value, SITE_ORIGIN).origin;
  } catch {
    return '(invalid)';
  }
}

function shouldSkipRouteDirectory(name) {
  return name.startsWith('.') || name === 'node_modules'
    || name === '_site'
    || name === 'tmp'
    || name === '.artifacts'
    || name === '.git'
    || name === '.seo';
}

function relativeToSnapshot(root, value) {
  return path.relative(root, value).replace(/\\/g, '/');
}

function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

function sha256List(values) {
  return sha256(values.slice().sort().join('\n'));
}

function decodeHtml(value) {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';

const ROOT = process.cwd();
const OUTPUT_DIR = path.resolve(process.env.SCHOLYN_PHASE1_OUTPUT || '_site');
const removed = [];

await assertExists(path.join(OUTPUT_DIR, 'index.html'));
await assertExists(path.join(OUTPUT_DIR, 'universities', 'index.html'));
await assertExists(path.join(OUTPUT_DIR, 'data', 'generated', 'institutions', 'search-index.json'));

const before = await measureTree(OUTPUT_DIR);

// The raw AISHE registry is retained in the repository for enrichment and data
// quality work, but it is not part of the public Hosting artifact. The same is
// true for staging/archive data and generated registry identity pages.
for (const relative of [
  'institutions/universities',
  'institutions/colleges',
  'institutions/standalone-institutions',
  'institutions/state',
  'data/registry',
  'data/staging',
  'data/archive',
  'assets/js/aishe-search-worker.js',
  'assets/js/aishe-registry-search.js'
]) {
  await removeFromArtifact(relative);
}

await optimizeUniversityDirectory();
await optimizePublicDiscoveryCaching();
await writeLeanInstitutionLanding();
await removeRawInstitutionSitemaps();

const after = await measureTree(OUTPUT_DIR);
const report = {
  schemaVersion: 1,
  status: 'free-hosting-optimized',
  generatedBy: 'scripts/optimize-free-hosting-footprint.mjs',
  strategy: 'Keep high-value guidance and curated government/public institution discovery public; remove raw registry/staging/archive payloads and generated AISHE profile trees from Firebase Hosting.',
  removedPaths: removed,
  artifactBefore: before,
  artifactAfter: after,
  savedBytes: Math.max(0, before.bytes - after.bytes),
  savedFiles: Math.max(0, before.files - after.files),
  publicDiscoveryPreserved: [
    '/careers/',
    '/courses/',
    '/exams/',
    '/questions/',
    '/compare/',
    '/universities/'
  ],
  protectedFromAutomatedCrawl: [
    '/institutions/',
    '/data/registry/',
    '/data/staging/'
  ]
};

await fs.mkdir(path.join(OUTPUT_DIR, 'data'), { recursive: true });
await fs.writeFile(path.join(OUTPUT_DIR, 'data', 'free-hosting-optimization.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8');

console.log(`Free-hosting artifact optimization removed ${report.savedFiles.toLocaleString('en-IN')} file(s) and ${formatBytes(report.savedBytes)} from the deployable site.`);
console.log(`Final artifact: ${report.artifactAfter.files.toLocaleString('en-IN')} file(s), ${formatBytes(report.artifactAfter.bytes)}.`);

async function optimizeUniversityDirectory() {
  const file = path.join(OUTPUT_DIR, 'universities', 'index.html');
  let html = await fs.readFile(file, 'utf8');

  html = html
    .replace(/\s*<section\s+id=["']aisheRegistrySection["'][\s\S]*?<\/section>\s*/i, '\n')
    .replace(/\s*<!--\s*SCHOLYN_APPROVED_LINKS_START\s*-->[\s\S]*?<!--\s*SCHOLYN_APPROVED_LINKS_END\s*-->\s*/i, '\n')
    .replace(/\s*<link[^>]+href=["'][^"']*aishe-registry\.css["'][^>]*>\s*/gi, '\n')
    .replace(/\s*<script[^>]+src=["'][^"']*(?:institution-data-loader|university-directory-runtime|university-directory|university-source-transparency|aishe-registry-search)\.js["'][^>]*><\/script>\s*/gi, '\n')
    .replace('Search Scholyn-curated records by college, course, exam, city or state', 'Search reviewed government/public institutions by name, city, state or stream')
    .replace('The University Directory publishes available institution identities across Scholyn’s national catalogue. Programme, admission, fee, scholarship, placement and facility details are shown where available, with official-source verification required for current application decisions.', 'Browse Scholyn’s reviewed government/public institution directory. The listing uses a compact search index so students can find institutions without downloading the full national source registry.')
    .replace(/<strong>Publish-first, evidence-aware results\.<\/strong>[\s\S]*?<\/div>/i, '<strong>Bandwidth-aware public directory.</strong> Search uses Scholyn’s compact reviewed government/public index. Open an institution only when you need its detailed profile.</div>');

  const [clientBytes, indexBytes] = await Promise.all([
    fs.readFile(path.join(OUTPUT_DIR, 'assets/js/curated-institution-search.js')),
    fs.readFile(path.join(OUTPUT_DIR, 'data/generated/institutions/search-index.json'))
  ]);
  const clientVersion = createHash('sha256').update(clientBytes).digest('hex');
  const indexVersion = createHash('sha256').update(indexBytes).digest('hex');
  html = html.replace(/\s*<script\b[^>]*\bsrc=["'][^"']*curated-institution-search\.js(?:\?[^"']*)?["'][^>]*><\/script>\s*/gi, '\n');
  html = html.replace(/\s*<\/body>/i, `\n    <script src="../assets/js/curated-institution-search.js?v=${clientVersion}" data-index-version="${indexVersion}" defer></script>\n</body>`);

  await fs.writeFile(file, html, 'utf8');
}

async function optimizePublicDiscoveryCaching() {
  const hash = bytes => createHash('sha256').update(bytes).digest('hex');
  const [homeCode, searchIndex, examCode] = await Promise.all([
    fs.readFile(path.join(OUTPUT_DIR, 'assets/js/app-home.js')),
    fs.readFile(path.join(OUTPUT_DIR, 'data/generated/public-search-index.json')),
    fs.readFile(path.join(OUTPUT_DIR, 'assets/js/exam-guide-hub.js'))
  ]);
  const homeHash = hash(homeCode);
  const searchHash = hash(searchIndex);
  const examHash = hash(examCode);
  const homeFile = path.join(OUTPUT_DIR, 'index.html');
  let homepage = await fs.readFile(homeFile, 'utf8');
  const homePattern = /<script\b[^>]*\bsrc=["']assets\/js\/app-home\.js(?:\?[^"']*)?["'][^>]*><\/script>/i;
  if (!homePattern.test(homepage)) throw new Error('Homepage missing public search JavaScript');
  homepage = homepage.replace(homePattern,
    `<script src="assets/js/app-home.js?v=${homeHash}" data-public-index-version="${searchHash}"></script>`);
  await fs.writeFile(homeFile, homepage, 'utf8');

  const examFile = path.join(OUTPUT_DIR, 'exams', 'index.html');
  let examsHtml = await fs.readFile(examFile, 'utf8');
  const examPattern = /(<script\b[^>]*\bsrc=["'])(?:\.\.)?\/assets\/js\/exam-guide-hub\.js(?:\?[^"']*)?(["'][^>]*><\/script>)/i;
  if (!examPattern.test(examsHtml)) throw new Error('Exam collection missing filter JavaScript');
  examsHtml = examsHtml.replace(examPattern, `$1/assets/js/exam-guide-hub.js?v=${examHash}$2`);
  await fs.writeFile(examFile, examsHtml, 'utf8');
}

async function writeLeanInstitutionLanding() {
  const directory = path.join(OUTPUT_DIR, 'institutions');
  await fs.mkdir(directory, { recursive: true });
  const html = `<!doctype html>
<html lang="en-IN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Government & Public Institution Search | Scholyn</title>
  <meta name="description" content="Search Scholyn's reviewed government and public institution directory without loading the full national registry.">
  <meta name="robots" content="noindex,follow">
  <link rel="canonical" href="https://scholyn.in/universities/">
  <style>
    body{font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;margin:0;background:#f7f8fb;color:#172033}
    main{max-width:760px;margin:0 auto;padding:64px 22px}.card{background:#fff;border:1px solid #e4e7ee;border-radius:18px;padding:30px;box-shadow:0 12px 35px rgba(20,32,60,.07)}
    h1{font-size:clamp(1.8rem,5vw,2.7rem);line-height:1.1;margin:0 0 14px}p{line-height:1.7;color:#505b70}.actions{display:flex;gap:12px;flex-wrap:wrap;margin-top:24px}
    a{display:inline-block;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:700;background:#245be8;color:#fff}.secondary{background:#eef3ff;color:#245be8}
  </style>
</head>
<body>
  <main><section class="card">
    <h1>Government & public institution search</h1>
    <p>Scholyn keeps the full national AISHE source registry internally for verification and enrichment, but no longer publishes tens of thousands of raw registry pages. This reduces unnecessary crawler traffic and hosting bandwidth.</p>
    <p>Use the reviewed institution directory for student-facing discovery and open detailed profiles only when you need them.</p>
    <div class="actions"><a href="/universities/">Search institutions</a><a class="secondary" href="/courses/">Explore courses</a></div>
  </section></main>
</body>
</html>`;
  await fs.writeFile(path.join(directory, 'index.html'), `${html}\n`, 'utf8');
}

async function removeRawInstitutionSitemaps() {
  const entries = await fs.readdir(OUTPUT_DIR, { withFileTypes: true });
  const rawSitemaps = entries
    .filter(entry => entry.isFile() && (/^sitemap-institutions-\d+\.xml$/i.test(entry.name) || entry.name === 'sitemap-institution-hubs.xml'))
    .map(entry => entry.name);

  for (const fileName of rawSitemaps) await removeFromArtifact(fileName);

  for (const indexName of ['sitemap_index.xml', 'sitemap.xml']) {
    const file = path.join(OUTPUT_DIR, indexName);
    if (!(await exists(file))) continue;
    let xml = await fs.readFile(file, 'utf8');
    for (const fileName of rawSitemaps) {
      const escaped = escapeRegExp(fileName);
      xml = xml.replace(new RegExp(`<sitemap>\\s*<loc>[^<]*${escaped}<\\/loc>[\\s\\S]*?<\\/sitemap>`, 'gi'), '');
    }
    await fs.writeFile(file, xml, 'utf8');
  }
}

async function removeFromArtifact(relative) {
  const target = path.join(OUTPUT_DIR, relative);
  if (!(await exists(target))) return;
  const measurement = await measureTree(target);
  removed.push({ path: relative.replace(/\\/g, '/'), files: measurement.files, bytes: measurement.bytes });
  await fs.rm(target, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}

async function measureTree(target) {
  const stat = await safeStat(target);
  if (!stat) return { files: 0, bytes: 0 };
  if (stat.isFile()) return { files: 1, bytes: stat.size };

  let files = 0;
  let bytes = 0;
  const entries = await fs.readdir(target, { withFileTypes: true });
  for (const entry of entries) {
    const child = await measureTree(path.join(target, entry.name));
    files += child.files;
    bytes += child.bytes;
  }
  return { files, bytes };
}

async function safeStat(target) {
  try { return await fs.stat(target); }
  catch (error) { if (error?.code === 'ENOENT') return null; throw error; }
}

async function exists(target) {
  return Boolean(await safeStat(target));
}

async function assertExists(target) {
  if (!(await exists(target))) throw new Error(`Required production artifact is missing before bandwidth optimization: ${path.relative(ROOT, target)}`);
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function formatBytes(bytes) {
  const value = Number(bytes || 0);
  if (value < 1024) return `${value} B`;
  if (value < 1024 ** 2) return `${(value / 1024).toFixed(1)} KiB`;
  if (value < 1024 ** 3) return `${(value / 1024 ** 2).toFixed(1)} MiB`;
  return `${(value / 1024 ** 3).toFixed(2)} GiB`;
}

#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { SEO_CONFIG } from './config.mjs';
import { ensureDir, readJsonIfExists, writeFileSafe } from './utils.mjs';

const manifest = await readJsonIfExists(SEO_CONFIG.manifestFile, { pages: [] });
const studyAreaManifest = await readJsonIfExists(path.join(SEO_CONFIG.dataDir, 'generated', 'study-areas', 'pages.json'), { pages: [] });
const seoPages = (manifest.pages || []).filter(page => page.indexable && page.url && !page.url.includes('?'));
const studyAreaPages = (studyAreaManifest.pages || []).filter(page => page.indexable && page.url && !page.url.includes('?')).map(page => ({
  ...page,
  type: 'careers',
  outputFile: path.isAbsolute(page.outputFile || '') ? page.outputFile : path.join(SEO_CONFIG.outputDir, page.outputFile || '')
}));
const generatedPages = dedupeCanonicalPages([...seoPages, ...studyAreaPages]);
const staticPages = [
  {
    type: 'static', title: 'Scholyn Home', pathname: '/', url: `${SEO_CONFIG.siteUrl}/`,
    outputFile: path.join(SEO_CONFIG.outputDir, 'index.html'), lastmod: '', indexable: true
  },
  {
    type: 'careers', title: 'Career Library', pathname: '/careers/', url: `${SEO_CONFIG.siteUrl}/careers/`,
    outputFile: path.join(SEO_CONFIG.outputDir, 'careers', 'index.html'), lastmod: '', indexable: true
  },
  {
    type: 'exams', title: 'Entrance Exam Library', pathname: '/careers/exams.html', url: `${SEO_CONFIG.siteUrl}/careers/exams.html`,
    outputFile: path.join(SEO_CONFIG.outputDir, 'careers', 'exams.html'), lastmod: '', indexable: true
  },
  {
    type: 'universities', title: 'University and College Directory', pathname: '/universities/', url: `${SEO_CONFIG.siteUrl}/universities/`,
    outputFile: path.join(SEO_CONFIG.outputDir, 'universities', 'index.html'), lastmod: '', indexable: true
  }
];
// A hub belongs in the sitemap only when its page deliberately opts into
// indexing, has its own canonical URL, and does not require sign-in.
for (const slug of ['schools', 'pathways', 'assessment', 'faq', 'skills', 'about',
  'counselor-library', 'counselor-academy', 'discover', 'planning', 'career-guidance',
  'career-assessment', 'courses-after-12th', 'for-parents', 'science-stream', 'commerce-stream', 'humanities-stream']) {
  const pathname = '/' + slug + '/';
  const url = SEO_CONFIG.siteUrl + pathname;
  const outputFile = path.join(SEO_CONFIG.outputDir, slug, 'index.html');
  const html = await fs.readFile(outputFile, 'utf8').catch(error => {
    if (error?.code !== 'ENOENT') throw error;
    return '';
  });
  const tags = html.match(/<(?:meta|link)\b[^>]*>/gi) || [];
  const attr = (tag, name) => tag.match(new RegExp('(?:^|\\s)' + name + '=["\\\']([^"\\\']*)', 'i'))?.[1] || '';
  const robots = tags.filter(tag => ['robots', 'googlebot'].includes(attr(tag, 'name').toLowerCase()))
    .map(tag => attr(tag, 'content').toLowerCase());
  const canonical = tags.find(tag => attr(tag, 'rel').toLowerCase() === 'canonical');
  if (!robots.some(value => /^index(?:,|\s|$)/.test(value)) ||
      robots.some(value => /\bnoindex\b/.test(value)) ||
      !canonical || attr(canonical, 'href') !== url ||
      /data-auth-gate\s*=\s*["']protected|http-equiv\s*=\s*["']refresh/i.test(html)) continue;
  staticPages.push({ type: 'static', title: slug, pathname, url, outputFile, lastmod: '', indexable: true });
}
const pages = dedupeCanonicalPages([...staticPages, ...generatedPages]);

const byType = groupBy(pages, page => page.type || 'misc');
const requiredSitemapTypes = ['static', ...Object.keys(SEO_CONFIG.collections)];
const sitemapFiles = [];

await ensureDir(SEO_CONFIG.outputDir);

if (process.argv.includes('--static-only')) {
  const hubs = byType.static || [];
  await assertStaticFilesExist(hubs);
  await writeFileSafe(path.join(SEO_CONFIG.outputDir, 'sitemap-static.xml'), sitemapXml(hubs));
  console.log(`Static sitemap generated with ${hubs.length} canonical URLs; entity sitemaps unchanged.`);
  process.exit(0);
}

for (const type of requiredSitemapTypes) {
  const typePages = byType[type] || [];
  const fileName = `sitemap-${type}.xml`;
  const filePath = path.join(SEO_CONFIG.outputDir, fileName);
  if (!typePages.length) {
    await removeIfExists(filePath);
    continue;
  }
  await assertStaticFilesExist(typePages);
  await writeFileSafe(filePath, sitemapXml(typePages));
  sitemapFiles.push({ fileName, url: `${SEO_CONFIG.siteUrl}/${fileName}`, lastmod: latestLastmod(typePages) });
}

await includeExistingChildSitemap('sitemap-study-abroad.xml');
await writeFileSafe(path.join(SEO_CONFIG.outputDir, 'sitemap_index.xml'), sitemapIndexXml(sitemapFiles));
await writeFileSafe(path.join(SEO_CONFIG.outputDir, 'sitemap.xml'), sitemapIndexXml(sitemapFiles));
console.log(`Sitemap index generated with ${sitemapFiles.length} non-empty child sitemaps and ${pages.length} unique canonical URLs. Entity URLs available for indexing: ${generatedPages.length}. Design study-area URLs: ${studyAreaPages.length}.`);

function groupBy(items, fn) {
  return items.reduce((acc, item) => { const key = fn(item); acc[key] ||= []; acc[key].push(item); return acc; }, {});
}

function dedupeCanonicalPages(items) {
  const seen = new Map();
  const output = [];
  for (const page of items) {
    const url = String(page.url || '').trim();
    if (!url) continue;
    const owner = `${page.type || 'unknown'}:${page.pathname || page.outputFile || page.title || 'page'}`;
    const existing = seen.get(url);
    if (!existing) { seen.set(url, { owner, page }); output.push(page); continue; }
    if (existing.owner === owner) continue;
    throw new Error(`Canonical URL belongs to more than one sitemap entity: ${url} (${existing.owner} and ${owner})`);
  }
  return output;
}

async function includeExistingChildSitemap(fileName) {
  const filePath = path.join(SEO_CONFIG.outputDir, fileName);
  try {
    const content = await fs.readFile(filePath, 'utf8');
    if (!/<url>\s*[\s\S]*?<loc>/i.test(content)) return;
  } catch { return; }
  sitemapFiles.push({ fileName, url: `${SEO_CONFIG.siteUrl}/${fileName}`, lastmod: '' });
}

async function assertStaticFilesExist(typePages) {
  for (const page of typePages) {
    try { await fs.access(page.outputFile); }
    catch { throw new Error(`Sitemap URL has no generated 200 HTML file: ${page.url} -> ${page.outputFile}`); }
  }
}

async function removeIfExists(filePath) { try { await fs.unlink(filePath); } catch (error) { if (error?.code !== 'ENOENT') throw error; } }
function latestLastmod(typePages) { return typePages.map(page => normalizeDate(page.lastmod)).filter(Boolean).sort().at(-1) || ''; }
function sitemapXml(typePages) { return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${typePages.map(page => `  <url>\n    <loc>${xml(page.url)}</loc>${lastmodXml(page.lastmod, 4)}\n  </url>`).join('\n')}\n</urlset>\n`; }
function sitemapIndexXml(files) { return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${files.map(file => `  <sitemap>\n    <loc>${xml(file.url)}</loc>${lastmodXml(file.lastmod, 4)}\n  </sitemap>`).join('\n')}\n</sitemapindex>\n`; }
function lastmodXml(value, spaces) { const date = normalizeDate(value); return date ? `\n${' '.repeat(spaces)}<lastmod>${xml(date)}</lastmod>` : ''; }
function normalizeDate(value) { return String(value || '').match(/^\d{4}-\d{2}-\d{2}/)?.[0] || ''; }
function xml(value) { return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;'); }

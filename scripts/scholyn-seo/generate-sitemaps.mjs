#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { SEO_CONFIG } from './config.mjs';
import { ensureDir, readJsonIfExists, writeFileSafe } from './utils.mjs';

const manifest = await readJsonIfExists(SEO_CONFIG.manifestFile, { pages: [] });
const generatedPages = (manifest.pages || []).filter((page) => page.indexable && page.url && !page.url.includes('?'));
const today = new Date().toISOString().slice(0, 10);
const staticPages = [
  {
    type: 'static',
    title: 'Scholyn Home',
    pathname: '/',
    url: `${SEO_CONFIG.siteUrl}/`,
    outputFile: path.join(SEO_CONFIG.outputDir, 'index.html'),
    lastmod: today,
    indexable: true
  },
  {
    type: 'careers',
    title: 'Career Library',
    pathname: '/careers/',
    url: `${SEO_CONFIG.siteUrl}/careers/`,
    outputFile: path.join(SEO_CONFIG.outputDir, 'careers', 'index.html'),
    lastmod: today,
    indexable: true
  },
  {
    type: 'exams',
    title: 'Entrance Exam Library',
    pathname: '/careers/exams.html',
    url: `${SEO_CONFIG.siteUrl}/careers/exams.html`,
    outputFile: path.join(SEO_CONFIG.outputDir, 'careers', 'exams.html'),
    lastmod: today,
    indexable: true
  },
  {
    type: 'universities',
    title: 'University and College Directory',
    pathname: '/universities/',
    url: `${SEO_CONFIG.siteUrl}/universities/`,
    outputFile: path.join(SEO_CONFIG.outputDir, 'universities', 'index.html'),
    lastmod: today,
    indexable: true
  }
];
const pages = [...staticPages, ...generatedPages];
const byType = groupBy(pages, (page) => page.type || 'misc');
const requiredSitemapTypes = ['static', ...Object.keys(SEO_CONFIG.collections)];
const sitemapFiles = [];

await ensureDir(SEO_CONFIG.outputDir);

for (const type of requiredSitemapTypes) {
  const typePages = byType[type] || [];
  const fileName = `sitemap-${type}.xml`;
  const filePath = path.join(SEO_CONFIG.outputDir, fileName);
  await assertStaticFilesExist(typePages);
  await writeFileSafe(filePath, sitemapXml(typePages));
  sitemapFiles.push({ fileName, url: `${SEO_CONFIG.siteUrl}/${fileName}`, lastmod: latestLastmod(typePages) });
}

await writeFileSafe(path.join(SEO_CONFIG.outputDir, 'sitemap_index.xml'), sitemapIndexXml(sitemapFiles));
await writeFileSafe(path.join(SEO_CONFIG.outputDir, 'sitemap.xml'), sitemapIndexXml(sitemapFiles));
console.log(`Sitemap index generated with ${sitemapFiles.length} child sitemaps and ${pages.length} URLs. Entity URLs available for indexing: ${generatedPages.length}.`);

function groupBy(items, fn) {
  return items.reduce((acc, item) => {
    const key = fn(item);
    acc[key] ||= [];
    acc[key].push(item);
    return acc;
  }, {});
}

async function assertStaticFilesExist(typePages) {
  for (const page of typePages) {
    try {
      await fs.access(page.outputFile);
    } catch {
      throw new Error(`Sitemap URL has no generated 200 HTML file: ${page.url} -> ${page.outputFile}`);
    }
  }
}

function latestLastmod(typePages) {
  return typePages.map((page) => page.lastmod).filter(Boolean).sort().at(-1) || new Date().toISOString().slice(0, 10);
}

function sitemapXml(typePages) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${typePages.map((page) => `  <url>\n    <loc>${xml(page.url)}</loc>\n    <lastmod>${xml(String(page.lastmod).slice(0, 10))}</lastmod>\n  </url>`).join('\n')}\n</urlset>\n`;
}

function sitemapIndexXml(files) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${files.map((file) => `  <sitemap>\n    <loc>${xml(file.url)}</loc>\n    <lastmod>${xml(String(file.lastmod).slice(0, 10))}</lastmod>\n  </sitemap>`).join('\n')}\n</sitemapindex>\n`;
}

function xml(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

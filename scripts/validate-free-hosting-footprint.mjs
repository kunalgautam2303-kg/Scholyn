#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';

const ROOT = process.cwd();
const OUTPUT_DIR = path.resolve(process.env.SCHOLYN_PHASE1_OUTPUT || '_site');
const errors = [];

for (const relative of [
  'tools',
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
  if (await exists(path.join(OUTPUT_DIR, relative))) errors.push(`Heavy/internal artifact path is still public: ${relative}`);
}

for (const relative of [
  'index.html',
  'careers/index.html',
  'courses/index.html',
  'universities/index.html',
  'questions/index.html',
  'compare/index.html',
  'assets/js/curated-institution-search.js',
  'data/generated/institutions/search-index.json',
  'assets/js/app-home.js',
  'assets/js/exam-guide-hub.js',
  'data/generated/public-search-index.json',
  'data/free-hosting-optimization.json',
  'robots.txt',
  'sitemap_index.xml'
]) {
  if (!(await exists(path.join(OUTPUT_DIR, relative)))) errors.push(`Required public optimized artifact is missing: ${relative}`);
}

const universityHtml = await readText('universities/index.html');
if (/aisheRegistrySection/i.test(universityHtml)) errors.push('University directory still initializes the 71,841-record AISHE registry interface.');
if (/SCHOLYN_APPROVED_LINKS_(?:START|END)/i.test(universityHtml)) errors.push('University directory still contains the giant approved-link injection block.');
if (/aishe-registry-search\.js|aishe-search-worker\.js/i.test(universityHtml)) errors.push('University directory still references raw AISHE client search code.');
if (!/curated-institution-search\.js/i.test(universityHtml)) errors.push('University directory is missing the compact curated institution search.');
const discoveryScripts = universityHtml.match(/<script\b[^>]*curated-institution-search\.js[^>]*><\/script>/gi) || [];
if (discoveryScripts.length !== 1) errors.push('University directory must load exactly one compact search client.');
const discoveryScript = discoveryScripts[0] || '';
const clientVersion = createHash('sha256').update(await readText('assets/js/curated-institution-search.js')).digest('hex');
const indexVersion = createHash('sha256').update(await readText('data/generated/institutions/search-index.json')).digest('hex');
if (!discoveryScript.includes(`curated-institution-search.js?v=${clientVersion}"`)) errors.push('Directory client cache key does not match the deployed JavaScript.');
if (!discoveryScript.includes(`data-index-version="${indexVersion}"`)) errors.push('Directory index cache key does not match the deployed compact index.');

const homepageHtml = await readText('index.html');
const homepageScripts = homepageHtml.match(/<script\b[^>]*app-home\.js[^>]*><\/script>/gi) || [];
if (homepageScripts.length !== 1) errors.push('Homepage must include exactly one versioned search client.');
const publicClientHash = createHash('sha256').update(await readText('assets/js/app-home.js')).digest('hex');
const publicIndexHash = createHash('sha256').update(await readText('data/generated/public-search-index.json')).digest('hex');
if (!(homepageScripts[0] || '').includes('app-home.js?v=' + publicClientHash + '"')) errors.push('Homepage search client version does not match the published JavaScript.');
if (!(homepageScripts[0] || '').includes('data-public-index-version="' + publicIndexHash + '"')) errors.push('Homepage search index version does not match the published JSON.');

const examHubHtml = await readText('exams/index.html');
const examScripts = examHubHtml.match(/<script\b[^>]*exam-guide-hub\.js[^>]*><\/script>/gi) || [];
if (examScripts.length !== 1) errors.push('Exam hub must load exactly one search filter.');
const examScriptHash = createHash('sha256').update(await readText('assets/js/exam-guide-hub.js')).digest('hex');
if (!(examScripts[0] || '').includes('exam-guide-hub.js?v=' + examScriptHash + '"')) errors.push('Exam hub script version does not match the published JavaScript.');

const institutionLanding = await readText('institutions/index.html');
if (!/<meta\s+name=["']robots["'][^>]*noindex/i.test(institutionLanding)) errors.push('Raw institution landing must be noindex.');
if (!/href=["']\/universities\//i.test(institutionLanding)) errors.push('Raw institution landing must direct students to the curated directory.');

for (const sitemapName of ['sitemap_index.xml', 'sitemap.xml']) {
  const xml = await readText(sitemapName);
  if (/sitemap-institutions-\d+\.xml|sitemap-institution-hubs\.xml/i.test(xml)) errors.push(`${sitemapName} still advertises raw institution sitemap shards.`);
}

const rootEntries = await fs.readdir(OUTPUT_DIR, { withFileTypes: true });
for (const entry of rootEntries) {
  if (entry.isFile() && (/^sitemap-institutions-\d+\.xml$/i.test(entry.name) || entry.name === 'sitemap-institution-hubs.xml')) {
    errors.push(`Raw institution sitemap still exists in Hosting artifact: ${entry.name}`);
  }
}

const robots = await readText('robots.txt');
for (const agent of ['GPTBot', 'OAI-SearchBot', 'ClaudeBot', 'CCBot', 'PerplexityBot', 'Bytespider', 'Google-Extended']) {
  const block = agentBlock(robots, agent);
  if (!block.includes('Disallow: /')) errors.push(`${agent} is not blocked in the deployed robots policy.`);
}
for (const protectedPath of ['/institutions/', '/data/registry/', '/data/staging/']) {
  if (!robots.includes(`Disallow: ${protectedPath}`)) errors.push(`Deployed robots policy does not protect ${protectedPath}.`);
}

const firebase = JSON.parse(await fs.readFile(path.join(ROOT, 'firebase.json'), 'utf8'));
const headers = firebase?.hosting?.headers || [];
const jsonCache = headers.find(rule => rule.source === '**/*.json')?.headers?.find(header => header.key === 'Cache-Control')?.value || '';
const assetCache = headers.find(rule => rule.source === 'assets/**')?.headers?.find(header => header.key === 'Cache-Control')?.value || '';
if (!/max-age=86400/.test(jsonCache)) errors.push('JSON responses do not have the expected one-day browser cache.');
if (!/max-age=86400/.test(assetCache)) errors.push('Static assets do not have the expected one-day browser cache.');

const report = JSON.parse(await fs.readFile(path.join(OUTPUT_DIR, 'data/free-hosting-optimization.json'), 'utf8'));
if (report.status !== 'free-hosting-optimized') errors.push('Free-hosting optimization report is missing the success status.');
if (!(Number(report.savedFiles) > 0)) errors.push('Optimization did not remove any deployable files.');
if (!(Number(report.savedBytes) > 0)) errors.push('Optimization did not reduce artifact bytes.');

if (errors.length) {
  console.error('Free-hosting footprint validation failed:');
  errors.forEach(error => console.error(`- ${error}`));
  process.exit(1);
}

console.log(`Free-hosting footprint validation passed: removed ${Number(report.savedFiles).toLocaleString('en-IN')} file(s) and ${formatBytes(report.savedBytes)} while preserving curated public discovery.`);

async function readText(relative) {
  const file = path.join(OUTPUT_DIR, relative);
  try { return await fs.readFile(file, 'utf8'); }
  catch (error) { errors.push(`Unable to read ${relative}: ${error.message}`); return ''; }
}

async function exists(target) {
  try { await fs.access(target); return true; }
  catch { return false; }
}

function agentBlock(robots, userAgent) {
  const pattern = new RegExp(`User-agent:\\s*${escapeRegExp(userAgent)}\\s*([\\s\\S]*?)(?=\\nUser-agent:|\\nSitemap:|$)`, 'i');
  return pattern.exec(robots)?.[1] || '';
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

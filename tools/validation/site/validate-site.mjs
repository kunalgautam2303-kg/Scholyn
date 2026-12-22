#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fromRoot } from '../../shared/paths.mjs';

const root = fromRoot();
const generatedSite = path.join(root, '_site');
const validationRoot = await isDirectory(generatedSite) ? generatedSite : root;
// Ignored local QA fixtures are not public website routes; Hosting excludes them.
const ignoredDirs = new Set(['.git', '.seo', '.artifacts', '.codex-qa', '.deployment', '_site', 'node_modules', 'tmp']);
const externalPrefixes = ['http:', 'https:', 'mailto:', 'tel:', 'javascript:', 'data:', '#'];
const fileConcurrency = positiveInteger(process.env.SCHOLYN_SITE_VALIDATE_FILE_CONCURRENCY, 12);
const maxExistenceCacheEntries = positiveInteger(process.env.SCHOLYN_SITE_VALIDATE_EXISTENCE_CACHE_MAX, 50_000);
// Repository-architecture *.source.html files are non-deployable parity mirrors. Validate
// runtime HTML at the repository root, or every HTML file when _site exists.
const htmlFiles = (await walk(validationRoot, (file) => file.endsWith('.html') && !file.endsWith('.source.html'))).sort();
const jsonFiles = (await walk(validationRoot, (file) => file.endsWith('.json'))).sort();
const missingLinks = [];
const jsonErrors = [];
const placeholderLinks = [];
const missingDescriptions = [];
const missingCanonicals = [];
const seenIndexableTitles = new Map();
const duplicateTitleFiles = new Map();
const existenceCache = new Map();
let indexablePageCount = 0;
let noindexPageCount = 0;

await forEachLimit(htmlFiles, fileConcurrency, async (file) => {
  const html = await fs.readFile(file, 'utf8');
  const isNoindex = /<meta\s+name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html);
  const title = decode(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.trim() || '');
  const description = decode(html.match(/<meta\s+name=["']description["']\s+content=["']([^"']*)/i)?.[1]?.trim() || '');
  const canonical = html.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']*)/i)?.[1] || '';
  const fileRelative = relative(file);
  const localMissingLinks = [];
  const localPlaceholderLinks = [];

  const attrPattern = /\b(?:href|src)=["']([^"']+)["']/g;
  let match;
  while ((match = attrPattern.exec(html))) {
    const raw = decode(match[1].trim());
    if (!raw || externalPrefixes.some((prefix) => raw.startsWith(prefix))) continue;
    if (raw === '#') localPlaceholderLinks.push({ file: fileRelative, raw });
    const clean = raw.split('#')[0].split('?')[0];
    if (!clean) continue;
    const resolved = clean.startsWith('/')
      ? path.resolve(validationRoot, `.${clean}`)
      : path.resolve(path.dirname(file), clean);
    if (!isInsideRoot(resolved)) {
      localMissingLinks.push({ file: fileRelative, raw, reason: 'outside project' });
      continue;
    }
    if (!(await existsAsPublicPathCached(resolved))) localMissingLinks.push({ file: fileRelative, raw, reason: 'missing' });
  }

  missingLinks.push(...localMissingLinks);
  placeholderLinks.push(...localPlaceholderLinks);
  registerPageMetadata({ file: fileRelative, title, description, canonical, isNoindex });
});

await forEachLimit(jsonFiles, fileConcurrency, async (file) => {
  try {
    const text = (await fs.readFile(file, 'utf8')).trim();
    if (text) JSON.parse(text);
  } catch (error) {
    jsonErrors.push({ file: relative(file), message: error.message });
  }
});

const duplicateTitles = [...duplicateTitleFiles.entries()]
  .map(([title, files]) => ({ title, files: [...files].sort() }))
  .sort((first, second) => first.title.localeCompare(second.title));
const report = {
  generatedAt: new Date().toISOString(),
  validatedRoot: path.relative(root, validationRoot) || '.',
  htmlFiles: htmlFiles.length,
  jsonFiles: jsonFiles.length,
  indexablePages: indexablePageCount,
  noindexPages: noindexPageCount,
  missingLinks: sortByFileAndRaw(missingLinks),
  jsonErrors: sortByFileAndRaw(jsonErrors),
  placeholderLinks: sortByFileAndRaw(placeholderLinks),
  duplicateTitles,
  missingDescriptions: sortByFileAndRaw(missingDescriptions),
  missingCanonicals: sortByFileAndRaw(missingCanonicals)
};

await fs.mkdir(path.join(root, '.seo'), { recursive: true });
await fs.writeFile(path.join(root, '.seo', 'site-validation.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8');

console.log(`Site validation: ${htmlFiles.length} HTML, ${jsonFiles.length} JSON, ${indexablePageCount} indexable, ${noindexPageCount} noindex.`);
console.log(`Missing local links/assets: ${missingLinks.length}`);
console.log(`JSON parse errors: ${jsonErrors.length}`);
console.log(`Duplicate indexable titles: ${duplicateTitles.length}`);
console.log(`Indexable pages with weak descriptions: ${missingDescriptions.length}`);
console.log(`Indexable pages without canonicals: ${missingCanonicals.length}`);

if (missingLinks.length || jsonErrors.length || placeholderLinks.length || duplicateTitles.length || missingDescriptions.length || missingCanonicals.length) {
  for (const item of missingLinks.slice(0, 50)) console.error(`- ${item.file} -> ${item.raw} (${item.reason})`);
  for (const item of jsonErrors.slice(0, 50)) console.error(`- ${item.file} -> ${item.message}`);
  for (const item of duplicateTitles.slice(0, 20)) console.error(`- duplicate title "${item.title}" -> ${item.files.join(', ')}`);
  for (const item of missingDescriptions.slice(0, 50)) console.error(`- weak description -> ${item.file}`);
  for (const item of missingCanonicals.slice(0, 50)) console.error(`- missing canonical -> ${item.file}`);
  process.exit(1);
}

function registerPageMetadata(page) {
  if (page.isNoindex) {
    noindexPageCount += 1;
    return;
  }

  indexablePageCount += 1;
  if (page.description.length < 40 || page.description.length > 180) missingDescriptions.push(page);
  if (!page.canonical) missingCanonicals.push(page);
  if (!page.title) return;

  const firstFile = seenIndexableTitles.get(page.title);
  if (!firstFile) {
    seenIndexableTitles.set(page.title, page.file);
    return;
  }

  const files = duplicateTitleFiles.get(page.title);
  if (files) files.push(page.file);
  else duplicateTitleFiles.set(page.title, [firstFile, page.file]);
}

async function walk(dir, matcher, files = []) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    if (entry.isDirectory() && ignoredDirs.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(full, matcher, files);
    else if (matcher(full)) files.push(full);
  }
  return files;
}

async function existsAsPublicPath(value) {
  try {
    const stat = await fs.stat(value);
    if (stat.isFile()) return true;
    if (stat.isDirectory()) {
      await fs.access(path.join(value, 'index.html'));
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

async function existsAsPublicPathCached(value) {
  const key = path.normalize(value);
  if (existenceCache.has(key)) return existenceCache.get(key);
  const pending = existsAsPublicPath(value);
  if (existenceCache.size < maxExistenceCacheEntries) existenceCache.set(key, pending);
  return pending;
}

function isInsideRoot(value) {
  const relativePath = path.relative(validationRoot, value);
  return relativePath === '' || (!relativePath.startsWith('..') && !path.isAbsolute(relativePath));
}

function relative(file) {
  return path.relative(validationRoot, file).replace(/\\/g, '/');
}

function decode(value) {
  return String(value).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;/g, "'");
}

async function forEachLimit(items, limit, mapper) {
  let nextIndex = 0;
  const workerCount = Math.min(limit, items.length);
  const workers = Array.from({ length: workerCount }, async () => {
    while (nextIndex < items.length) {
      const currentIndex = nextIndex;
      nextIndex += 1;
      await mapper(items[currentIndex], currentIndex);
    }
  });
  await Promise.all(workers);
}

function positiveInteger(value, fallback) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function sortByFileAndRaw(items) {
  return [...items].sort((first, second) =>
    String(first.file || '').localeCompare(String(second.file || ''))
    || String(first.raw || first.message || '').localeCompare(String(second.raw || second.message || ''))
  );
}

async function isDirectory(value) {
  try {
    return (await fs.stat(value)).isDirectory();
  } catch {
    return false;
  }
}

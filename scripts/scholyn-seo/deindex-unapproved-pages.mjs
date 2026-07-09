#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { SEO_CONFIG } from './config.mjs';
import { ensureDir, readJsonIfExists, writeFileSafe } from './utils.mjs';

const manifest = await readJsonIfExists(SEO_CONFIG.manifestFile, { pages: [] });
const approvedFiles = new Set((manifest.pages || [])
  .filter((page) => page.kind === 'entity' && page.indexable)
  .map((page) => path.resolve(page.outputFile)));
const roots = Object.values(SEO_CONFIG.collections).map((collection) =>
  path.join(SEO_CONFIG.outputDir, collection.prefix.replace(/^\/+/, ''))
);
const dynamicTemplates = [
  path.join(SEO_CONFIG.outputDir, 'careers', 'details.html'),
  path.join(SEO_CONFIG.outputDir, 'careers', 'exam.html'),
  path.join(SEO_CONFIG.outputDir, 'universities', 'details.html')
];
const privateRoots = [
  'auth', 'admin', 'dashboard', 'student', 'school', 'counselor', 'assessment',
  'saved', 'university', 'university-connect', 'counselor-library',
  'counselor-academy', 'school-connect', 'campus', 'explore', 'experts', 'faq'
].map((dir) => path.join(SEO_CONFIG.outputDir, dir));
const changed = [];
const alreadyNoindex = [];

for (const root of roots) {
  for (const file of await entityIndexFiles(root)) {
    if (approvedFiles.has(path.resolve(file))) continue;
    await markNoindex(file, 'Record has not passed Scholyn publication quality gates.');
  }
}

for (const file of dynamicTemplates) {
  await markNoindex(file, 'Query-driven template; canonical entity pages use clean permanent URLs.');
}

for (const root of privateRoots) {
  for (const file of await allHtmlFiles(root)) {
    await markNoindex(file, 'Private, account or workflow page; excluded from public search discovery.');
  }
}

await ensureDir('.seo');
await writeFileSafe('.seo/deindexed-pages.json', JSON.stringify({
  generatedAt: new Date().toISOString(),
  policy: 'Unapproved, stale, thin and query-template pages remain accessible to users but are noindex,follow and excluded from sitemaps.',
  changed,
  alreadyNoindex
}, null, 2));

console.log(`Quality deindex pass complete. Updated: ${changed.length}. Already noindex: ${alreadyNoindex.length}.`);

async function entityIndexFiles(root) {
  try {
    const entries = await fs.readdir(root, { withFileTypes: true });
    const files = [];
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const candidate = path.join(root, entry.name, 'index.html');
      try {
        await fs.access(candidate);
        files.push(candidate);
      } catch {
        // A data slug may not have an HTML page yet.
      }
    }
    return files;
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

async function allHtmlFiles(root, output = []) {
  try {
    for (const entry of await fs.readdir(root, { withFileTypes: true })) {
      const full = path.join(root, entry.name);
      if (entry.isDirectory()) await allHtmlFiles(full, output);
      else if (entry.isFile() && entry.name.endsWith('.html')) output.push(full);
    }
    return output;
  } catch (error) {
    if (error.code === 'ENOENT') return output;
    throw error;
  }
}

async function markNoindex(file, reason) {
  try {
    const current = await fs.readFile(file, 'utf8');
    if (/<meta\s+name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(current)) {
      alreadyNoindex.push(relative(file));
      return;
    }

    const marker = `<!-- Scholyn quality gate: ${reason} -->`;
    const robots = '<meta name="robots" content="noindex,follow">';
    let updated;
    if (/<meta\s+name=["']robots["'][^>]*>/i.test(current)) {
      updated = current.replace(/<meta\s+name=["']robots["'][^>]*>/i, `${robots}\n  ${marker}`);
    } else if (/<\/head>/i.test(current)) {
      updated = current.replace(/<\/head>/i, `  ${robots}\n  ${marker}\n</head>`);
    } else {
      throw new Error(`Cannot add robots policy because </head> is missing: ${file}`);
    }
    await fs.writeFile(file, updated, 'utf8');
    changed.push(relative(file));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

function relative(file) {
  return path.relative(SEO_CONFIG.outputDir, file).replace(/\\/g, '/');
}

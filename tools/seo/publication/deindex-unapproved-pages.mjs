#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { SEO_CONFIG } from './config.mjs';
import { quarantineUnapprovedEntityHtml } from './unapproved-page-quarantine.mjs';
import { ensureDir, readJsonIfExists, writeFileSafe } from './utils.mjs';

const manifest = await readJsonIfExists(SEO_CONFIG.manifestFile, { pages: [] });
const approvedFiles = new Set((manifest.pages || [])
  .filter((page) => page.kind === 'entity' && page.indexable)
  .map((page) => path.resolve(page.outputFile)));
const roots = Object.values(SEO_CONFIG.collections).map((collection) =>
  path.join(SEO_CONFIG.outputDir, collection.prefix.replace(/^\/+/, ''))
);
const REMOVE_UNAPPROVED_COLLECTIONS = new Set(['universities', 'colleges']);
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
const quarantined = [];
const removed = [];

for (const root of roots) {
  const collection = path.basename(root);
  const hubHref = await existingHubHref(root, collection);
  for (const file of await entityIndexFiles(root)) {
    if (approvedFiles.has(path.resolve(file))) continue;
    if (REMOVE_UNAPPROVED_COLLECTIONS.has(collection)) {
      await removeUnapprovedInstitutionEntity(file);
      continue;
    }
    await quarantineUnapprovedEntity(
      file,
      hubHref,
      'Record has not passed Scholyn publication quality gates.'
    );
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
  policy: 'Incomplete college and university entity directories are removed from generated public code. Other unapproved entity types are quarantined with noindex notices. Query templates and private workflow pages remain accessible but noindex,follow.',
  changed,
  removed,
  quarantined,
  alreadyNoindex
}, null, 2));

console.log(`Quality cleanup complete. Removed incomplete institution pages: ${removed.length}. Updated: ${changed.length}. Quarantined other entity pages: ${quarantined.length}. Already noindex: ${alreadyNoindex.length}.`);

async function existingHubHref(root, collection) {
  try {
    await fs.access(path.join(root, 'index.html'));
    return `/${collection}/`;
  } catch (error) {
    if (error.code === 'ENOENT') return '/';
    throw error;
  }
}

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

async function removeUnapprovedInstitutionEntity(file) {
  try {
    const directory = path.dirname(file);
    removed.push(relative(directory));
    await fs.rm(directory, { recursive: true, force: true });
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

async function quarantineUnapprovedEntity(file, hubHref, reason) {
  try {
    const current = await fs.readFile(file, 'utf8');
    const fallbackTitle = path.basename(path.dirname(file))
      .split('-')
      .filter(Boolean)
      .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
      .join(' ');
    const updated = quarantineUnapprovedEntityHtml(current, {
      reason,
      hubHref,
      fallbackTitle
    });

    if (updated === current) {
      alreadyNoindex.push(relative(file));
      return;
    }

    await fs.writeFile(file, updated, 'utf8');
    const relativeFile = relative(file);
    changed.push(relativeFile);
    quarantined.push(relativeFile);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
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

#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const PUBLICATION_INDEX = path.join(ROOT, 'data', 'generated', 'institutions', 'publication-index.json');
const SITE_NAME = 'Scholyn';

const publication = JSON.parse(await fs.readFile(PUBLICATION_INDEX, 'utf8'));
const records = Array.isArray(publication?.records) ? publication.records : [];
const groups = new Map();

for (const record of records) {
  const key = normalizeTitle(record?.title);
  if (!key) continue;
  const list = groups.get(key) || [];
  list.push(record);
  groups.set(key, list);
}

let updated = 0;
for (const group of groups.values()) {
  if (group.length < 2) continue;
  for (const record of group) {
    const suffix = String(record.aisheCode || record.id || record.slug || '').trim();
    if (!suffix || !record.pathname) continue;
    const filePath = path.join(ROOT, record.pathname.replace(/^\/+|\/+$/g, ''), 'index.html');
    let html;
    try {
      html = await fs.readFile(filePath, 'utf8');
    } catch (error) {
      if (error?.code === 'ENOENT') continue;
      throw error;
    }

    const escapedSuffix = escapeHtml(suffix);
    const titlePattern = new RegExp(`(<title>)([^<]*?)( \\| ${SITE_NAME.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}<\\/title>)`, 'i');
    const ogPattern = /(<meta property="og:title" content=")([^"]*?)( \| Scholyn">)/i;
    const next = html
      .replace(titlePattern, (_, open, current, close) => current.includes(`(${escapedSuffix})`) ? `${open}${current}${close}` : `${open}${current} (${escapedSuffix})${close}`)
      .replace(ogPattern, (_, open, current, close) => current.includes(`(${escapedSuffix})`) ? `${open}${current}${close}` : `${open}${current} (${escapedSuffix})${close}`);

    if (next !== html) {
      await fs.writeFile(filePath, next, 'utf8');
      updated += 1;
    }
  }
}

console.log(`Institution SEO title disambiguation updated ${updated} duplicate-title page(s).`);

function normalizeTitle(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

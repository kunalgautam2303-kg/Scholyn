#!/usr/bin/env node
import fs from 'node:fs/promises';
import { SEO_CONFIG } from './scholyn-seo/config.mjs';
import { readJsonIfExists } from './scholyn-seo/utils.mjs';

const manifest = await readJsonIfExists(SEO_CONFIG.manifestFile, { pages: [] });
const reportedTypes = ['careers', 'exams', 'universities'];
const enforcedTypes = new Set(['careers', 'exams']);
const failures = [];
const summaries = [];

for (const type of reportedTypes) {
  const required = SEO_CONFIG.collections[type].minWordCount;
  const pages = (manifest.pages || []).filter((page) => page.kind === 'entity' && page.type === type && page.indexable !== false);
  const counts = [];

  for (const page of pages) {
    let html;
    try {
      html = await fs.readFile(page.outputFile, 'utf8');
    } catch (error) {
      failures.push(`${type}/${page.slug}: generated file is missing (${error.code || error.message})`);
      continue;
    }

    const body = html.match(/<body[\s\S]*?<\/body>/i)?.[0] || '';
    const visible = decodeHtml(body
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' '));
    const words = visible.match(/[A-Za-z0-9][A-Za-z0-9'’-]*/g)?.length || 0;
    counts.push(words);

    if (enforcedTypes.has(type) && words < required) {
      failures.push(`${type}/${page.slug}: ${words} visible words; minimum ${required}`);
    }
  }

  summaries.push({
    type,
    pages: pages.length,
    minimum: counts.length ? Math.min(...counts) : 0,
    average: counts.length ? Math.round(counts.reduce((sum, value) => sum + value, 0) / counts.length) : 0,
    maximum: counts.length ? Math.max(...counts) : 0,
    required,
    enforced: enforcedTypes.has(type)
  });
}

for (const summary of summaries) {
  const policy = summary.enforced ? `required ${summary.required}` : 'reported only; official-source evidence controls publication';
  console.log(`${summary.type}: ${summary.pages} public pages, visible words min/avg/max ${summary.minimum}/${summary.average}/${summary.maximum}, ${policy}`);
}

if (failures.length) {
  console.error('Rendered library depth validation failed:');
  for (const failure of failures.slice(0, 100)) console.error(`- ${failure}`);
  if (failures.length > 100) console.error(`- ...and ${failures.length - 100} additional failures`);
  process.exit(1);
}

console.log('Rendered library depth validation passed.');

function decodeHtml(value) {
  return String(value)
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}

#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { writeJsonWithRetry } from '../../scripts/write-file-retry.mjs';

const root = process.cwd();
const file = path.join(root, 'data', 'engineering-details.json');
const doc = JSON.parse(await fs.readFile(file, 'utf8'));
const career = (doc.careers || []).find(item => item.id === 'data-science-engineer');

if (!career) {
  throw new Error('Reviewed Engineering profile missing: data-science-engineer');
}

const specificLead = 'Data Science Engineer focuses on engineering reliable data pipelines, feature systems, model-ready datasets, analytical services and production data platforms that operationalize data science at scale.';
const existing = String(career.overview || '').trim();

if (!existing.startsWith(specificLead)) {
  const remainder = existing.replace(/^[^.!?]*[.!?]\s*/, '').trim();
  career.overview = remainder ? `${specificLead} ${remainder}` : specificLead;
  await writeJsonWithRetry(file, doc);
  console.log('Normalized Data Science Engineer reviewed focus for deterministic Phase 1 extraction.');
} else {
  console.log('Reviewed Data Science Engineer focus already normalized.');
}

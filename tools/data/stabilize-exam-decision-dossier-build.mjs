#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { writeJsonWithRetry } from '../../scripts/write-file-retry.mjs';

const root = process.cwd();
const dataDir = path.join(root, 'data');
const files = ['exam-profiles-v2.json', 'exam-details.json', 'exam-cycle-status.json'];

async function readJson(file) {
  return JSON.parse(await fs.readFile(file, 'utf8'));
}

async function writeJson(file, value) {
  await writeJsonWithRetry(file, value);
}

const runtimePath = path.join(dataDir, 'exam-profiles-v2.json');
const runtime = await readJson(runtimePath);
const deterministicStamp = (runtime.exams || [])
  .map(exam => String(exam?.lastVerifiedAt || '').trim())
  .filter(Boolean)
  .sort()
  .at(-1) || null;

for (const name of files) {
  const file = path.join(dataDir, name);
  const document = await readJson(file);
  document.generatedAt = deterministicStamp;
  await writeJson(file, document);
}

console.log(`Exam dossier generated metadata stabilized at ${deterministicStamp || 'null'}.`);

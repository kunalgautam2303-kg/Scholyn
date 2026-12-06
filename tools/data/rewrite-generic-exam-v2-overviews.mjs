#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { writeJsonWithRetry } from '../../scripts/write-file-retry.mjs';

const root = process.cwd();
const dataDir = path.join(root, 'data');
const contentDir = path.join(root, 'content', 'exams');

const genericPatterns = [
  /entrance pathway used for admission into/i,
  /commerce, finance or professional certification pathway used for/i,
  /general entrance pathway used by universities or institutes/i,
  /education entrance or eligibility pathway used for/i,
  /media and communication entrance pathway used for/i
];

const clean = value => String(value || '').replace(/\s+/g, ' ').trim();
const isGeneric = value => genericPatterns.some(pattern => pattern.test(clean(value)));

function metaFromOverview(exam, overview) {
  let text = clean(`${exam.name}: ${overview}`);
  if (text.length <= 160) return text;
  const clipped = text.slice(0, 157).replace(/\s+\S*$/, '').trim();
  return `${clipped}...`;
}

function specificOverview(exam) {
  const fullName = clean(exam.fullName || exam.name);
  const level = clean(exam.level || 'competitive');
  const authority = clean(exam?.authority?.name || 'its official authority');
  const outcomes = (exam?.admissionOrRecruitmentOutcomes?.coursesOrPosts || []).map(clean).filter(Boolean).slice(0, 3);
  const institutions = (exam?.admissionOrRecruitmentOutcomes?.institutionsOrServices || []).map(clean).filter(Boolean).slice(0, 3);
  const selection = (exam?.selectionProcess || []).map(clean).filter(Boolean).slice(0, 2);

  const sentences = [
    `${fullName} (${exam.name}) is a ${level} examination, admission, recruitment or professional-qualification route governed by ${authority}.`,
    outcomes.length
      ? `It is used for ${outcomes.join('; ')}.`
      : `Its eligible programmes, posts or professional outcomes are defined by ${authority}.`,
    institutions.length ? `Recorded accepting institutions or services include ${institutions.join('; ')}.` : '',
    selection.length ? `The selection path includes ${selection.join(' ')}` : '',
    `Candidates should use the official ${exam.name} notification for the current cycle because dates, fees, eligibility details, pattern rules and participating institutions or services can change.`
  ].filter(Boolean);

  return clean(sentences.join(' '));
}

function applyOverview(exam, overview) {
  exam.overview = overview;
  exam.metaDescription = metaFromOverview(exam, overview);
  const purposeFaq = (exam.faqs || []).find(faq => String(faq.id || '').endsWith('-purpose'));
  if (purposeFaq) purposeFaq.answer = overview;
}

function rewriteExam(exam) {
  if (!exam || exam.schemaVersion !== 2 || !isGeneric(exam.overview)) return false;
  applyOverview(exam, specificOverview(exam));
  return true;
}

async function readJson(file) {
  return JSON.parse(await fs.readFile(file, 'utf8'));
}

async function writeJson(file, value) {
  await writeJsonWithRetry(file, value);
}

async function walk(dir) {
  const out = [];
  let entries = [];
  try { entries = await fs.readdir(dir, { withFileTypes: true }); }
  catch (error) { if (error?.code === 'ENOENT') return out; throw error; }
  for (const entry of entries) {
    if (entry.name === 'cycles') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await walk(full));
    else if (entry.isFile() && entry.name.endsWith('.json') && !entry.name.startsWith('_')) out.push(full);
  }
  return out;
}

const aggregatePath = path.join(dataDir, 'exam-details.json');
const aggregate = await readJson(aggregatePath);
const replacements = new Map();
let aggregateChanged = 0;
for (const exam of aggregate.exams || []) {
  if (rewriteExam(exam)) aggregateChanged += 1;
  replacements.set(exam.id, { overview: exam.overview, metaDescription: exam.metaDescription });
}
await writeJson(aggregatePath, aggregate);

let canonicalChanged = 0;
for (const file of await walk(contentDir)) {
  const doc = await readJson(file);
  const exam = doc?.exam;
  if (!exam?.id || exam.schemaVersion !== 2) continue;
  const replacement = replacements.get(exam.id);
  if (!replacement) continue;
  const needsUpdate = exam.overview !== replacement.overview || exam.metaDescription !== replacement.metaDescription || isGeneric(exam.overview);
  if (needsUpdate) {
    applyOverview(exam, replacement.overview);
    await writeJson(file, doc);
    canonicalChanged += 1;
  }
}

const remaining = (aggregate.exams || []).filter(exam => isGeneric(exam.overview) || isGeneric(exam.metaDescription));
if (remaining.length) {
  throw new Error(`Generic Exam V2 copy remains after rewrite: ${remaining.map(exam => exam.id).join(', ')}`);
}

console.log(`Generic Exam V2 overview migration complete: ${aggregateChanged} aggregate profiles rewritten; ${canonicalChanged} canonical records synchronized; 0 generic overviews remain.`);

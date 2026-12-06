#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { writeJsonWithRetry } from '../../../scripts/write-file-retry.mjs';

const root = process.cwd();
const dataDir = path.join(root, 'data');
const examContentDir = path.join(root, 'content', 'exams');
const cyclesDir = path.join(examContentDir, 'cycles');
const policyPath = path.join(examContentDir, '_cycle-policies.json');

async function readJson(file, fallback = null) {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch (error) {
    if (error?.code === 'ENOENT') return fallback;
    throw error;
  }
}

async function writeJson(file, value) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await writeJsonWithRetry(file, value);
}

async function walkJson(dir) {
  const files = [];
  let entries = [];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch (error) {
    if (error?.code === 'ENOENT') return files;
    throw error;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...await walkJson(full));
    else if (entry.isFile() && entry.name.endsWith('.json') && !entry.name.startsWith('_')) files.push(full);
  }
  return files;
}

function clean(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function array(value) {
  return Array.isArray(value) ? value.filter(Boolean) : [];
}

function policyFor(examId, policyDoc) {
  const explicit = policyDoc?.policies?.[examId];
  if (explicit) return explicit;
  return {
    model: policyDoc?.defaultModel || 'single-cycle',
    summary: 'This named examination follows the live schedule, application and result notices published by its responsible official authority.'
  };
}

function publicCoverageErrors(exam) {
  const errors = [];
  const official = clean(exam.authority?.officialWebsite || exam.officialWebsite);
  const outcomes = exam.admissionOrRecruitmentOutcomes || {};
  const preparation = exam.preparation || {};
  const eligibility = exam.eligibilityFramework || {};
  const pattern = exam.patternFramework || {};

  if (!clean(exam.id)) errors.push('missing id');
  if (!clean(exam.name)) errors.push('missing name');
  if (clean(exam.overview).length < 80) errors.push('overview too short');
  if (!official.startsWith('http')) errors.push('missing official route');
  if (clean(eligibility.academicQualification || exam.eligibility).length < 30) errors.push('missing academic eligibility');
  if (!clean(pattern.mode || exam.mode)) errors.push('missing mode');
  if (!clean(pattern.markingNotes || exam.examPattern)) errors.push('missing pattern/marking context');
  if (!array(exam.syllabusFramework).length && !array(exam.syllabus).length) errors.push('missing syllabus');
  if (!array(exam.selectionProcess).length) errors.push('missing selection process');
  if (!array(outcomes.coursesOrPosts).length && !array(exam.admissionOptions).length) errors.push('missing outcomes');
  if (!array(preparation.coreStrategy).length && !array(exam.preparationTips).length) errors.push('missing preparation strategy');
  if (!array(exam.sources).some(source => clean(source?.url).startsWith('http'))) errors.push('missing official evidence source');
  if (!clean(exam.cyclePolicy?.summary)) errors.push('missing cycle policy');
  if (!exam.currentCycleRecord && !official) errors.push('no current cycle or live official route');
  return errors;
}

const cyclesByExam = new Map();
for (const file of await walkJson(cyclesDir)) {
  const cycle = await readJson(file, null);
  if (!cycle?.examId || cycle.schemaVersion !== 1) continue;
  const previous = cyclesByExam.get(cycle.examId);
  if (!previous || clean(cycle.lastVerifiedAt) >= clean(previous.lastVerifiedAt)) cyclesByExam.set(cycle.examId, cycle);
}

const policyDoc = await readJson(policyPath, { schemaVersion: 1, defaultModel: 'single-cycle', policies: {} });
const runtimeFiles = ['exam-profiles-v2.json', 'exam-details.json'];
let runtimeExamCount = 0;
let cycleCount = 0;
const missingSingleCycle = [];
const distributedOrMultiWindow = [];
const publicIncomplete = [];

for (const name of runtimeFiles) {
  const file = path.join(dataDir, name);
  const document = await readJson(file, null);
  if (!document || !Array.isArray(document.exams)) continue;

  document.exams = document.exams.map(exam => {
    const cycle = cyclesByExam.get(exam.id) || null;
    const cyclePolicy = policyFor(exam.id, policyDoc);
    const completed = {
      ...exam,
      cyclePolicy,
      currentCycleRecord: cycle
    };

    if (name === 'exam-profiles-v2.json') {
      runtimeExamCount += 1;
      if (cycle) cycleCount += 1;
      else if (cyclePolicy.model === 'single-cycle') missingSingleCycle.push(exam.id);
      else distributedOrMultiWindow.push(exam.id);
      const coverageErrors = publicCoverageErrors(completed);
      if (coverageErrors.length) publicIncomplete.push({ examId: exam.id, errors: coverageErrors });
    }
    return completed;
  });

  const stamps = document.exams
    .map(exam => exam.currentCycleRecord?.lastVerifiedAt || exam.lastVerifiedAt)
    .filter(Boolean)
    .sort();
  document.generatedAt = stamps.at(-1) || document.generatedAt || null;
  await writeJson(file, document);
}

const cycleStatusPath = path.join(dataDir, 'exam-cycle-status.json');
const cycleStatus = await readJson(cycleStatusPath, { schemaVersion: 1, records: [] });
cycleStatus.records = (cycleStatus.records || []).map(record => {
  const policy = policyFor(record.examId, policyDoc);
  const cycle = cyclesByExam.get(record.examId) || null;
  return {
    ...record,
    cycleModel: policy.model,
    cycleModelSummary: policy.summary,
    currentPhase: cycle?.currentPhase || null,
    hasPublicCurrentRoute: Boolean(cycle || clean(policy.summary))
  };
});
const statusStamps = [...cyclesByExam.values()].map(cycle => cycle.lastVerifiedAt).filter(Boolean).sort();
cycleStatus.generatedAt = statusStamps.at(-1) || cycleStatus.generatedAt || null;
await writeJson(cycleStatusPath, cycleStatus);

const report = {
  schemaVersion: 1,
  generatedAt: statusStamps.at(-1) || null,
  inventoryTotal: runtimeExamCount,
  publicCompleteProfiles: runtimeExamCount - publicIncomplete.length,
  publicIncompleteProfiles: publicIncomplete.length,
  publicIncompleteExamIds: publicIncomplete.map(item => item.examId).sort(),
  publicIncompleteDetails: publicIncomplete,
  currentCycleRecords: cycleCount,
  explicitDistributedOrMultiWindowPolicies: distributedOrMultiWindow.length,
  singleCycleProfilesUsingLiveOfficialRoute: missingSingleCycle.length,
  singleCycleResearchBacklogExamIds: missingSingleCycle.sort(),
  policy: 'Every public Exam V2 profile must have a complete stable decision dossier, official evidence and a current-information route. Exact annual dates/fees are published from a separate official cycle record where researched; otherwise the public page links the responsible authority without inventing annual facts.'
};
await writeJson(path.join(dataDir, 'exam-library-completion-report.json'), report);

if (publicIncomplete.length) {
  const detail = publicIncomplete.map(item => `${item.examId}: ${item.errors.join(', ')}`).join('\n');
  throw new Error(`Exam Library public completion failed for ${publicIncomplete.length}/${runtimeExamCount} profile(s):\n${detail}`);
}

console.log(`Exam Library public completion passed: ${runtimeExamCount}/${runtimeExamCount} profiles; ${cycleCount} exact current-cycle record(s); ${distributedOrMultiWindow.length} distributed/multi-window route(s); ${missingSingleCycle.length} named exams using their live official authority for changing facts.`);

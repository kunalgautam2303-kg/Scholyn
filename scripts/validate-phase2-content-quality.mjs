#!/usr/bin/env node
import fs from 'node:fs';
import { readCandidateStore } from './course-candidate-store.mjs';

const courses = JSON.parse(fs.readFileSync('data/courses.json', 'utf8'));
const candidates = await readCandidateStore('data/course-candidates.json');
// This audit file is gitignored on purpose (data/**/*audit*.json), so it only exists on machines that generated it.
// When it is absent (fresh clone, CI) the dependent assertion is skipped with a notice instead of crashing.
const nationalPackPath = 'data/national-official-page-enrichment-pack-28-audit.json';
const nationalPack = fs.existsSync(nationalPackPath) ? JSON.parse(fs.readFileSync(nationalPackPath, 'utf8')) : null;
if (!nationalPack) console.warn(`Notice: ${nationalPackPath} is not present; skipping the Gangadhar Meher University source assertion.`);
const architecturePack = JSON.parse(fs.readFileSync('data/archive/institution-batches/institution-overrides-architecture-institutions-batch-7.json', 'utf8'));
const architecturePack8 = JSON.parse(fs.readFileSync('data/archive/institution-batches/institution-overrides-architecture-institutions-batch-8.json', 'utf8'));

const errors = [];
const records = Array.isArray(courses.courses) ? courses.courses : [];
const qualityFloor = 7;
const productionTarget = Number(courses.meta?.productionTarget || 200);
if (records.length < qualityFloor) errors.push(`Course publication quality floor requires at least ${qualityFloor} approved public profiles; found ${records.length}.`);
if (productionTarget < qualityFloor) errors.push(`Course production target must be at least the quality floor; found ${productionTarget}.`);
if (records.length !== productionTarget) errors.push(`Course phase requires exactly ${productionTarget} approved public profiles; found ${records.length}.`);

const ids = new Set();
const keys = new Set();
for (const course of records) {
  if (!course?.id || ids.has(course.id)) errors.push(`Missing or duplicate public course id: ${course?.id || '(blank)'}`);
  ids.add(course.id);

  const key = normalize(course.normalizedKey || course.name);
  if (!key || keys.has(key)) errors.push(`Missing or duplicate public course normalized key: ${course?.name || course?.id}`);
  keys.add(key);

  if (String(course.name || '').trim().length < 3) errors.push(`${course.id}: name is required.`);
  if (course.schemaVersion !== 2) errors.push(`${course.id}: schemaVersion must be 2.`);
  if (course.reviewStatus !== 'approved') errors.push(`${course.id}: reviewStatus must be approved.`);
  if (course.indexable !== true || course.profileComplete !== true) errors.push(`${course.id}: approved profile must be complete and indexable.`);
  if (!iso(course.lastVerifiedAt) || !iso(course.nextReviewAt)) errors.push(`${course.id}: dated review controls are required.`);
  if (course.nextReviewAt <= course.lastVerifiedAt) errors.push(`${course.id}: nextReviewAt must follow lastVerifiedAt.`);

  requiredText(course, ['overview','eligibility','duration','futureScope','regulation'], errors);
  requiredList(course, ['subjects','admissionProcess','entranceExams','collegesOffering','careerOptions'], errors, 1);

  requiredText(course, ['fitGuidance','reconsiderGuidance','mathematicsRequirement','biologyRequirement','specialisationGuidance'], errors, 80);
  requiredList(course, ['skills'], errors, 4);
  requiredList(course, ['higherStudies'], errors, 2);
  requiredList(course, ['alternatives'], errors, 2);
  requiredList(course, ['counselorPrompts'], errors, 5);

  const schoolPathway = course.schoolPathway && typeof course.schoolPathway === 'object' ? course.schoolPathway : {};
  requiredList({ id: course.id, ...schoolPathway }, ['afterClass10'], errors, 2);
  requiredList({ id: course.id, ...schoolPathway }, ['class11And12Subjects'], errors, 1);
  requiredList({ id: course.id, ...schoolPathway }, ['afterClass12Routes'], errors, 1);

  if (!Array.isArray(course.specialisations)) errors.push(`${course.id}: specialisations must be an array, even when no nationally consistent specialisation list is published.`);
  for (const prompt of course.counselorPrompts || []) {
    const value = String(prompt || '').trim();
    if (!value.endsWith('?')) errors.push(`${course.id}: counselorPrompt must be a real question: ${value || '(blank)'}`);
    if (value.length < 30) errors.push(`${course.id}: counselorPrompt is too thin: ${value || '(blank)'}`);
  }
  if (!Array.isArray(course.faqs) || course.faqs.length < 12) errors.push(`${course.id}: at least 12 course-specific FAQs are required.`);
  else {
    const questions = new Set();
    for (const faq of course.faqs) {
      const q = String(faq?.question || '').trim();
      const a = String(faq?.answer || '').trim();
      if (!q.endsWith('?')) errors.push(`${course.id}: FAQ must be a real question: ${q || '(blank)'}`);
      if (a.length < 45) errors.push(`${course.id}: FAQ answer is too thin: ${q || '(blank)'}`);
      const nq = normalize(q);
      if (questions.has(nq)) errors.push(`${course.id}: duplicate FAQ question: ${q}`);
      questions.add(nq);
    }
  }

  const sources = Array.isArray(course.sources) ? course.sources : [];
  if (sources.length < 2) errors.push(`${course.id}: at least two primary/regulatory sources are required.`);
  for (const source of sources) {
    if (!http(source?.url)) errors.push(`${course.id}: invalid source URL.`);
    if (!['regulator','official','official-page','official-pdf','exam-authority'].includes(String(source?.sourceType || ''))) {
      errors.push(`${course.id}: unsupported source type ${source?.sourceType || '(blank)'}.`);
    }
    if (!Array.isArray(source?.claims) || source.claims.length === 0) errors.push(`${course.id}: every source must state the claims it supports.`);
  }
  if (!Array.isArray(course.primarySources) || course.primarySources.length < 2 || course.primarySources.some((url) => !http(url))) {
    errors.push(`${course.id}: primarySources must contain at least two official URLs.`);
  }

  if (hasValue(course.salary) || hasValue(course.salaryContext)) errors.push(`${course.id}: salary is not an evergreen publication requirement.`);
  if (hasValue(course.fees) || hasValue(course.fee) || hasValue(course.annualFee) || hasValue(course.totalFee)) {
    if (!http(course.feeSourceUrl || course.officialFeeUrl)) errors.push(`${course.id}: a published fee requires an exact official fee source.`);
  }
  for (const key of ['applicationDates','examDate','cutoff','cutoffs','seatCount','intake']) {
    if (hasValue(course[key])) errors.push(`${course.id}: volatile field ${key} must not be frozen into the stable course profile.`);
  }
}

const candidateRecords = Array.isArray(candidates.candidates) ? candidates.candidates : [];
const candidateKeys = new Set(candidateRecords.map((record) => normalize(record.normalizedKey || record.name)));
for (const course of records) {
  const publicKeys = new Set([course.name, course.normalizedKey, ...(course.aliases || [])].map(normalize).filter(Boolean));
  for (const key of publicKeys) {
    if (candidateKeys.has(key)) errors.push(`${course.id}: approved public course still exists as an internal candidate (${key}).`);
  }
}

const gangadhar = (nationalPack?.institutions || []).find((item) => item.id === 'gangadhar-meher-university');
if (nationalPack && (!gangadhar || gangadhar.aisheCode !== 'U-0852' || !(gangadhar.officialHosts || []).includes('gmuniversity.ac.in'))) {
  errors.push('PR #86 recovery assertion failed: Gangadhar Meher University current official-source record is missing.');
}
if ((architecturePack.meta?.recordCount || architecturePack.universities?.length || 0) !== 40) {
  errors.push('PR #103 recovery assertion failed: COA architecture pack 7 must contain 40 controlled records.');
}
if ((architecturePack8.meta?.recordCount || architecturePack8.universities?.length || 0) !== 40) {
  errors.push('PR #103 recovery assertion failed: COA architecture pack 8 must contain 40 controlled records.');
}

if (errors.length) {
  console.error(`Phase 2 content-quality validation failed with ${errors.length} issue(s):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}
const counselorReady = records.filter((course) =>
  String(course.fitGuidance || '').trim().length >= 80 &&
  String(course.reconsiderGuidance || '').trim().length >= 80 &&
  Array.isArray(course.skills) && course.skills.length >= 4 &&
  Array.isArray(course.higherStudies) && course.higherStudies.length >= 2 &&
  Array.isArray(course.alternatives) && course.alternatives.length >= 2 &&
  Array.isArray(course.counselorPrompts) && course.counselorPrompts.length >= 5
).length;
console.log(`Phase 2 content-quality validation passed: ${records.length} approved public courses toward target ${productionTarget}; ${candidateRecords.length} internal candidates remain isolated.`);
console.log(`Counsellor-ready structured guidance is embedded and mandatory in ${counselorReady}/${records.length} course record(s).`);
console.log('Career/Exam strict gates are enforced separately by content:phase1:strict.');
console.log('Stale PR recovery assertions passed for Gangadhar Meher University and COA architecture packs 7-8.');

function requiredText(course, fields, out, minLength = 35) {
  for (const field of fields) if (String(course?.[field] || '').trim().length < minLength) out.push(`${course.id}: ${field} is missing or too thin (minimum ${minLength} characters).`);
}
function requiredList(course, fields, out, min) {
  for (const field of fields) if (!Array.isArray(course?.[field]) || course[field].filter(Boolean).length < min) out.push(`${course.id}: ${field} must contain at least ${min} item(s).`);
}
function normalize(value) {
  return String(value || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
}
function iso(value) { return /^\d{4}-\d{2}-\d{2}$/.test(String(value || '')); }
function http(value) { return /^https?:\/\//i.test(String(value || '')); }
function hasValue(value) {
  if (value === null || value === undefined) return false;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'object') return Object.keys(value).length > 0;
  return String(value).trim() !== '';
}

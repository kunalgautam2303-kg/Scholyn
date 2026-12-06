import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { buildReviewedExamExpansion } from '../scripts/exam-coverage-150.mjs';

const root = process.cwd();
const readJson = relative => JSON.parse(fs.readFileSync(path.join(root, relative), 'utf8'));
const readText = relative => fs.readFileSync(path.join(root, relative), 'utf8');

const examIndex = readJson('data/exams.json');
const runtime = readJson('data/exam-profiles-v2.json');
const compatibility = readJson('data/exam-details.json');
const cycleStatus = readJson('data/exam-cycle-status.json');
const completion = readJson('data/exam-library-completion-report.json');

test('Exam public runtime is generated from canonical Exam Profile V2 content', () => {
  assert.equal(runtime.schemaVersion, 2);
  assert.equal(runtime.sourceLayer, 'content/exams');
  assert.equal(runtime.exams.length, examIndex.exams.length);
  assert.equal(compatibility.compatibilityAlias, true);
  assert.equal(compatibility.deprecatedSourceName, 'data/exam-details.json');
  assert.equal(compatibility.exams.length, runtime.exams.length);

  const expectedStamp = runtime.exams
    .map(exam => String(exam.currentCycleRecord?.lastVerifiedAt || exam.lastVerifiedAt || '').trim())
    .filter(Boolean)
    .sort()
    .at(-1) || null;
  assert.equal(runtime.generatedAt, expectedStamp, 'generated metadata must be deterministic');
  assert.equal(compatibility.generatedAt, expectedStamp);
});

test('Every Exam Library record exposes decision-filter and dossier metadata', () => {
  const allowedRequirementStates = new Set(['required', 'not-stated', 'varies']);
  const allowedLevelGroups = new Set(['after-class-10', 'after-class-12', 'after-graduation', 'varies']);
  const allowedModeGroups = new Set(['online', 'offline', 'varies']);
  const allowedTypes = new Set(['entrance', 'recruitment', 'professional']);

  for (const exam of examIndex.exams) {
    assert.ok(allowedLevelGroups.has(exam.levelGroup), `${exam.id}: levelGroup`);
    assert.ok(allowedModeGroups.has(exam.modeGroup), `${exam.id}: modeGroup`);
    assert.ok(allowedTypes.has(exam.examType), `${exam.id}: examType`);
    assert.ok(allowedRequirementStates.has(exam.mathRequirement), `${exam.id}: mathRequirement`);
    assert.ok(allowedRequirementStates.has(exam.biologyRequirement), `${exam.id}: biologyRequirement`);
    assert.equal(typeof exam.verifiedCycleAvailable, 'boolean', `${exam.id}: verifiedCycleAvailable`);
    assert.ok(String(exam.dossierStatus || '').length > 5, `${exam.id}: dossierStatus`);
  }
});


test('Exam 150-guide expansion contains exactly 65 reviewed official-authority routes', () => {
  const expansion = buildReviewedExamExpansion();
  assert.equal(expansion.length, 65);
  assert.equal(new Set(expansion.map(exam => exam.id)).size, 65);
  for (const exam of expansion) {
    assert.match(exam.officialWebsite, /^https?:\/\//, exam.id + ': official website');
    assert.ok(String(exam.authorityName || '').length >= 3, exam.id + ': authority name');
    assert.ok(String(exam.overview || '').length >= 160, exam.id + ': overview');
    assert.equal(exam.lastVerifiedAt, '2026-09-04');
    assert.equal(exam.nextReviewAt, '2026-10-04');
    for (const field of ['dates','examDate','applicationDates','registrationDates','applicationFee','fees','admitCardDate','resultDate','counsellingDates','currentYear','cycleYear']) {
      assert.equal(Object.hasOwn(exam, field), false, exam.id + ': volatile field ' + field);
    }
  }
});

test('Every current Exam Library profile passes public completion', () => {
  assert.equal(examIndex.productionTarget, 150, 'Exam production target');
  assert.equal(examIndex.exams.length, 150, 'current Exam Library inventory must remain 150/150 complete');
  assert.equal(completion.inventoryTotal, examIndex.exams.length);
  assert.equal(completion.publicCompleteProfiles, examIndex.exams.length);
  assert.equal(completion.publicIncompleteProfiles, 0);
  assert.deepEqual(completion.publicIncompleteExamIds, []);
  assert.ok(completion.currentCycleRecords >= 1, 'expected researched current-cycle records');

  for (const exam of runtime.exams) {
    assert.equal(exam.schemaVersion, 2, `${exam.id}: schemaVersion`);
    assert.ok(String(exam.overview || '').trim().length >= 80, `${exam.id}: overview`);
    assert.match(String(exam.authority?.officialWebsite || exam.officialWebsite || ''), /^https?:\/\//, `${exam.id}: official route`);
    assert.ok(String(exam.eligibilityFramework?.academicQualification || exam.eligibility || '').trim().length >= 30, `${exam.id}: eligibility`);
    assert.ok(String(exam.patternFramework?.mode || exam.mode || '').trim(), `${exam.id}: mode`);
    assert.ok(String(exam.patternFramework?.markingNotes || exam.examPattern || '').trim(), `${exam.id}: pattern`);
    assert.ok((exam.syllabusFramework || exam.syllabus || []).length, `${exam.id}: syllabus`);
    assert.ok((exam.selectionProcess || []).length, `${exam.id}: selection process`);
    assert.ok((exam.admissionOrRecruitmentOutcomes?.coursesOrPosts || exam.admissionOptions || []).length, `${exam.id}: outcomes`);
    assert.ok((exam.preparation?.coreStrategy || exam.preparationTips || []).length, `${exam.id}: preparation`);
    assert.ok((exam.sources || []).some(source => /^https?:\/\//.test(String(source?.url || ''))), `${exam.id}: official evidence`);
    assert.ok(String(exam.cyclePolicy?.summary || '').trim().length >= 30, `${exam.id}: current-information route`);
    assert.ok(exam.currentCycleRecord === null || typeof exam.currentCycleRecord === 'object', `${exam.id}: currentCycleRecord`);
  }
});


test('Exam dossiers contain no repeated generated pattern narrative or malformed copy', () => {
  for (const exam of runtime.exams) {
    const marking = String(exam.patternFramework?.markingNotes || '').replace(/\s+/g, ' ').trim();
    const stages = (exam.patternFramework?.stages || []).map(value => String(value || '').replace(/\s+/g, ' ').trim());
    assert.equal(stages.some(stage => normalize(stage) === normalize(marking) && marking.length >= 40), false, exam.id + ': duplicate marking/stage narrative');
    for (const faq of exam.faqs || []) {
      const answer = String(faq.answer || '');
      assert.doesNotMatch(answer, /\bexamination examination\b/i, exam.id + ': malformed FAQ');
      assert.doesNotMatch(answer, /official authority for .+ is recorded as the official authority\/context for/i, exam.id + ': generic authority FAQ');
    }
  }
});

test('Exam dossiers meet expanded FAQ coverage without inventing an unverified annual cycle', () => {
  const cycleById = new Map(cycleStatus.records.map(record => [record.examId, record]));
  for (const exam of runtime.exams) {
    assert.ok(Array.isArray(exam.faqs) && exam.faqs.length >= 20, `${exam.id}: expected at least 20 FAQs`);
    assert.equal(exam.decisionDossier?.faqCount, exam.faqs.length, `${exam.id}: FAQ count`);
    assert.equal(exam.decisionDossier?.stableProfile, 'exam-profile-v2', `${exam.id}: stable profile marker`);

    const cycle = cycleById.get(exam.id);
    assert.ok(cycle, `${exam.id}: cycle status entry`);
    if (!exam.currentCycleRecord) {
      assert.ok(String(exam.cyclePolicy?.summary || '').length >= 30, `${exam.id}: live official route when no exact cycle is recorded`);
    }
  }
});

test('Exam UI renders current-cycle research and never exposes verification placeholders', () => {
  const publicDetails = readText('assets/js/exam-details.js');
  const sourceDetails = readText('src/pages/exams/exam-details.js');
  const publicLibrary = readText('assets/js/exam-library.js');
  const publicV2 = readText('assets/js/exam-v2-sections.js');
  const sourceV2 = readText('src/pages/exams/exam-v2-sections.js');
  const publicCss = readText('assets/css/exam-details.css');
  const sourceCss = readText('src/styles/pages/exam-details.css');

  assert.equal(publicDetails, sourceDetails, 'Exam details R9 source mirror');
  assert.equal(publicV2, sourceV2, 'Exam V2 R9 source mirror');
  assert.equal(publicCss, sourceCss, 'Exam details CSS R9 source mirror');
  assert.match(publicDetails, /exam-profiles-v2\.json/);
  assert.match(publicDetails, /exam-details\.json/);
  for (const id of ['examLevelFilter', 'examDomainFilter', 'examScopeFilter', 'examTypeFilter', 'examModeFilter', 'examMathFilter', 'examBiologyFilter', 'examCycleFilter']) {
    assert.match(publicLibrary, new RegExp(id));
  }
  assert.match(publicLibrary, /Compare Exams/);
  assert.match(publicV2, /Current Cycle & Key Dates/);
  assert.match(publicV2, /currentCycleRecord/);
  assert.match(publicV2, /Application & Exam Day/);
  assert.match(publicV2, /Official Sources/);
  assert.match(publicV2, /Eligibility Checklist/);
  assert.match(publicV2, /Frequently Asked Questions/);
  assert.match(publicCss, /#examV2DecisionDossier/);
  assert.match(publicCss, /exam-v2-longform-grid/);

  for (const banned of [
    'Information is being verified from the current official source.',
    'Admission pathways are being verified',
    'Related careers are being verified',
    'Related exams are being verified',
    'Exam-specific FAQs are under verification',
    'Current Cycle & Verification Status',
    'Completeness boundary'
  ]) {
    assert.ok(!publicV2.includes(banned), `V2 renderer must not expose: ${banned}`);
    assert.ok(!publicDetails.includes(banned), `base renderer must not expose: ${banned}`);
  }
});

test('Career Library hydration remains fail-closed and supports direct comparison', () => {
  const quality = readText('assets/js/career-library-quality.js');
  const comparison = readText('assets/js/career-comparison.js');
  const html = readText('careers/index.html');

  assert.match(quality, /identity = \{\}, detailCareer = \{\}, detailData = \{\}, domain = \{\}/);
  assert.match(quality, /originalMakeCareerRecord\(identity, detailCareer, detailData, domain\)/);
  assert.match(comparison, /Compare Careers/);
  assert.match(comparison, /profileComplete/);
  assert.match(html, /career-comparison\.css/);
  assert.match(html, /career-comparison\.js/);
});

function normalize(value) { return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import { readCandidateStore } from '../../../scripts/course-candidate-store.mjs';

const auditFile = 'data/bsc-hons-nursing-course-official-source-evidence-pack-1.json';
const candidateFile = 'data/course-candidates.json';
const approvedFile = 'data/courses.json';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

function host(value) {
  return new URL(value).hostname.toLowerCase().replace(/^www\./, '');
}

test('BSc Hons Nursing evidence pack remains partial and non-public', async () => {
  const audit = await readJson(auditFile);

  assert.equal(audit.status, 'official-source-evidence-in-progress');
  assert.equal(audit.courseId, 'bsc-hons-nursing');
  assert.equal(audit.reviewedAt, '2026-07-11');
  assert.equal(audit.nextReviewAt, '2026-08-11');
  assert.equal(audit.publicationEligible, false);
  assert.equal(audit.indexable, false);
  assert.equal(audit.publicationBoundary?.publicCourseRecordCreated, false);
  assert.equal(audit.publicationBoundary?.publicPageCreated, false);
  assert.equal(audit.publicationBoundary?.sitemapEntryCreated, false);
});

test('BSc Hons Nursing evidence pack uses only official sources', async () => {
  const audit = await readJson(auditFile);
  const authorityHosts = new Set([
    'aiimsexams.ac.in',
    'mcc.nic.in',
    'aiims.edu'
  ]);
  const instituteHosts = new Set([
    'aiimsbhopal.edu.in',
    'aiimsguwahati.ac.in',
    'aiimsjodhpur.edu.in',
    'aiims.edu',
    'aiimspatna.edu.in',
    'aiimsraipur.edu.in'
  ]);

  assert.equal(audit.sourceAuthorities.length, 3);
  for (const source of audit.sourceAuthorities) {
    assert.ok(authorityHosts.has(host(source.sourceUrl)), `${source.sourceUrl} is not an approved official authority host`);
    assert.ok(source.verifiedClaim);
    assert.equal(source.recheckBeforePublication, true);
  }

  assert.equal(audit.candidateEvidence?.instituteOwnedSources?.length, 6);
  for (const sourceUrl of audit.candidateEvidence.instituteOwnedSources) {
    assert.ok(instituteHosts.has(host(sourceUrl)), `${sourceUrl} is not an approved institute-owned host`);
  }
});

test('BSc Hons Nursing evidence pack preserves unresolved publication fields', async () => {
  const audit = await readJson(auditFile);
  const unresolved = new Set(audit.unverifiedRequiredFields || []);

  for (const field of [
    'courseOverview',
    'eligibility',
    'duration',
    'curriculumOrSubjects',
    'current entrance examination route and dates',
    'current counselling process and schedule',
    'officialFeeSource',
    'approved intake or seat matrix',
    'final institutionsOffering verification',
    'careerOutcomes',
    'salaryContext',
    'futureScope',
    'faqs',
    'current Indian Nursing Council or applicable regulator source'
  ]) {
    assert.ok(unresolved.has(field), `${field} must remain unresolved`);
  }

  for (const flag of [
    'feesPublished',
    'intakePublished',
    'cutoffsPublished',
    'rankingsPublished',
    'placementsPublished',
    'outcomesPublished',
    'eligibilityPublished',
    'durationPublished',
    'curriculumPublished',
    'examDatesPublished',
    'counsellingSchedulePublished'
  ]) {
    assert.equal(audit.publicationBoundary?.[flag], false, `${flag} must remain false`);
  }
});

test('generated BSc Hons Nursing candidate stays draft and outside the approved catalogue', async () => {
  const candidates = await readCandidateStore(candidateFile);
  const approved = await readJson(approvedFile);
  const course = (candidates.candidates || []).find(candidate => candidate.id === 'bsc-hons-nursing');

  assert.ok(course, 'generated BSc Hons Nursing candidate is missing');
  assert.equal(course.reviewStatus, 'draft');
  assert.equal(course.indexable, false);
  assert.equal(course.eligibleForPublication, false);
  assert.equal(course.institutionCount, 6);
  assert.equal(course.evidenceCount, 6);
  assert.equal((approved.courses || []).some(item => item.id === 'bsc-hons-nursing'), false);
});

test('BSc Hons Nursing evidence pack introduces no aggregator or volatile outcome claims', async () => {
  const text = await fs.readFile(auditFile, 'utf8');
  const forbiddenHosts = [
    'shiksha.com',
    'careers360.com',
    'collegedunia.com',
    'getmyuni.com'
  ];

  for (const forbidden of forbiddenHosts) {
    assert.equal(text.includes(forbidden), false, `${forbidden} must not be used as evidence`);
  }

  for (const key of [
    'annualFee',
    'approvedIntake',
    'seatCount',
    'cutoffValue',
    'closingRank',
    'placementRate',
    'averageSalary',
    'bondAmount',
    'stipendAmount'
  ]) {
    assert.equal(text.includes(`\"${key}\"`), false, `${key} must remain absent`);
  }
});

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import { readCandidateStore } from '../../../scripts/course-candidate-store.mjs';

const auditFile = 'data/mbbs-course-official-source-evidence-pack-1.json';
const candidateFile = 'data/course-candidates.json';
const approvedFile = 'data/courses.json';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

function host(value) {
  return new URL(value).hostname.toLowerCase().replace(/^www\./, '');
}

test('MBBS evidence pack remains partial and non-public', async () => {
  const audit = await readJson(auditFile);

  assert.equal(audit.status, 'official-source-evidence-in-progress');
  assert.equal(audit.courseId, 'mbbs');
  assert.equal(audit.reviewedAt, '2026-07-11');
  assert.equal(audit.nextReviewAt, '2026-08-11');
  assert.equal(audit.publicationEligible, false);
  assert.equal(audit.indexable, false);
  assert.equal(audit.publicationBoundary?.publicCourseRecordCreated, false);
  assert.equal(audit.publicationBoundary?.publicPageCreated, false);
  assert.equal(audit.publicationBoundary?.sitemapEntryCreated, false);
});

test('MBBS evidence pack uses only official authorities', async () => {
  const audit = await readJson(auditFile);
  const allowedHosts = new Set([
    'neet.nta.nic.in',
    'mcc.nic.in',
    'aiimsexams.ac.in'
  ]);

  assert.equal(audit.sourceAuthorities.length, 3);
  for (const source of audit.sourceAuthorities) {
    assert.ok(allowedHosts.has(host(source.sourceUrl)), `${source.sourceUrl} is not an approved official host`);
    assert.ok(source.verifiedClaim);
    assert.equal(source.recheckBeforePublication, true);
  }
});

test('MBBS evidence pack preserves unresolved publication fields', async () => {
  const audit = await readJson(auditFile);
  const unresolved = new Set(audit.unverifiedRequiredFields || []);

  for (const field of [
    'courseOverview',
    'eligibility',
    'duration',
    'curriculumOrSubjects',
    'officialFeeSource',
    'final institutionsOffering verification',
    'careerOutcomes',
    'salaryContext',
    'futureScope',
    'faqs',
    'current NMC curriculum or regulation source'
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
    'curriculumPublished'
  ]) {
    assert.equal(audit.publicationBoundary?.[flag], false, `${flag} must remain false`);
  }
});

test('generated MBBS candidate stays draft and outside the approved catalogue', async () => {
  const candidates = await readCandidateStore(candidateFile);
  const approved = await readJson(approvedFile);
  const mbbs = (candidates.candidates || []).find(course => course.id === 'mbbs');

  assert.ok(mbbs, 'generated MBBS candidate is missing');
  assert.equal(mbbs.reviewStatus, 'draft');
  assert.equal(mbbs.indexable, false);
  assert.equal(mbbs.eligibleForPublication, false);
  assert.ok(mbbs.institutionCount >= 23, `MBBS institution evidence should not regress below the reviewed baseline; received ${mbbs.institutionCount}`);
  assert.ok(mbbs.evidenceCount >= 24, `MBBS evidence should not regress below the reviewed baseline; received ${mbbs.evidenceCount}`);
  assert.equal((approved.courses || []).some(course => course.id === 'mbbs'), false);
});

test('MBBS evidence pack introduces no aggregator or volatile outcome claims', async () => {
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

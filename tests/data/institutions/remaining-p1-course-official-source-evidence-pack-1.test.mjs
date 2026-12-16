import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import { readCandidateStore } from '../../../scripts/course-candidate-store.mjs';

const approvedFile = 'data/courses.json';
const candidateFile = 'data/course-candidates.json';
const packs = [
  {
    id: 'phd-in-design',
    auditFile: 'data/phd-in-design-course-official-source-evidence-pack-1.json',
    institutionCount: 1,
    evidenceCount: 1,
    authorityHosts: new Set([
      'design.iith.ac.in',
      'idc.iitb.ac.in',
      'iitg.ac.in',
      'iiitdmj.ac.in'
    ]),
    unresolved: [
      'cross-institution eligibility',
      'duration',
      'curriculumOrSubjects',
      'entranceExams',
      'officialFeeSource for every institution',
      'careerOutcomes',
      'salaryContext',
      'futureScope',
      'faqs',
      'retrievable current IIT Delhi official source'
    ]
  },
  {
    id: 'mds',
    auditFile: 'data/mds-course-official-source-evidence-pack-1.json',
    institutionCount: 5,
    evidenceCount: 5,
    authorityHosts: new Set([
      'natboard.edu.in',
      'mcc.nic.in',
      'dciindia.gov.in',
      'aiimsexams.ac.in'
    ]),
    unresolved: [
      'courseOverview and speciality structure',
      'eligibility for the applicable admission route',
      'duration',
      'curriculumOrSubjects',
      'current AIIMS-specific admission route',
      'officialFeeSource',
      'approved intake or seat matrix',
      'careerOutcomes',
      'salaryContext',
      'futureScope',
      'faqs',
      'current applicable MDS regulation and recognition source'
    ]
  },
  {
    id: 'msc-nursing',
    auditFile: 'data/msc-nursing-course-official-source-evidence-pack-1.json',
    institutionCount: 6,
    evidenceCount: 6,
    authorityHosts: new Set([
      'aiimsexams.ac.in',
      'aiims.edu'
    ]),
    unresolved: [
      'courseOverview and speciality structure',
      'eligibility',
      'duration',
      'curriculumOrSubjects',
      'current entrance examination route and dates',
      'officialFeeSource',
      'approved intake or seat matrix',
      'careerOutcomes',
      'salaryContext',
      'futureScope',
      'faqs',
      'current Indian Nursing Council or applicable regulator source'
    ]
  }
];

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

function host(value) {
  return new URL(value).hostname.toLowerCase().replace(/^www\./, '');
}

for (const pack of packs) {
  test(`${pack.id} evidence pack remains partial and non-public`, async () => {
    const audit = await readJson(pack.auditFile);

    assert.equal(audit.status, 'official-source-evidence-in-progress');
    assert.equal(audit.courseId, pack.id);
    assert.equal(audit.reviewedAt, '2026-07-11');
    assert.equal(audit.nextReviewAt, '2026-08-11');
    assert.equal(audit.publicationEligible, false);
    assert.equal(audit.indexable, false);
    assert.equal(audit.publicationBoundary?.publicCourseRecordCreated, false);
    assert.equal(audit.publicationBoundary?.publicPageCreated, false);
    assert.equal(audit.publicationBoundary?.sitemapEntryCreated, false);
  });

  test(`${pack.id} evidence pack uses only approved official authority hosts`, async () => {
    const audit = await readJson(pack.auditFile);

    assert.ok(Array.isArray(audit.sourceAuthorities) && audit.sourceAuthorities.length > 0);
    for (const source of audit.sourceAuthorities) {
      assert.ok(pack.authorityHosts.has(host(source.sourceUrl)), `${source.sourceUrl} is not an approved official authority host`);
      assert.ok(source.verifiedClaim);
      assert.equal(source.recheckBeforePublication, true);
      assert.ok(source.boundary);
    }
  });

  test(`${pack.id} evidence pack preserves unresolved publication fields`, async () => {
    const audit = await readJson(pack.auditFile);
    const unresolved = new Set(audit.unverifiedRequiredFields || []);

    for (const field of pack.unresolved) {
      assert.ok(unresolved.has(field), `${field} must remain unresolved for ${pack.id}`);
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
      assert.equal(audit.publicationBoundary?.[flag], false, `${flag} must remain false for ${pack.id}`);
    }
  });

  test(`${pack.id} generated candidate stays draft and outside the approved catalogue`, async () => {
    const candidates = await readCandidateStore(candidateFile);
    const approved = await readJson(approvedFile);
    const candidate = (candidates.candidates || []).find(item => item.id === pack.id);

    assert.ok(candidate, `generated ${pack.id} candidate is missing`);
    assert.equal(candidate.reviewStatus, 'draft');
    assert.equal(candidate.indexable, false);
    assert.equal(candidate.eligibleForPublication, false);
    assert.ok(candidate.institutionCount >= pack.institutionCount, `${pack.id} institution evidence should not regress below the reviewed baseline; received ${candidate.institutionCount}`);
    assert.ok(candidate.evidenceCount >= pack.evidenceCount, `${pack.id} evidence should not regress below the reviewed baseline; received ${candidate.evidenceCount}`);
    assert.equal((approved.courses || []).some(item => item.id === pack.id), false);
  });

  test(`${pack.id} evidence pack introduces no aggregator or volatile outcome claims`, async () => {
    const text = await fs.readFile(pack.auditFile, 'utf8');

    for (const forbidden of [
      'shiksha.com',
      'careers360.com',
      'collegedunia.com',
      'getmyuni.com'
    ]) {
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
      assert.equal(text.includes(`\"${key}\"`), false, `${key} must remain absent from ${pack.id}`);
    }
  });
}

test('PhD in Design pack records the inaccessible IIT Delhi source without substituting an aggregator', async () => {
  const audit = await readJson('data/phd-in-design-course-official-source-evidence-pack-1.json');
  const exception = audit.sourceAccessExceptions?.find(item => item.sourceUrl === 'https://design.iitd.ac.in/');

  assert.ok(exception, 'IIT Delhi source-access exception is missing');
  assert.equal(exception.status, 'official-source-temporarily-unretrievable-during-review');
  assert.ok(exception.publicationEffect.includes('remain unresolved'));
});

test('MDS pack prevents national-route generalisation to AIIMS candidates', async () => {
  const audit = await readJson('data/mds-course-official-source-evidence-pack-1.json');
  const nbems = audit.sourceAuthorities.find(source => host(source.sourceUrl) === 'natboard.edu.in');

  assert.ok(nbems);
  assert.ok(nbems.boundary.includes('AIIMS New Delhi'));
  assert.ok(audit.qualityChecks.some(rule => rule.includes('not generalised')));
  assert.ok(audit.unverifiedRequiredFields.includes('current AIIMS-specific admission route'));
});

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

const sourceFile = 'data/archive/institution-batches/institution-overrides-institutes-batch-45.json';
const expectedId = 'iihmr-university';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

function host(value) {
  return new URL(value).hostname.toLowerCase().replace(/^www\./, '');
}

function isInstitutionHost(value) {
  const valueHost = host(value);
  return valueHost === 'iihmr.edu.in' || valueHost.endsWith('.iihmr.edu.in');
}

test('pack 24 enriches the existing IIHMR University identity with dated controls', async () => {
  const pack = await readJson(sourceFile);
  const records = pack.universities || [];
  assert.equal(pack.meta?.recordCount, 1);
  assert.equal(records.length, 1);
  assert.equal(records[0]?.id, expectedId);
  assert.equal(records[0]?.aisheCode, 'U-0851');
  assert.equal(records[0]?.indexable, true);
  assert.equal(records[0]?.reviewStatus, 'official-source-enriched');
  assert.equal(records[0]?.lastVerifiedAt, '2026-07-13');
  assert.equal(records[0]?.nextReviewAt, '2027-01-13');
});

test('pack 24 verifies institution ownership through IIHMR University pages', async () => {
  const record = (await readJson(sourceFile)).universities[0];
  assert.equal(record.officialWebsiteVerificationStatus, 'verified');
  assert.ok(isInstitutionHost(record.officialWebsite));
  assert.ok(isInstitutionHost(record.sourceUrl));
  assert.ok(isInstitutionHost(record.admissionsWebsite));
  assert.ok(isInstitutionHost(record.feeSource));
  assert.ok(isInstitutionHost(record.contact?.sourceUrl));
  assert.ok(record.programs.length >= 10);
  assert.ok(record.admissionProcess);
  assert.ok(record.scholarships.length > 0);
  assert.ok(record.accreditation.length > 0);
  assert.ok(record.facilities.length > 0);
  assert.ok(record.officialLinks.length >= 7);
  for (const link of record.officialLinks) {
    assert.ok(isInstitutionHost(link.url), `${link.url} must remain on an institution-owned host`);
  }
});

test('pack 24 includes admissions, fee, scholarship, statutory, facility and contact routes', async () => {
  const record = (await readJson(sourceFile)).universities[0];
  const urls = new Set(record.officialLinks.map(link => link.url));
  assert.ok(urls.has('https://iihmr.edu.in/'));
  assert.ok(urls.has('https://iihmr.edu.in/admission/about-admission'));
  assert.ok(urls.has('https://iihmr.edu.in/program/mba-hospital-and-health-management'));
  assert.ok(urls.has('https://iihmr.edu.in/admission/scholarships'));
  assert.ok(urls.has('https://iihmr.edu.in/uploads/iihmr-university-act.pdf'));
  assert.ok(urls.has('https://iihmr.edu.in/campus-life/life'));
  assert.ok(urls.has('https://iihmr.edu.in/contact'));
});

test('pack 24 records scholarship and accreditation limits without inferring entitlement', async () => {
  const record = (await readJson(sourceFile)).universities[0];
  assert.ok(record.scholarships.some(item => /no universal entitlement|cycle-specific/i.test(item)));
  assert.ok(record.accreditation.some(item => /rechecked|ranking claims are excluded/i.test(item)));
  assert.ok(record.admissionProcess.includes('latest'));
});

test('pack 24 excludes aggregators and unsupported volatile claims', async () => {
  const text = await fs.readFile(sourceFile, 'utf8');
  for (const blockedHost of ['shiksha.com', 'collegedunia.com', 'careers360.com', 'wikipedia.org']) {
    assert.equal(text.includes(blockedHost), false, `${blockedHost} must remain absent`);
  }
  for (const key of [
    'annualFee', 'feeAmount', 'approvedIntake', 'seatCount', 'seatMatrix',
    'cutoff', 'cutOff', 'ranking', 'placementRate', 'averageSalary',
    'medianSalary', 'highestSalary', 'bondAmount', 'stipend', 'outcomes'
  ]) {
    assert.equal(text.includes(`\"${key}\"`), false, `${key} must remain absent`);
  }
});

test("runtime institution loading uses canonical domain joins", async () => {
  const [loader, fallback] = await Promise.all([
    fs.readFile("assets/js/institution-data-loader.js", "utf8"),
    fs.readFile("assets/js/university-detail-fallback.js", "utf8")
  ]);
  assert.match(loader, /institutionId/);
  assert.match(loader, /institutions\.json/);
  assert.match(fallback, /ScholynInstitutionData/);
  assert.doesNotMatch(fallback, /institution-overrides/);
});

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

const sourceFile = 'data/archive/institution-batches/institution-overrides-institutes-batch-42.json';
const expectedId = 'iim-bangalore';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

function host(value) {
  return new URL(value).hostname.toLowerCase().replace(/^www\./, '');
}

function isInstitutionHost(value) {
  const valueHost = host(value);
  return valueHost === 'iimb.ac.in' || valueHost.endsWith('.iimb.ac.in');
}

test('pack 21 enriches the existing IIM Bangalore identity with dated controls', async () => {
  const pack = await readJson(sourceFile);
  const records = pack.universities || [];
  assert.equal(pack.meta?.recordCount, 1);
  assert.equal(records.length, 1);
  assert.equal(records[0]?.id, expectedId);
  assert.equal(records[0]?.indexable, true);
  assert.equal(records[0]?.reviewStatus, 'official-source-enriched');
  assert.equal(records[0]?.lastVerifiedAt, '2026-07-12');
  assert.equal(records[0]?.nextReviewAt, '2027-01-12');
});

test('pack 21 verifies institution ownership through IIM Bangalore pages', async () => {
  const record = (await readJson(sourceFile)).universities[0];
  assert.equal(record.officialWebsiteVerificationStatus, 'verified');
  assert.ok(isInstitutionHost(record.officialWebsite));
  assert.ok(isInstitutionHost(record.sourceUrl));
  assert.ok(isInstitutionHost(record.admissionsWebsite));
  assert.ok(isInstitutionHost(record.feeSource));
  assert.ok(isInstitutionHost(record.contact?.sourceUrl));
  assert.ok(record.programs.length >= 8);
  assert.ok(record.admissionProcess);
  assert.ok(record.scholarships.length > 0);
  assert.ok(record.accreditation.length > 0);
  assert.ok(record.facilities.length > 0);
  assert.ok(record.officialLinks.length >= 7);
  for (const link of record.officialLinks) {
    assert.ok(isInstitutionHost(link.url), `${link.url} must remain on an institution-owned host`);
  }
});

test('pack 21 includes programme, admissions, statutory, welfare, campus and library routes', async () => {
  const record = (await readJson(sourceFile)).universities[0];
  const urls = new Set(record.officialLinks.map(link => link.url));
  assert.ok(urls.has('https://www.iimb.ac.in/'));
  assert.ok(urls.has('https://www.iimb.ac.in/programmes'));
  assert.ok(urls.has('https://www.iimb.ac.in/admissions'));
  assert.ok(urls.has('https://www.iimb.ac.in/iim-act-and-rules'));
  assert.ok(urls.has('https://www.iimb.ac.in/student-welfare-office'));
  assert.ok(urls.has('https://www.iimb.ac.in/life-at-iimb'));
  assert.ok(urls.has('https://library.iimb.ac.in/'));
});

test('pack 21 records financial-aid and accreditation limits without inferring entitlement', async () => {
  const record = (await readJson(sourceFile)).universities[0];
  assert.ok(record.scholarships.some(item => /programme|universal|entitlement/i.test(item)));
  assert.ok(record.accreditation.some(item => /programme-specific|current|verify/i.test(item)));
  assert.ok(record.admissionProcess.includes('latest'));
});

test('pack 21 excludes aggregators and unsupported volatile claims', async () => {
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

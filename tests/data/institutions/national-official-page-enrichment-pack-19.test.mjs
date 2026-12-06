import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

const sourceFile = 'data/archive/institution-batches/institution-overrides-institutes-batch-40.json';
const expectedId = 'iim-ahmedabad';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

function host(value) {
  return new URL(value).hostname.toLowerCase().replace(/^www\./, '');
}

function isOfficialHost(value) {
  const valueHost = host(value);
  return valueHost === 'iima.ac.in' || valueHost.endsWith('.iima.ac.in');
}

test('pack 19 enriches the existing IIM Ahmedabad identity with dated controls', async () => {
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

test('pack 19 uses institution-owned IIMA evidence only', async () => {
  const record = (await readJson(sourceFile)).universities[0];
  assert.equal(record.officialWebsiteVerificationStatus, 'verified');
  assert.ok(isOfficialHost(record.officialWebsite));
  assert.ok(isOfficialHost(record.sourceUrl));
  assert.ok(isOfficialHost(record.admissionsWebsite));
  assert.ok(isOfficialHost(record.feeSource));
  assert.ok(isOfficialHost(record.contact?.sourceUrl));
  assert.ok(record.programs.length >= 8);
  assert.ok(record.admissionProcess);
  assert.ok(record.scholarships.length > 0);
  assert.ok(record.accreditation.length > 0);
  assert.ok(record.facilities.length > 0);
  assert.ok(record.officialLinks.length >= 8);
  for (const link of record.officialLinks) {
    assert.ok(isOfficialHost(link.url), `${link.url} must remain on an institution-owned host`);
  }
});

test('pack 19 includes programme, admission, fee, aid, accreditation, facility and contact routes', async () => {
  const record = (await readJson(sourceFile)).universities[0];
  const urls = new Set(record.officialLinks.map(link => link.url));
  assert.equal(record.admissionsWebsite, 'https://www.iima.ac.in/academics/mba/admissions');
  assert.equal(record.feeSource, 'https://www.iima.ac.in/academics/mba-pgpx/admissions/mba-pgpx-fee-structure');
  assert.ok(urls.has('https://www.iima.ac.in/'));
  assert.ok(urls.has('https://www.iima.ac.in/academics'));
  assert.ok(urls.has('https://www.iima.ac.in/the-institute/administration/accreditation-and-ranking'));
  assert.ok(urls.has('https://www.iima.ac.in/the-institute/campus'));
  assert.ok(urls.has('https://www.iima.ac.in/faculty-research/vikram-sarabhai-library'));
  assert.ok(urls.has('https://www.iima.ac.in/connect-with-us-IIMA'));
});

test('pack 19 records financial-aid limits without asserting universal entitlement', async () => {
  const record = (await readJson(sourceFile)).universities[0];
  assert.ok(record.scholarships.some(item => item.includes('No universal entitlement is inferred')));
});

test('pack 19 excludes aggregators and unsupported volatile claims', async () => {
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

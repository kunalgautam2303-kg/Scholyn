import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

const sourceFile = 'data/archive/institution-batches/institution-overrides-institutes-batch-41.json';
const expectedId = 'mahatma-gandhi-university-nalgonda';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

function host(value) {
  return new URL(value).hostname.toLowerCase().replace(/^www\./, '');
}

function isInstitutionHost(value) {
  const valueHost = host(value);
  return valueHost === 'mguniversity.ac.in' || valueHost.endsWith('.mguniversity.ac.in');
}

function isAllowedOfficialHost(value) {
  return isInstitutionHost(value) || host(value) === 'telanganaepass.cgg.gov.in';
}

test('pack 20 enriches the existing MGU Nalgonda identity with dated controls', async () => {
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

test('pack 20 verifies institution ownership through MGU Nalgonda pages', async () => {
  const record = (await readJson(sourceFile)).universities[0];
  assert.equal(record.officialWebsiteVerificationStatus, 'verified');
  assert.ok(isInstitutionHost(record.officialWebsite));
  assert.ok(isInstitutionHost(record.sourceUrl));
  assert.ok(isInstitutionHost(record.admissionsWebsite));
  assert.ok(isInstitutionHost(record.feeSource));
  assert.ok(isInstitutionHost(record.contact?.sourceUrl));
  assert.ok(record.programs.length >= 20);
  assert.ok(record.admissionProcess);
  assert.ok(record.scholarships.length > 0);
  assert.ok(record.accreditation.length > 0);
  assert.ok(record.facilities.length > 0);
  assert.ok(record.officialLinks.length >= 8);
  for (const link of record.officialLinks) {
    assert.ok(isAllowedOfficialHost(link.url), `${link.url} must remain on an institution-owned or official government host`);
  }
});

test('pack 20 includes programme, admissions, fee, scholarship, accreditation, facility and contact routes', async () => {
  const record = (await readJson(sourceFile)).universities[0];
  const urls = new Set(record.officialLinks.map(link => link.url));
  assert.equal(record.admissionsWebsite, 'https://mguniversity.ac.in/directorateOfadmissions');
  assert.equal(record.feeSource, 'https://mguniversity.ac.in/directorateOfadmissions');
  assert.ok(urls.has('https://mguniversity.ac.in/'));
  assert.ok(urls.has('https://mguniversity.ac.in/Programmes'));
  assert.ok(urls.has('https://mguniversity.ac.in/iqacpage'));
  assert.ok(urls.has('https://mguniversity.ac.in/library'));
  assert.ok(urls.has('https://mguniversity.ac.in/hostels'));
  assert.ok(urls.has('https://mguniversity.ac.in/contact'));
  assert.ok(urls.has('https://telanganaepass.cgg.gov.in/'));
});

test('pack 20 records scholarship and regulatory limits without inferring entitlement or approval', async () => {
  const record = (await readJson(sourceFile)).universities[0];
  assert.ok(record.scholarships.some(item => item.includes('No universal entitlement is inferred')));
  assert.ok(record.accreditation.some(item => item.includes('Programme-specific approval must be checked')));
  assert.ok(record.admissionProcess.includes('verify the current programme'));
});

test('pack 20 excludes aggregators and unsupported volatile claims', async () => {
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

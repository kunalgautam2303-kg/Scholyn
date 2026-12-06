import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

const sourceFile = 'data/archive/institution-batches/institution-overrides-institutes-batch-43.json';
const expectedId = 'iim-amritsar';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

function host(value) {
  return new URL(value).hostname.toLowerCase().replace(/^www\./, '');
}

function isInstitutionHost(value) {
  const valueHost = host(value);
  return valueHost === 'iimamritsar.ac.in' || valueHost.endsWith('.iimamritsar.ac.in');
}

test('pack 22 enriches the existing IIM Amritsar identity with dated controls', async () => {
  const pack = await readJson(sourceFile);
  const records = pack.universities || [];
  assert.equal(pack.meta?.recordCount, 1);
  assert.equal(records.length, 1);
  assert.equal(records[0]?.id, expectedId);
  assert.equal(records[0]?.aisheCode, 'U-1001');
  assert.equal(records[0]?.indexable, true);
  assert.equal(records[0]?.reviewStatus, 'official-source-enriched');
  assert.equal(records[0]?.lastVerifiedAt, '2026-07-13');
  assert.equal(records[0]?.nextReviewAt, '2027-01-13');
});

test('pack 22 verifies institution ownership through IIM Amritsar pages', async () => {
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
  assert.ok(record.officialLinks.length >= 8);
  for (const link of record.officialLinks) {
    assert.ok(isInstitutionHost(link.url), `${link.url} must remain on an institution-owned host`);
  }
});

test('pack 22 includes programme, admissions, fee, statutory, facility and contact routes', async () => {
  const record = (await readJson(sourceFile)).universities[0];
  const urls = new Set(record.officialLinks.map(link => link.url));
  assert.ok(urls.has('https://www.iimamritsar.ac.in/'));
  assert.ok(urls.has('https://www.iimamritsar.ac.in/academics/mba/admission'));
  assert.ok(urls.has('https://www.iimamritsar.ac.in/academics/mba/fees-financial-aids'));
  assert.ok(urls.has('https://www.iimamritsar.ac.in/academics/phd/about-phd'));
  assert.ok(urls.has('https://www.iimamritsar.ac.in/academics/ipm/about-program'));
  assert.ok(urls.has('https://www.iimamritsar.ac.in/the-institute/library'));
  assert.ok(urls.has('https://iimamritsar.ac.in/storage/files/iim-act.pdf'));
  assert.ok(urls.has('https://www.iimamritsar.ac.in/contact-us'));
});

test('pack 22 records scholarship and accreditation limits without inferring entitlement', async () => {
  const record = (await readJson(sourceFile)).universities[0];
  assert.ok(record.scholarships.some(item => /cycle-specific|universal entitlement/i.test(item)));
  assert.ok(record.accreditation.some(item => /current institution-owned source|ranking claims are excluded/i.test(item)));
  assert.ok(record.admissionProcess.includes('latest'));
});

test('pack 22 excludes aggregators and unsupported volatile claims', async () => {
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

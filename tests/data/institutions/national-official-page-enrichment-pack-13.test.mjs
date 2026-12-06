import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

const sourceFile = 'data/archive/institution-batches/institution-overrides-institutes-batch-34.json';
const expectedId = 'lnct-university';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

function host(value) {
  return new URL(value).hostname.toLowerCase().replace(/^www\./, '');
}

function isOfficialHost(value) {
  const valueHost = host(value);
  return valueHost === 'lnctu.ac.in' || valueHost.endsWith('.lnctu.ac.in');
}

test('pack 13 enriches the existing LNCT University identity with dated controls', async () => {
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

test('pack 13 uses institution-owned LNCT University evidence only', async () => {
  const record = (await readJson(sourceFile)).universities[0];
  assert.equal(record.officialWebsiteVerificationStatus, 'verified');
  assert.ok(isOfficialHost(record.officialWebsite));
  assert.ok(isOfficialHost(record.sourceUrl));
  assert.ok(isOfficialHost(record.admissionsWebsite));
  assert.ok(isOfficialHost(record.feeSource));
  assert.ok(isOfficialHost(record.contact?.sourceUrl));
  assert.ok(record.programs.length >= 4);
  assert.ok(record.admissionProcess);
  assert.ok(record.scholarships.length > 0);
  assert.ok(record.accreditation.length > 0);
  assert.ok(record.facilities.length > 0);
  assert.ok(record.officialLinks.length >= 8);
  for (const link of record.officialLinks) {
    assert.ok(isOfficialHost(link.url), `${link.url} must remain on an institution-owned host`);
  }
});

test('pack 13 includes programme, admission, fee, scholarship, statutory, facility and contact routes', async () => {
  const record = (await readJson(sourceFile)).universities[0];
  const urls = new Set(record.officialLinks.map(link => link.url));
  assert.equal(record.admissionsWebsite, 'https://admissions.lnctu.ac.in/');
  assert.equal(record.feeSource, 'https://lnctu.ac.in/application-procedure/');
  assert.ok(urls.has('https://lnctu.ac.in/courses-offered/'));
  assert.ok(urls.has('https://admissions.lnctu.ac.in/'));
  assert.ok(urls.has('https://lnctu.ac.in/application-procedure/'));
  assert.ok(urls.has('https://lnctu.ac.in/scholarship/'));
  assert.ok(urls.has('https://lnctu.ac.in/university-ordinance/'));
  assert.ok(urls.has('https://lnctu.ac.in/ugc-mandatory-disclosures/'));
  assert.ok(urls.has('https://lnctu.ac.in/library/'));
  assert.ok(urls.has('https://lnctu.ac.in/contact/'));
});

test('pack 13 excludes aggregators and unsupported volatile claims', async () => {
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

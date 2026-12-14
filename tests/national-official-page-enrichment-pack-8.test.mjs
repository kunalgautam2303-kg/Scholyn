import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const sourceFile = 'data/archive/institution-batches/institution-overrides-institutes-batch-29.json';
const auditFile = 'data/national-official-page-enrichment-pack-8-audit.json';
const expectedIds = [
  'dharmashastra-national-law-university',
  'dr-br-ambedkar-national-law-university'
];

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

function host(value) {
  return new URL(value).hostname.toLowerCase().replace(/^www\./, '');
}

function isInstitutionHost(value, expectedRoot) {
  const valueHost = host(value);
  return valueHost === expectedRoot || valueHost.endsWith(`.${expectedRoot}`);
}

test('pack 8 enriches two existing canonical records with dated controls', async () => {
  const pack = await readJson(sourceFile);
  const records = pack.universities || [];
  assert.equal(pack.meta?.recordCount, 2);
  assert.deepEqual(records.map(record => record.id), expectedIds);
  for (const record of records) {
    assert.equal(record.indexable, true);
    assert.equal(record.reviewStatus, 'official-source-enriched');
    assert.equal(record.lastVerifiedAt, '2026-07-11');
    assert.equal(record.nextReviewAt, '2027-01-11');
  }
});

test('pack 8 identity and evidence routes stay on verified institution hosts', async () => {
  const records = (await readJson(sourceFile)).universities;
  const expectedRoots = new Map([
    ['dharmashastra-national-law-university', 'mpdnlu.ac.in'],
    ['dr-br-ambedkar-national-law-university', 'dbranlu.ac.in']
  ]);

  for (const record of records) {
    const expectedRoot = expectedRoots.get(record.id);
    assert.ok(expectedRoot);
    assert.equal(record.officialWebsiteVerificationStatus, 'verified');
    assert.ok(isInstitutionHost(record.officialWebsite, expectedRoot));
    assert.ok(isInstitutionHost(record.sourceUrl, expectedRoot));
    assert.ok(isInstitutionHost(record.admissionsWebsite, expectedRoot));
    assert.ok(isInstitutionHost(record.feeSource, expectedRoot));
    assert.ok(record.programs.length > 0);
    assert.ok(record.admissionProcess);
    assert.ok(record.scholarships.length > 0);
    assert.ok(record.accreditation.length > 0);
    assert.ok(record.facilities.length > 0);
    assert.ok(isInstitutionHost(record.contact?.sourceUrl, expectedRoot));
    assert.ok(record.officialLinks.length >= 8);
    for (const link of record.officialLinks) {
      assert.ok(isInstitutionHost(link.url, expectedRoot), `${link.url} must remain on ${expectedRoot}`);
    }
  }
});

test('pack 8 records the exact DBRANLU 2026-27 fee notice route', async () => {
  const records = (await readJson(sourceFile)).universities;
  const dbranlu = records.find(record => record.id === 'dr-br-ambedkar-national-law-university');
  const expectedFeeSource = 'https://www.dbranlu.ac.in/pdf/Fee%20Notice%20New%20Admission%20%28PG%20%26%20UG%29%202026-27%20%28CLAT-26%29%20190626.pdf';
  assert.equal(dbranlu?.feeSource, expectedFeeSource);
  assert.ok(dbranlu?.officialLinks.some(link => link.url === expectedFeeSource && link.sourceType === 'official-fee-page'));
});

test('pack 8 excludes aggregators and volatile numeric claims', async () => {
  const text = await fs.readFile(sourceFile, 'utf8');
  for (const blockedHost of ['shiksha.com', 'collegedunia.com', 'careers360.com', 'wikipedia.org']) {
    assert.equal(text.includes(blockedHost), false, `${blockedHost} must remain absent`);
  }
  for (const key of [
    'annualFee',
    'feeAmount',
    'approvedIntake',
    'seatCount',
    'seatMatrix',
    'cutoff',
    'cutOff',
    'ranking',
    'placementRate',
    'averageSalary',
    'medianSalary',
    'highestSalary',
    'bondAmount',
    'stipend',
    'outcomes'
  ]) {
    assert.equal(text.includes(`\"${key}\"`), false, `${key} must remain absent`);
  }
});

test('pack 8 audit preserves identity, validation and publication boundaries', { skip: __skipIfMissing('data/national-official-page-enrichment-pack-8-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.status, 'protected-validation-passed');
  assert.equal(audit.scope?.records, 2);
  assert.equal(audit.scope?.existingCanonicalIdentitiesOnly, true);
  assert.equal(audit.scope?.aisheRegistryIdentityCount, 71841);
  assert.equal(audit.scope?.aisheOnlyPublicPages, 0);
  assert.equal(audit.scope?.aisheOnlySitemapEntries, 0);
  assert.deepEqual(audit.institutions.map(record => record.id), expectedIds);
  assert.equal(audit.publicationControls?.institutionOwnedSourcesOnly, true);
  assert.equal(audit.publicationControls?.aggregatorsExcluded, true);
  assert.equal(audit.publicationControls?.unsupportedNumericClaimsExcluded, true);
  assert.equal(audit.protectedValidation?.siteQuality, 'success');
  assert.equal(audit.protectedValidation?.seoBuild, 'success');
  assert.equal(audit.protectedValidation?.generatedOutputSynchronization, 'success');
  assert.ok(audit.activeSourceExceptions.some(item => item.institution.includes('Rajkot')));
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

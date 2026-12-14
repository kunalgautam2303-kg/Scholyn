import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const sourceFile = 'data/archive/institution-batches/institution-overrides-institutes-batch-23.json';
const auditFile = 'data/national-official-page-enrichment-pack-2-audit.json';
const expectedIds = [
  'adichunchanagiri-university',
  'aiims-madurai',
  'asbm-university',
  'atal-medical-and-research-university'
];
const expectedHosts = new Map([
  ['adichunchanagiri-university', 'acu.edu.in'],
  ['aiims-madurai', 'aiimsmadurai.edu.in'],
  ['asbm-university', 'asbm.ac.in'],
  ['atal-medical-and-research-university', 'amruhp.ac.in']
]);

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('national official-page enrichment pack 2 updates four canonical records', async () => {
  const pack = await readJson(sourceFile);
  const records = pack.universities || [];

  assert.equal(pack.meta?.recordCount, 4);
  assert.deepEqual(records.map(record => record.id), expectedIds);
  assert.equal(new Set(records.map(record => record.id)).size, 4);
  assert.ok(records.every(record => record.indexable === true));
  assert.ok(records.every(record => ['official-source-enriched', 'source-limited'].includes(record.reviewStatus)));
  assert.ok(records.every(record => record.lastVerifiedAt === '2026-07-11'));
  assert.ok(records.every(record => record.nextReviewAt === '2027-01-11'));
});

test('each pack 2 record uses institution-owned sources', async () => {
  const records = (await readJson(sourceFile)).universities || [];

  for (const record of records) {
    const expectedHost = expectedHosts.get(record.id);
    assert.equal(host(record.officialWebsite), expectedHost);
    assert.equal(record.officialWebsiteVerificationStatus, 'verified');
    assert.equal(host(record.sourceUrl), expectedHost);
    assert.ok(Array.isArray(record.programs) && record.programs.length > 0);
    assert.ok(record.admissionProcess);
    assert.ok(record.admissionsWebsite);
    assert.equal(host(record.admissionsWebsite), expectedHost);
    assert.ok(Array.isArray(record.facilities) && record.facilities.length > 0);
    assert.ok(Array.isArray(record.officialLinks) && record.officialLinks.length >= 4);

    for (const link of record.officialLinks) {
      const linkHost = host(link.url);
      assert.ok(
        linkHost === expectedHost || linkHost.endsWith(`.${expectedHost}`),
        `${record.id} uses non-institution host ${linkHost}`
      );
    }
  }
});

test('pack 2 adds fee and scholarship source links only where officially available', async () => {
  const records = new Map(((await readJson(sourceFile)).universities || []).map(record => [record.id, record]));

  const acu = records.get('adichunchanagiri-university');
  const asbm = records.get('asbm-university');
  assert.equal(host(acu.feeSource), 'acu.edu.in');
  assert.equal(host(asbm.feeSource), 'asbm.ac.in');
  assert.ok(acu.officialLinks.some(link => link.sourceType === 'official-fee-page'));
  assert.ok(asbm.officialLinks.some(link => link.sourceType === 'official-fee-page'));
  assert.ok(Array.isArray(acu.scholarships) && acu.scholarships.length > 0);
  assert.ok(Array.isArray(asbm.scholarships) && asbm.scholarships.length > 0);

  assert.equal(records.get('aiims-madurai').feeSource, undefined);
  assert.equal(records.get('atal-medical-and-research-university').feeSource, undefined);
});

test('pack 2 omits volatile institution claims and numeric fee values', async () => {
  const text = await fs.readFile(sourceFile, 'utf8');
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
    assert.equal(text.includes(`\"${key}\"`), false, `${key} must remain absent until a current primary source is separately reviewed`);
  }
});

test('pack 2 audit preserves source and publication boundaries', { skip: __skipIfMissing('data/national-official-page-enrichment-pack-2-audit.json') }, async () => {
  const audit = await readJson(auditFile);

  assert.equal(audit.status, 'official-source-enriched-source-limited');
  assert.equal(audit.recordCount, 4);
  assert.deepEqual(audit.institutions, expectedIds);
  assert.equal(audit.reviewedAt, '2026-07-11');
  assert.equal(audit.nextReviewAt, '2027-01-11');
  assert.equal(audit.publicationBoundary?.feesPublished, false);
  assert.equal(audit.publicationBoundary?.approvedIntakePublished, false);
  assert.equal(audit.publicationBoundary?.seatMatrixPublished, false);
  assert.equal(audit.publicationBoundary?.cutoffsPublished, false);
  assert.equal(audit.publicationBoundary?.rankingsPublished, false);
  assert.equal(audit.publicationBoundary?.placementRatesPublished, false);
  assert.equal(audit.publicationBoundary?.salaryClaimsPublished, false);
  assert.equal(audit.publicationBoundary?.outcomesPublished, false);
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

function host(value) {
  return new URL(value).hostname.toLowerCase().replace(/^www\./, '');
}

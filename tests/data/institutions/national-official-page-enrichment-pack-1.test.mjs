import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const sourceFile = 'data/archive/institution-batches/institution-overrides-institutes-batch-22.json';
const auditFile = 'data/national-official-page-enrichment-pack-1-audit.json';
const expectedIds = [
  'school-of-planning-and-architecture-bhopal',
  'ahmedabad-university',
  'ashoka-university',
  'aiims-mangalagiri'
];
const expectedHosts = new Map([
  ['school-of-planning-and-architecture-bhopal', 'spabhopal.ac.in'],
  ['ahmedabad-university', 'ahduni.edu.in'],
  ['ashoka-university', 'ashoka.edu.in'],
  ['aiims-mangalagiri', 'aiimsmangalagiri.edu.in']
]);

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('national official-page enrichment pack 1 updates four canonical records', async () => {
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

test('each pack 1 record uses institution-owned sources', async () => {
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

test('pack 1 omits volatile institution claims', async () => {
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
    assert.equal(text.includes(`\"${key}\"`), false, `${key} must remain absent until a current primary source is verified`);
  }
});

test('pack 1 audit preserves source and publication boundaries', { skip: __skipIfMissing('data/national-official-page-enrichment-pack-1-audit.json') }, async () => {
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

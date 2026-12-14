import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const sourceFile = 'data/archive/institution-batches/institution-overrides-institutes-batch-24.json';
const auditFile = 'data/national-official-page-enrichment-pack-3-audit.json';
const expectedIds = [
  'assam-science-and-technology-university',
  'atlas-skilltech-university',
  'bikash-bharati-law-college'
];
const expectedHosts = new Map([
  ['assam-science-and-technology-university', 'astu.ac.in'],
  ['atlas-skilltech-university', 'atlasuniversity.edu.in'],
  ['bikash-bharati-law-college', 'bblc.co.in']
]);

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

function host(value) {
  return new URL(value).hostname.toLowerCase().replace(/^www\./, '');
}

test('pack 3 updates three canonical records from institution-owned sources', async () => {
  const pack = await readJson(sourceFile);
  const records = pack.universities || [];
  assert.equal(pack.meta?.recordCount, 3);
  assert.deepEqual(records.map(record => record.id), expectedIds);
  assert.equal(new Set(records.map(record => record.id)).size, 3);
  assert.ok(records.every(record => record.indexable === true));
  assert.ok(records.every(record => record.reviewStatus === 'official-source-enriched'));
  assert.ok(records.every(record => record.lastVerifiedAt === '2026-07-11'));
  assert.ok(records.every(record => record.nextReviewAt === '2027-01-11'));
});

test('pack 3 source links stay on each verified institution host', async () => {
  const records = (await readJson(sourceFile)).universities || [];
  for (const record of records) {
    const expectedHost = expectedHosts.get(record.id);
    assert.equal(host(record.officialWebsite), expectedHost);
    assert.equal(record.officialWebsiteVerificationStatus, 'verified');
    assert.equal(host(record.sourceUrl), expectedHost);
    assert.equal(host(record.admissionsWebsite), expectedHost);
    assert.ok(record.programs.length > 0);
    assert.ok(record.admissionProcess);
    assert.ok(record.facilities.length > 0);
    assert.ok(record.officialLinks.length >= 4);
    for (const link of record.officialLinks) {
      const linkHost = host(link.url);
      assert.ok(linkHost === expectedHost || linkHost.endsWith(`.${expectedHost}`));
    }
  }
});

test('pack 3 omits volatile claims and numeric fee values', async () => {
  const text = await fs.readFile(sourceFile, 'utf8');
  for (const key of ['annualFee','feeAmount','approvedIntake','seatCount','seatMatrix','cutoff','cutOff','ranking','placementRate','averageSalary','medianSalary','highestSalary','bondAmount','stipend','outcomes']) {
    assert.equal(text.includes(`\"${key}\"`), false, `${key} must remain absent`);
  }
});

test('pack 3 audit preserves publication boundaries and source exception', { skip: __skipIfMissing('data/national-official-page-enrichment-pack-3-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.recordCount, 3);
  assert.deepEqual(audit.institutions, expectedIds);
  assert.equal(audit.reviewedAt, '2026-07-11');
  assert.equal(audit.publicationBoundary?.feesPublished, false);
  assert.equal(audit.publicationBoundary?.outcomesPublished, false);
  assert.ok(audit.sourceExceptions.some(value => value.includes('AIIMS Rajkot')));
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

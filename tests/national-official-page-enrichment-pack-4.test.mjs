import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const sourceFile = 'data/archive/institution-batches/institution-overrides-institutes-batch-25.json';
const auditFile = 'data/national-official-page-enrichment-pack-4-audit.json';
const expectedId = 'bml-munjal-university';
const expectedHost = 'bmu.edu.in';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

function host(value) {
  return new URL(value).hostname.toLowerCase().replace(/^www\./, '');
}

test('pack 4 enriches one existing canonical record from institution-owned sources', async () => {
  const pack = await readJson(sourceFile);
  const records = pack.universities || [];
  assert.equal(pack.meta?.recordCount, 1);
  assert.deepEqual(records.map(record => record.id), [expectedId]);
  assert.equal(records[0].indexable, true);
  assert.equal(records[0].reviewStatus, 'official-source-enriched');
  assert.equal(records[0].lastVerifiedAt, '2026-07-11');
  assert.equal(records[0].nextReviewAt, '2027-01-11');
});

test('pack 4 source links stay on the verified institution host', async () => {
  const record = (await readJson(sourceFile)).universities[0];
  assert.equal(host(record.officialWebsite), expectedHost);
  assert.equal(record.officialWebsiteVerificationStatus, 'verified');
  assert.equal(host(record.sourceUrl), expectedHost);
  assert.equal(host(record.admissionsWebsite), expectedHost);
  assert.equal(host(record.feeSource), expectedHost);
  assert.ok(record.programs.length > 0);
  assert.ok(record.admissionProcess);
  assert.ok(record.scholarships.length > 0);
  assert.ok(record.accreditation.length > 0);
  assert.ok(record.facilities.length > 0);
  assert.ok(record.officialLinks.length >= 6);
  for (const link of record.officialLinks) {
    const linkHost = host(link.url);
    assert.ok(linkHost === expectedHost || linkHost.endsWith(`.${expectedHost}`));
  }
});

test('pack 4 omits volatile claims and numeric fee values', async () => {
  const text = await fs.readFile(sourceFile, 'utf8');
  for (const key of ['annualFee','feeAmount','approvedIntake','seatCount','seatMatrix','cutoff','cutOff','ranking','placementRate','averageSalary','medianSalary','highestSalary','bondAmount','stipend','outcomes']) {
    assert.equal(text.includes(`\"${key}\"`), false, `${key} must remain absent`);
  }
});

test('pack 4 audit preserves publication boundaries and source exceptions', { skip: __skipIfMissing('data/national-official-page-enrichment-pack-4-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.recordCount, 1);
  assert.deepEqual(audit.institutions, [expectedId]);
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

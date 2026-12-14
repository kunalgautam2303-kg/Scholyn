import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const sourceFile = 'data/archive/institution-batches/institution-overrides-institutes-batch-20.json';
const auditFile = 'data/aiims-official-source-enrichment-pack-1-audit.json';
const expectedIds = [
  'aiims-bhopal',
  'aiims-jodhpur',
  'aiims-patna',
  'aiims-rishikesh'
];
const expectedHosts = new Map([
  ['aiims-bhopal', 'aiimsbhopal.edu.in'],
  ['aiims-jodhpur', 'aiimsjodhpur.edu.in'],
  ['aiims-patna', 'aiimspatna.edu.in'],
  ['aiims-rishikesh', 'aiimsrishikesh.edu.in']
]);

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('AIIMS official-source enrichment pack 1 updates four canonical records', async () => {
  const pack = await readJson(sourceFile);
  const records = pack.universities || [];

  assert.equal(pack.meta?.recordCount, 4);
  assert.deepEqual(records.map(record => record.id), expectedIds);
  assert.equal(new Set(records.map(record => record.id)).size, 4);
  assert.ok(records.every(record => record.indexable === true));
  assert.ok(records.every(record => record.reviewStatus === 'source-limited'));
  assert.ok(records.every(record => record.lastVerifiedAt === '2026-07-10'));
  assert.ok(records.every(record => record.nextReviewAt === '2027-01-10'));
});

test('each enriched AIIMS record uses verified institute-owned sources', async () => {
  const records = (await readJson(sourceFile)).universities || [];

  for (const record of records) {
    const expectedHost = expectedHosts.get(record.id);
    assert.ok(expectedHost);
    assert.equal(host(record.officialWebsite), expectedHost);
    assert.equal(record.officialWebsiteVerificationStatus, 'verified');
    assert.equal(host(record.sourceUrl), expectedHost);
    assert.ok(Array.isArray(record.programs) && record.programs.length > 0);
    assert.ok(record.admissionProcess);
    assert.ok(Array.isArray(record.facilities) && record.facilities.length > 0);
    assert.ok(record.contact?.address);
    assert.equal(host(record.contact?.sourceUrl || record.officialWebsite), expectedHost);
    assert.ok(Array.isArray(record.officialLinks) && record.officialLinks.length >= 4);
    assert.ok(record.officialLinks.some(link => link.url === 'https://mcc.nic.in/'));
    assert.ok(record.officialLinks.some(link => link.url === 'https://www.aiimsexams.ac.in/'));
    assert.ok(record.officialLinks.some(link => host(link.url) === expectedHost));
  }
});

test('AIIMS enrichment pack omits volatile fee, intake and outcome claims', async () => {
  const text = await fs.readFile(sourceFile, 'utf8');
  for (const key of [
    'annualFee',
    'fees',
    'approvedIntake',
    'seatCount',
    'cutoff',
    'cutOff',
    'ranking',
    'placementRate',
    'bondAmount',
    'stipend',
    'recognitionStatus',
    'approvalStatus'
  ]) {
    assert.equal(text.includes(`\"${key}\"`), false, `${key} must remain absent until a current primary source is verified`);
  }
});

test('AIIMS enrichment audit preserves source-limited publication boundaries', { skip: __skipIfMissing('data/aiims-official-source-enrichment-pack-1-audit.json') }, async () => {
  const audit = await readJson(auditFile);

  assert.equal(audit.status, 'official-source-enriched-source-limited');
  assert.equal(audit.recordCount, 4);
  assert.deepEqual(audit.institutions, expectedIds);
  assert.equal(audit.reviewedAt, '2026-07-10');
  assert.equal(audit.nextReviewAt, '2027-01-10');
  assert.equal(audit.publicationBoundary?.feesPublished, false);
  assert.equal(audit.publicationBoundary?.intakePublished, false);
  assert.equal(audit.publicationBoundary?.cutoffsPublished, false);
  assert.equal(audit.publicationBoundary?.rankingsPublished, false);
  assert.equal(audit.publicationBoundary?.placementsPublished, false);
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

test('regenerated AISHE enrichment queue recognizes completed AIIMS fields', async () => {
  const queue = await readJson('data/staging/institutions/aishe-enrichment-queue.json');
  const matched = new Map((queue.matched || []).map(record => [record.curatedId, record]));
  const completedFields = [
    'officialWebsite',
    'coursesOrProgrammes',
    'admissionProcess',
    'facilities',
    'contactOrLocationDetails',
    'lastVerifiedAt',
    'nextReviewAt'
  ];

  for (const id of expectedIds) {
    const record = matched.get(id);
    assert.ok(record, `${id} must remain an exact AISHE match after enrichment`);
    for (const field of completedFields) {
      assert.equal(record.missingFields.includes(field), false, `${id} still reports completed field ${field} as missing`);
    }
    assert.equal(record.missingFields.includes('officialFeeSource'), false, `${id} now has official fee-source navigation from the later university completion layer`);
    assert.equal(record.missingFields.includes('placementsOrOutcomes'), true, `${id} must not imply outcome verification`);
  }

  assert.equal(matched.get('aiims-bhopal').missingFields.includes('officialAdmissionsLink'), false);
  assert.equal(matched.get('aiims-patna').missingFields.includes('officialAdmissionsLink'), false);
  assert.equal(matched.get('aiims-rishikesh').missingFields.includes('officialAdmissionsLink'), false);
});

function host(value) {
  return new URL(value).hostname.toLowerCase().replace(/^www\./, '');
}

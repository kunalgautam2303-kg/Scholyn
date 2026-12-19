import assert from 'node:assert/strict';
import { assertPublicQueueOmitsFields } from './helpers/public-enrichment-queue.mjs';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const sourceFile = 'data/archive/institution-batches/institution-overrides-architecture-institutions-batch-2052-programme-fee-enrichment.json';
const auditFile = 'data/college-deep-official-source-enrichment-pack-26-audit.json';
const discoveryFile = 'data/staging/institutions/programme-fee-official-discovery.json';
const expectedIds = [
  'yashoda-college-of-architecture-satara',
  'st-andrews-college-of-architecture-and-planning'
];

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('pack 26 promotes only manually reviewed official programme and fee findings', async () => {
  const [pack, discovery] = await Promise.all([
    readJson(sourceFile),
    readJson(discoveryFile)
  ]);
  const records = pack.universities || [];
  const byId = new Map(records.map(record => [record.id, record]));

  assert.equal(records.length, 2);
  assert.equal(discovery.summary.recordsScanned, 40);
  assert.equal(discovery.sourcePolicy.discoveryOnly, true);

  const yashoda = byId.get('yashoda-college-of-architecture-satara');
  assert.ok(yashoda.programs.some(program => program.name === 'B. Architecture' && program.duration === '5 years'));
  assert.ok(yashoda.programs.some(program => program.name === 'Diploma in Interior Design'));
  assert.ok(yashoda.admissionProfile.feeStructure.items.some(row => row.program.includes('B. Architecture') && row.amount === 'INR 79,168.50'));
  assert.ok(yashoda.admissionProfile.feeStructure.items.some(row => row.program.includes('B. Architecture') && row.amount === 'INR 16,337'));
  assert.ok(yashoda.admissionProfile.feeStructure.items.some(row => row.program === 'Hostel Fee - Male' && row.amount === 'INR 80,500'));
  assert.ok(yashoda.sourceLimitations.some(value => /Fee Regulating Authority/i.test(value)));

  const saca = byId.get('st-andrews-college-of-architecture-and-planning');
  assert.ok(saca.programs.some(program => program.name === 'Bachelor of Architecture (B.Arch)'));
  assert.ok(saca.programs.some(program => /JEE Main Paper 2/i.test(program.eligibility)));
  assert.ok(saca.admissionProfile.feeStructure.items.some(row => row.amount === 'INR 1,56,528' && row.frequency === 'Per annum'));
  assert.ok(saca.sourceLimitations.some(value => /inconsistent B.Tech label/i.test(value)));

  for (const record of records) {
    assert.equal(record.reviewStatus, 'official-source-enriched', record.id);
    assert.ok(record.programs?.length, record.id);
    assert.ok(record.feeSource, record.id);
    assert.ok(record.admissionProfile?.feeStructure?.items?.length, record.id);
    assert.ok(record.officialLinks.every(link => allowedHost(link.url)), record.id);
    assert.equal(/\b(shiksha|collegedunia|careers360|getmyuni|wikipedia)\b/i.test(JSON.stringify(record)), false, record.id);
    assert.equal(JSON.stringify(record).includes('current courses, fees, admissions and placements stay pending'), false, record.id);
  }
});

test('pack 26 promotes only manually reviewed official programme and fee findings (historical audit)', { skip: __skipIfMissing('data/college-deep-official-source-enrichment-pack-26-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.recordCount, 2);
  assert.equal(audit.sourcePolicy.officialSourcesOnly, true);
  assert.equal(audit.sourcePolicy.thirdPartyClaimsUsed, false);
  assert.equal(audit.sourcePolicy.estimatedFeesUsed, false);
  assert.equal(audit.sourcePolicy.genericCareerGuideFeeRangesUsed, false);
  assert.equal(audit.sourcePolicy.crawlerFindingsRequireManualPromotion, true);
});

test('pack 26 is promoted into generated data and removes programme/fee queue gaps', async () => {
  const [generated, fees, programs, queue] = await Promise.all([
    readJson('data/generated/institutions/universities.json'),
    readJson('data/institutions/fees.json'),
    readJson('data/institutions/programs.json'),
    readJson('data/staging/institutions/aishe-enrichment-queue.json')
  ]);

  const generatedById = new Map([...(generated.universities || []), ...(generated.internalOnlyUniversities || [])].map(record => [record.id, record]));

  for (const id of expectedIds) {
    assert.ok(generatedById.get(id), id);
    assert.ok(fees.fees.some(item => item.institutionId === id && item.feeSource), id);
    assert.ok(programs.programs.some(item => item.institutionId === id && item.name), id);
    assertPublicQueueOmitsFields(queue, generated, id, ['coursesOrProgrammes']);
    assertPublicQueueOmitsFields(queue, generated, id, ['officialFeeSource']);
  }

  assert.ok(fees.fees.some(item => item.institutionId === 'yashoda-college-of-architecture-satara' && item.feeSource.includes('/admission')));
  assert.ok(fees.fees.some(item => item.institutionId === 'st-andrews-college-of-architecture-and-planning' && item.feeSource === 'https://saca.edu.in/'));
});

function allowedHost(value) {
  return [
    'saca.edu.in',
    'www.coa.gov.in',
    'www.dtemaharashtra.gov.in',
    'www.ycoa.org.in'
  ].includes(new URL(value).hostname.toLowerCase());
}

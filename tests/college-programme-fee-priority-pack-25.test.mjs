import assert from 'node:assert/strict';
import { assertPublicQueueOmitsFields } from './helpers/public-enrichment-queue.mjs';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const sourceFiles = [
  'data/archive/institution-batches/institution-overrides-architecture-institutions-batch-2051-programme-fee-enrichment.json',
  'data/archive/institution-batches/institution-overrides-medical-colleges-batch-2051-programme-fee-enrichment.json'
];
const auditFile = 'data/college-deep-official-source-enrichment-pack-25-audit.json';
const expectedIds = [
  'pimpri-chinchwad-education-trust-s-b-patil-college-of-architecture-and-design',
  'parul-institute-of-architecture-and-research',
  'prafulla-chandra-sen-government-medical-college-and-hospital',
  'punjab-institute-of-medical-sciences-jalandhar'
];

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('pack 25 publishes official programme and fee data for priority records', async () => {
  const [packs] = await Promise.all([
    Promise.all(sourceFiles.map(readJson))
  ]);
  const records = packs.flatMap(pack => pack.universities || []);
  const byId = new Map(records.map(record => [record.id, record]));

  assert.equal(records.length, 4);

  const sbPatil = byId.get('pimpri-chinchwad-education-trust-s-b-patil-college-of-architecture-and-design');
  assert.ok(sbPatil.programs.some(program => program.name === 'Bachelor of Architecture (B.Arch)' && program.duration === '5 years'));
  assert.ok(sbPatil.programs.some(program => /Qualifying NATA/i.test(program.eligibility)));
  assert.ok(sbPatil.admissionProfile.feeStructure.items.some(row => row.amount === 'INR 1,10,177'));
  assert.ok(sbPatil.admissionProfile.feeStructure.items.some(row => row.amount === 'INR 1,24,500'));
  assert.ok(sbPatil.sourceLimitations.some(value => /intake conflict/i.test(value)));

  const parul = byId.get('parul-institute-of-architecture-and-research');
  assert.ok(parul.programs.some(program => program.name === 'Bachelor of Architecture (B.Arch)' && program.approvedIntake === '60 seats'));
  assert.ok(parul.programs.some(program => program.credits === '180 credits'));
  assert.ok(parul.admissionProfile.feeStructure.items.some(row => row.amount === 'INR 1,60,000' && row.frequency === 'Per annum'));
  assert.ok(parul.entranceExams.includes('NATA'));
  assert.ok(parul.entranceExams.includes('NTA/JEE Paper 2'));

  const pcsgmch = byId.get('prafulla-chandra-sen-government-medical-college-and-hospital');
  assert.ok(pcsgmch.programs.some(program => program.name.startsWith('MBBS') && program.approvedIntake === '150 seats per year'));
  assert.ok(pcsgmch.programs.some(program => program.name.includes('DML(Tech)') && program.approvedIntake === '20 seats'));
  assert.ok(pcsgmch.programs.some(program => program.name.includes('ECG Tech') && program.approvedIntake === '10 seats'));
  assert.ok(pcsgmch.admissionProfile.feeStructure.items.some(row => row.amount === 'INR 6,520' && row.frequency === 'Per year'));
  assert.ok(pcsgmch.admissionProfile.feeStructure.items.some(row => row.amount === 'INR 12' && row.frequency === 'Per month'));

  const pims = byId.get('punjab-institute-of-medical-sciences-jalandhar');
  assert.ok(pims.programs.some(program => program.name === 'MBBS' && /150 sanctioned seats/i.test(program.approvedIntake)));
  assert.ok(pims.programs.some(program => program.name === 'Diploma in Medical Laboratory Technology (DMLT)'));
  assert.ok(pims.programs.some(program => program.name === 'Certificate Course in CT and MRI'));
  assert.ok(pims.admissionProfile.feeStructure.items.some(row => row.amount === 'INR 23,67,000'));
  assert.ok(pims.admissionProfile.feeStructure.items.some(row => row.amount === 'INR 60,92,000'));
  assert.ok(pims.admissionProfile.feeStructure.items.some(row => row.amount === 'USD 1,10,000'));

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

test('pack 25 publishes official programme and fee data for priority records (historical audit)', { skip: __skipIfMissing('data/college-deep-official-source-enrichment-pack-25-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.recordCount, 4);
  assert.equal(audit.sourcePolicy.officialSourcesOnly, true);
  assert.equal(audit.sourcePolicy.thirdPartyClaimsUsed, false);
  assert.equal(audit.sourcePolicy.estimatedFeesUsed, false);
  assert.equal(audit.sourcePolicy.unsupportedProgrammeClaimsUsed, false);
  assert.equal(audit.publicationBoundary.programmeAndFeePrioritySatisfiedForPackRecords, true);
  assert.equal(audit.sourceLimitedBoundary.recordsWithoutOfficialProgrammeData, 0);
  assert.equal(audit.sourceLimitedBoundary.recordsWithoutOfficialFeeSource, 0);
});

test('pack 25 is promoted into generated data and removes programme/fee queue gaps', async () => {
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

  assert.ok(fees.fees.some(item => item.institutionId === 'pimpri-chinchwad-education-trust-s-b-patil-college-of-architecture-and-design' && item.feeSource.includes('Fee-Structure-B.Arch-A.Y-2026-2027.pdf')));
  assert.ok(fees.fees.some(item => item.institutionId === 'parul-institute-of-architecture-and-research' && item.feeSource.includes('bachelor-of-architecture')));
  assert.ok(fees.fees.some(item => item.institutionId === 'prafulla-chandra-sen-government-medical-college-and-hospital' && item.feeSource.includes('/students/courses')));
  assert.ok(fees.fees.some(item => item.institutionId === 'punjab-institute-of-medical-sciences-jalandhar' && item.feeSource.includes('/college/admission')));
});

function allowedHost(value) {
  return [
    'admissions.paruluniversity.ac.in',
    'bfuhs.ac.in',
    'cetcell.mahacet.org',
    'msmer.nmc.org.in',
    'pcsgmch.ac.in',
    'pimsj.com',
    'www.coa.gov.in',
    'www.paruluniversity.ac.in',
    'www.pcsgmch.ac.in',
    'www.pimsj.com',
    'www.sbpatilarchitecture.com'
  ].includes(new URL(value).hostname.toLowerCase());
}

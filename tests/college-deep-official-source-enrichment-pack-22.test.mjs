import assert from 'node:assert/strict';
import { assertPublicQueueFields } from './helpers/public-enrichment-queue.mjs';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const sourceFiles = [
  'data/archive/institution-batches/institution-overrides-architecture-institutions-batch-2021-deep-official-source-enrichment.json',
  'data/archive/institution-batches/institution-overrides-law-colleges-batch-2021-deep-official-source-enrichment.json',
  'data/archive/institution-batches/institution-overrides-medical-colleges-batch-2021-deep-official-source-enrichment.json'
];
const auditFile = 'data/college-deep-official-source-enrichment-pack-22-audit.json';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('pack 22 publishes official-source priority college details', async () => {
  const [packs] = await Promise.all([
    Promise.all(sourceFiles.map(readJson))
  ]);
  const records = packs.flatMap(pack => pack.universities || []);
  const byId = new Map(records.map(record => [record.id, record]));

  assert.equal(records.length, 10);

  assert.equal(byId.get('marian-college-of-architecture-and-planning').programs[0].approvedIntake, '60 seats');
  assert.ok(byId.get('marian-college-of-architecture-and-planning').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 1,000'));
  assert.ok(byId.get('mbs-school-of-planning-and-architecture').sourceLimitations.some(value => /did not resolve/i.test(value)));
  assert.ok(byId.get('mbs-school-of-planning-and-architecture').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 1,45,100'));
  assert.equal(byId.get('measi-academy-of-architecture').programs.find(program => program.name === 'Master of Architecture (Real Estate Development)').approvedIntake, '20 seats');
  assert.match(byId.get('measi-academy-of-architecture').placement.summary, /34 placed/);
  assert.ok(byId.get('misrimal-navajee-munoth-jain-school-of-architecture').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 78,285'));
  assert.ok(byId.get('mohamed-sathak-a-j-academy-of-architecture').placement.summary.includes('INR 2,40,500'));
  assert.equal(byId.get('maulana-azad-medical-college').programs[0].approvedIntake, '250 seats');
  assert.ok(byId.get('maulana-azad-medical-college').scholarships.some(value => value.includes('Maulana Azad Student Scholarship Scheme')));
  assert.ok(byId.get('medical-college-baroda').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 25,000'));
  assert.ok(byId.get('medical-college-baroda').placement.summary.includes('INR 12,09,600'));
  assert.ok(byId.get('mkcg-medical-college-berhampur').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 37,950'));
  assert.ok(byId.get('mugil-college-of-law').programs.some(program => program.name === 'B.A. LL.B.'));
  assert.ok(byId.get('mugil-college-of-law').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 1,000'));
  assert.ok(byId.get('murshidabad-medical-college-and-hospital').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 6,520'));
  assert.ok(byId.get('murshidabad-medical-college-and-hospital').programs.some(program => program.name === 'GNM Nursing'));

  for (const record of records) {
    assert.equal(record.reviewStatus, 'official-source-enriched', record.id);
    assert.ok(record.programs?.length, record.id);
    assert.ok(record.admissionProcess, record.id);
    assert.ok(record.feeSource, record.id);
    assert.ok(record.scholarships?.length, record.id);
    assert.ok(record.facilities?.length, record.id);
    assert.ok(record.placement?.summary, record.id);
    assert.ok(record.contact, record.id);
    assert.ok(record.officialLinks.some(link => /admission|application|courses|programmes|affiliated/i.test(link.name)), record.id);
    assert.ok(record.officialLinks.some(link => /fee|payment/i.test(link.name)), record.id);
    assert.ok(record.officialLinks.every(link => allowedHost(link.url)), record.id);
    assert.equal(JSON.stringify(record).includes('AISHE-listed'), false, record.id);
    assert.equal(JSON.stringify(record).includes('Website candidate'), false, record.id);
    assert.equal(JSON.stringify(record).includes('identity metadata'), false, record.id);
  }
});

test('pack 22 publishes official-source priority college details (historical audit)', { skip: __skipIfMissing('data/college-deep-official-source-enrichment-pack-22-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.recordCount, 10);
  assert.equal(audit.sourcePolicy.officialSourcesOnly, true);
  assert.equal(audit.sourcePolicy.thirdPartyClaimsUsed, false);
  assert.equal(audit.sourcePolicy.estimatedFeesUsed, false);
  assert.equal(audit.sourcePolicy.unsupportedPlacementClaimsUsed, false);
  assert.equal(audit.publicationBoundary.studentFacingRegistryLabelsRemoved, true);
});

test('pack 22 is promoted into generated records and clears queue missing fields', async () => {
  const [generated, fees, programs, contacts, queue] = await Promise.all([
    readJson('data/generated/institutions/universities.json'),
    readJson('data/institutions/fees.json'),
    readJson('data/institutions/programs.json'),
    readJson('data/institutions/contacts.json'),
    readJson('data/staging/institutions/aishe-enrichment-queue.json')
  ]);

  const packs = await Promise.all(sourceFiles.map(readJson));
  const expectedIds = packs.flatMap(pack => pack.universities.map(record => record.id));
  const generatedById = new Map([...(generated.universities || []), ...(generated.internalOnlyUniversities || [])].map(record => [record.id, record]));

  for (const id of expectedIds) {
    assertPublicQueueFields(queue, generated, id, []);
    assert.ok(generatedById.get(id), id);
  }

  assert.ok(fees.fees.some(item => item.institutionId === 'mbs-school-of-planning-and-architecture' && item.feeSource.includes('ch15.pdf')));
  assert.ok(fees.fees.some(item => item.institutionId === 'misrimal-navajee-munoth-jain-school-of-architecture' && item.feeSource.includes('FEES-DEAILS.png')));
  assert.ok(fees.fees.some(item => item.institutionId === 'medical-college-baroda' && item.feeSource.includes('Medical%20Seat%20Intake_Fees%202025-26.pdf')));
  assert.ok(fees.fees.some(item => item.institutionId === 'mkcg-medical-college-berhampur' && item.feeSource.includes('ContentInformation_15.pdf')));
  assert.ok(programs.programs.some(item => item.institutionId === 'murshidabad-medical-college-and-hospital' && item.name === 'GNM Nursing'));
  assert.ok(programs.programs.some(item => item.institutionId === 'mugil-college-of-law' && item.name === 'B.A. LL.B.'));
  assert.ok(contacts.contacts.some(item => item.institutionId === 'maulana-azad-medical-college' && item.contact.phone.includes('011-23239279')));
});

function allowedHost(value) {
  return [
    'c9.shauryasoft.com',
    'ecoa.in',
    'feepayr.com',
    'www.feepayr.com',
    'ipu.ac.in',
    'ipu.admissions.nic.in',
    'mamc.delhi.gov.in',
    'mcap.edu.in',
    'measiarch.in',
    'medadmgujarat.ncode.in',
    'medicalcollegebaroda.edu.in',
    'mkcgmch.org',
    'mnmjsa.ac.in',
    'msajaarch-edu.in',
    'msdmch.org',
    'mugillawcollege.org',
    'www.ipu.ac.in',
    'www.medicalcollegebaroda.edu.in',
    'www.mcap.edu.in',
    'www.mkcgmch.org',
    'www.msajaarch-edu.in',
    'www.msdmch.org'
  ].includes(new URL(value).hostname.toLowerCase());
}

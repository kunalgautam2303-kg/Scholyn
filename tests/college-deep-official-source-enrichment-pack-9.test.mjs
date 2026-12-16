import assert from 'node:assert/strict';
import { assertPublicQueueFields, assertPublicQueueOmitsFields } from './helpers/public-enrichment-queue.mjs';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const medicalSourceFile = 'data/archive/institution-batches/institution-overrides-medical-colleges-batch-2007-deep-official-source-enrichment.json';
const lawSourceFile = 'data/archive/institution-batches/institution-overrides-law-colleges-batch-2008-deep-official-source-enrichment.json';
const architectureSourceFile = 'data/archive/institution-batches/institution-overrides-architecture-colleges-batch-2008-deep-official-source-enrichment.json';
const auditFile = 'data/college-deep-official-source-enrichment-pack-9-audit.json';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('pack 9 source files publish official-source claims and source-limited boundaries', async () => {
  const [medical, law, architecture] = await Promise.all([
    readJson(medicalSourceFile),
    readJson(lawSourceFile),
    readJson(architectureSourceFile)
  ]);

  assert.equal(medical.meta?.recordCount, 10);
  assert.equal(law.meta?.recordCount, 4);
  assert.equal(architecture.meta?.recordCount, 2);

  const records = [...medical.universities, ...law.universities, ...architecture.universities];
  assert.equal(records.length, 16);
  assert.ok(records.every(record => record.reviewStatus === 'official-source-enriched'));
  assert.ok(records.every(record => record.officialLinks.every(link => allowedHost(link.url))));

  const byId = new Map(records.map(record => [record.id, record]));
  const sourceLimitedIds = [
    'atal-bihari-vajpayee-government-medical-college-vidisha',
    'autonomous-state-medical-college-firozabad',
    'autonomous-state-medical-college-sultanpur',
    'bhima-bhoi-medical-college-balangir',
    'burdwan-medical-college',
    'bengaluru-law-college',
    'bhuvan-law-college',
    'brite-law-college',
    'ccls-college-of-architecture-and-design'
  ];

  for (const id of sourceLimitedIds) {
    const record = byId.get(id);
    assert.ok(record.sourceLimitations?.length, id);
    assert.ok(record.fieldNotes?.programs, id);
    assert.ok(record.fieldNotes?.fees, id);
    assert.equal(record.programs, undefined, id);
  }

  assert.ok(byId.get('autonomous-state-medical-college-sultanpur').sourceLimitations.some(note => note.includes('Pratapgarh')));
  assert.ok(byId.get('banas-medical-college-and-research-institute').programs.some(program => program.name.includes('MBBS')));
  assert.equal(host(byId.get('banas-medical-college-and-research-institute').feeSource), 'bmcri.co.in');
  assert.ok(byId.get('bankura-sammilani-medical-college').scholarships.some(value => value.includes('SC/ST/OBC')));
  assert.ok(byId.get('bidar-institute-of-medical-sciences').admissionProfile.feeStructure.items.some(item => item.amount === 'INR 1,23,400'));
  assert.ok(byId.get('calcutta-national-medical-college').admissionProfile.feeStructure.items.some(item => item.amount === 'INR 4,500'));
  assert.ok(byId.get('career-institute-of-medical-sciences-and-hospital').admissionProfile.feeStructure.items.some(item => item.amount === 'INR 16,95,000'));

  const bjils = byId.get('bhuvana-jyothi-institute-of-legal-studies');
  assert.equal(host(bjils.officialWebsite), 'bjils.org');
  assert.equal(bjils.programs.length, 2);
  assert.ok(bjils.admissionProcess.includes('2025-26'));
  assert.ok(bjils.scholarships.some(value => value.includes('80%')));
  assert.ok(bjils.facilities.some(value => value.toLowerCase().includes('moot court')));
  assert.ok(bjils.hostel.some(value => value.includes('boys and girls')));

  const casa = byId.get('chadalawada-aruna-school-of-architecture');
  assert.equal(casa.programs.length, 1);
  assert.ok(casa.programs[0].eligibility.includes('NATA'));
  assert.ok(casa.admissionProcess.includes('2026-27'));
  assert.ok(casa.scholarships.some(value => value.includes('IIA')));
  assert.equal(casa.contact.email, 'chadalawada2022@gmail.com');
  assert.ok(casa.fieldNotes.fees.includes('No current numeric fee table'));
});

test('pack 9 source files publish official-source claims and source-limited boundaries (historical audit)', { skip: __skipIfMissing('data/college-deep-official-source-enrichment-pack-9-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.recordCount, 16);
  assert.equal(audit.sourcePolicy.thirdPartyClaimsUsed, false);
  assert.equal(audit.publicationBoundary.placementOutcomesPublished, false);
  const inputs = await Promise.all([medicalSourceFile, lawSourceFile, architectureSourceFile].map(readJson));
  const records = inputs.flatMap(input => input.universities);
  assert.equal(records.length, audit.recordCount);
});

test('pack 9 is promoted into canonical generated domain records', async () => {
  const [generated, programs, fees, scholarships, facilities, contacts, hostels, queue] = await Promise.all([
    readJson('data/generated/institutions/universities.json'),
    readJson('data/institutions/programs.json'),
    readJson('data/institutions/fees.json'),
    readJson('data/institutions/scholarships.json'),
    readJson('data/institutions/facilities.json'),
    readJson('data/institutions/contacts.json'),
    readJson('data/institutions/hostels.json'),
    readJson('data/staging/institutions/aishe-enrichment-queue.json')
  ]);

  const generatedById = new Map([...(generated.universities || []), ...(generated.internalOnlyUniversities || [])].map(record => [record.id, record]));
  const bjils = generatedById.get('bhuvana-jyothi-institute-of-legal-studies');
  const casa = generatedById.get('chadalawada-aruna-school-of-architecture');
  const ccls = generatedById.get('ccls-college-of-architecture-and-design');

  assert.equal(bjils?.reviewStatus, 'official-source-enriched');
  assert.ok(bjils.programs.some(program => program.name.includes('BBA LL.B')));
  assert.ok(programs.programs.some(item => item.institutionId === bjils.id && item.name.includes('BBA LL.B')));
  assert.ok(fees.fees.some(item => item.institutionId === bjils.id && host(item.feeSource) === 'bjils.org'));
  assert.ok(scholarships.scholarships.some(item => item.institutionId === bjils.id && item.scholarships.some(value => value.includes('80%'))));
  assert.ok(facilities.facilities.some(item => item.institutionId === bjils.id && item.facilities.some(value => value.toLowerCase().includes('moot court'))));
  assert.ok(contacts.contacts.some(item => item.institutionId === bjils.id && item.contact.phone === '+91 9364899734'));
  assert.ok(hostels.hostels.some(item => item.institutionId === bjils.id && item.hostel.some(value => value.includes('boys and girls'))));

  assert.equal(casa?.reviewStatus, 'official-source-enriched');
  assert.ok(casa.programs.some(program => program.name.includes('B.Arch')));
  assert.ok(programs.programs.some(item => item.institutionId === casa.id && item.name.includes('B.Arch')));
  assert.ok(scholarships.scholarships.some(item => item.institutionId === casa.id && item.scholarships.some(value => value.includes('IIA'))));
  assert.ok(facilities.facilities.some(item => item.institutionId === casa.id && item.facilities.some(value => value.includes('open-air theatre'))));
  assert.ok(contacts.contacts.some(item => item.institutionId === casa.id && item.contact.email === 'chadalawada2022@gmail.com'));
  assert.ok(hostels.hostels.some(item => item.institutionId === casa.id && item.hostel.some(value => value.includes('boys and girls'))));

  assert.equal(ccls?.reviewStatus, 'official-source-enriched');
  assert.ok(ccls.fieldNotes.programs.includes('could not be reached'));
  assert.ok(ccls.sourceLimitations.some(note => note.includes('failed DNS resolution')));

  assertPublicQueueFields(queue, generated, 'C-72462', []);
  assertPublicQueueFields(queue, generated, 'C-75222', []);
  assertPublicQueueOmitsFields(queue, generated, 'C-56691', ['coursesOrProgrammes']);
  assertPublicQueueOmitsFields(queue, generated, 'C-51042', ['officialFeeSource']);
});

function host(value) {
  return new URL(value).hostname.toLowerCase().replace(/^www\./, '');
}

function allowedHost(value) {
  return [
    'asnmcsultanpur.in',
    'asmcfirozabad.edu.in',
    'banglorelawcollege.in',
    'bbmchbalangir.nic.in',
    'bimsbidar.karnataka.gov.in',
    'bjils.org',
    'bmcri.co.in',
    'britelawcollege.in',
    'bhuvaninstitutions.com',
    'bsmedicalcollege.org.in',
    'burdwanmedicalcollege.org',
    'careermedical.in',
    'casatirupati.in',
    'cclsarch.in',
    'cnmckolkata.com',
    'dashboard.aishe.gov.in',
    'gmcvidisha.org',
    'indianinstituteofarchitects.com'
  ].includes(host(value));
}

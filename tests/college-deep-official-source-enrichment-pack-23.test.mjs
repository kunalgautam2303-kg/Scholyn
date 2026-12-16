import assert from 'node:assert/strict';
import { assertPublicQueueFields } from './helpers/public-enrichment-queue.mjs';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const sourceFiles = [
  'data/archive/institution-batches/institution-overrides-architecture-institutions-batch-2022-deep-official-source-enrichment.json',
  'data/archive/institution-batches/institution-overrides-medical-colleges-batch-2022-deep-official-source-enrichment.json'
];
const auditFile = 'data/college-deep-official-source-enrichment-pack-23-audit.json';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('pack 23 publishes official-source priority college details', async () => {
  const [packs] = await Promise.all([
    Promise.all(sourceFiles.map(readJson))
  ]);
  const records = packs.flatMap(pack => pack.universities || []);
  const byId = new Map(records.map(record => [record.id, record]));

  assert.equal(records.length, 10);

  assert.equal(byId.get('mysore-school-of-architecture').officialWebsite, 'https://msa.edu.in/');
  assert.ok(byId.get('mysore-school-of-architecture').programs.some(program => program.name === 'B.Sc. Interior Design and Built Environment'));
  assert.ok(byId.get('nagaon-medical-college').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 23,900'));
  assert.equal(byId.get('nagaon-medical-college').programs[0].approvedIntake, '100 seats');
  assert.ok(byId.get('naraina-medical-college-and-research-centre').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 12,14,683'));
  assert.ok(byId.get('naraina-medical-college-and-research-centre').hostel.details.includes('AC double-seated'));
  assert.equal(byId.get('narendra-modi-medical-college').programs[0].approvedIntake, '200 seats');
  assert.ok(byId.get('narendra-modi-medical-college').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 4,57,000'));
  assert.ok(byId.get('nehru-college-of-architecture').programs.some(program => program.name === 'Diploma in Architecture (D.Arch)'));
  assert.ok(byId.get('nehru-school-of-architecture').sourceLimitations.some(value => /HTTPS certificate/i.test(value)));
  assert.equal(byId.get('nitte-institute-of-architecture').programs[0].approvedIntake, '40 seats');
  assert.ok(byId.get('nitte-institute-of-architecture').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 2,74,000'));
  assert.ok(byId.get('nitte-school-of-architecture-planning-and-design').programs.some(program => program.name === 'Bachelor of Planning (B.Plan)'));
  assert.ok(byId.get('nitte-school-of-architecture-planning-and-design').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 3,10,500'));
  assert.equal(byId.get('netaji-subhash-chandra-bose-medical-college-jabalpur').programs[0].approvedIntake, '250 seats');
  assert.ok(byId.get('netaji-subhash-chandra-bose-medical-college-jabalpur').sourceLimitations.some(value => /course PDF.*NMC\/MSMER.*seats/i.test(value)));
  assert.equal(byId.get('nootan-medical-college-and-research-centre').programs[0].approvedIntake, '150 seats');
  assert.ok(byId.get('nootan-medical-college-and-research-centre').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 10,00,000'));

  for (const record of records) {
    assert.equal(record.reviewStatus, 'official-source-enriched', record.id);
    assert.ok(record.programs?.length, record.id);
    assert.ok(record.admissionProcess, record.id);
    assert.ok(record.feeSource, record.id);
    assert.ok(record.scholarships?.length, record.id);
    assert.ok(record.facilities?.length, record.id);
    assert.ok(record.placement?.summary, record.id);
    assert.ok(record.contact, record.id);
    assert.ok(record.officialLinks.some(link => /admission|application|course|programme/i.test(link.name)), record.id);
    assert.ok(record.officialLinks.some(link => /fee/i.test(link.name)), record.id);
    assert.ok(record.officialLinks.every(link => allowedHost(link.url)), record.id);
    assert.equal(JSON.stringify(record).includes('AISHE-listed'), false, record.id);
    assert.equal(JSON.stringify(record).includes('Website candidate'), false, record.id);
    assert.equal(JSON.stringify(record).includes('identity metadata'), false, record.id);
  }
});

test('pack 23 publishes official-source priority college details (historical audit)', { skip: __skipIfMissing('data/college-deep-official-source-enrichment-pack-23-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.recordCount, 10);
  assert.equal(audit.sourcePolicy.officialSourcesOnly, true);
  assert.equal(audit.sourcePolicy.thirdPartyClaimsUsed, false);
  assert.equal(audit.sourcePolicy.estimatedFeesUsed, false);
  assert.equal(audit.sourcePolicy.unsupportedPlacementClaimsUsed, false);
  assert.equal(audit.sourcePolicy.sourceConflictsAreRecordedInsteadOfCollapsed, true);
  assert.equal(audit.publicationBoundary.studentFacingRegistryLabelsRemoved, true);
});

test('pack 23 is promoted into generated records and clears queue missing fields', async () => {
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

  assert.ok(fees.fees.some(item => item.institutionId === 'naraina-medical-college-and-research-centre' && item.feeSource.includes('fee-structure')));
  assert.ok(fees.fees.some(item => item.institutionId === 'narendra-modi-medical-college' && item.feeSource.includes('fees-structure')));
  assert.ok(fees.fees.some(item => item.institutionId === 'nitte-school-of-architecture-planning-and-design' && item.feeSource.includes('UGGEN.pdf')));
  assert.ok(programs.programs.some(item => item.institutionId === 'netaji-subhash-chandra-bose-medical-college-jabalpur' && item.name === 'Bachelor of Physiotherapy (BPT)'));
  assert.ok(programs.programs.some(item => item.institutionId === 'nootan-medical-college-and-research-centre' && item.name === 'MD/MS postgraduate programmes'));
  assert.ok(contacts.contacts.some(item => item.institutionId === 'nagaon-medical-college' && item.contact.email === 'nagaonmch@gmail.com'));
});

function allowedHost(value) {
  return [
    'api.nscbmc.ac.in',
    'ecoa.in',
    'medadmgujarat.ncode.in',
    'mbbs.spu.ac.in',
    'msa.edu.in',
    'msmer.nmc.org.in',
    'nagaonmch.assam.gov.in',
    'nca.ind.in',
    'nitte.edu.in',
    'upneet.gov.in',
    'www.narainamedicalcollege.com',
    'www.narendramodimedicalcollege.edu.in',
    'www.nehruarchitectureschool.com',
    'www.nscbmc.ac.in'
  ].includes(new URL(value).hostname.toLowerCase());
}

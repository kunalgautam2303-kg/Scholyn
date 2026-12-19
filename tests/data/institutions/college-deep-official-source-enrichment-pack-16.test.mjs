import assert from 'node:assert/strict';
import { assertPublicQueueFields } from './helpers/public-enrichment-queue.mjs';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const sourceFile = 'data/archive/institution-batches/institution-overrides-medical-colleges-batch-2015-deep-official-source-enrichment.json';
const auditFile = 'data/college-deep-official-source-enrichment-pack-16-audit.json';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('pack 16 publishes official-source government medical college details', async () => {
  const pack = await readJson(sourceFile);

  assert.equal(pack.meta?.recordCount, 10);
  assert.equal(pack.universities.length, 10);

  const records = new Map(pack.universities.map(record => [record.id, record]));
  assert.ok(records.get('government-medical-college-kallakurichi').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 18,073'));
  assert.equal(records.get('government-medical-college-kamareddy').contact.email, 'gmc.kamareddy@gmail.com');
  assert.ok(records.get('government-medical-college-kannur').programs.some(program => program.name.includes('MD/MS')));
  assert.ok(records.get('government-medical-college-karur').programs.some(program => program.name.includes('Operation Theatre')));
  assert.ok(records.get('government-medical-college-karur').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 40,000'));
  assert.ok(records.get('government-medical-college-kathua').scholarships.some(value => value.includes('National Scholarship Portal')));
  assert.ok(records.get('government-medical-college-kollam').facilities.some(value => value.includes('500-bedded hospital')));
  assert.equal(records.get('government-medical-college-konni').officialWebsite, 'https://konnimedicalcollege.org/');
  assert.ok(records.get('government-medical-college-konni').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 31,865'));
  assert.equal(records.get('government-medical-college-korba').officialWebsite, 'https://sbdmscm.edu.in/');
  assert.ok(records.get('government-medical-college-krishnagiri').placement.summary.includes('INR 28,983'));
  assert.ok(records.get('government-medical-college-machilipatnam').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 10,600'));

  for (const record of pack.universities) {
    assert.equal(record.reviewStatus, 'official-source-enriched');
    assert.ok(record.programs?.length, record.id);
    assert.ok(record.admissionProcess, record.id);
    assert.ok(record.feeSource, record.id);
    assert.ok(record.scholarships?.length, record.id);
    assert.ok(record.facilities?.length, record.id);
    assert.ok(record.placement?.summary, record.id);
    assert.ok(record.contact, record.id);
    assert.ok(record.officialLinks.some(link => /admission/i.test(link.name)), record.id);
    assert.ok(record.officialLinks.some(link => /fee/i.test(link.name)), record.id);
    assert.ok(record.officialLinks.every(link => allowedHost(link.url)), record.id);
  }
});

test('pack 16 publishes official-source government medical college details (historical audit)', { skip: __skipIfMissing('data/college-deep-official-source-enrichment-pack-16-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.recordCount, 10);
  assert.equal(audit.sourcePolicy.thirdPartyClaimsUsed, false);
  assert.equal(audit.sourcePolicy.estimatedFeesUsed, false);
  assert.equal(audit.publicationBoundary.unsupportedPlacementOutcomesPublished, false);
  assert.equal(audit.publicationBoundary.sourceLimitedSectionsAreVisible, true);
});

test('pack 16 is promoted into generated records and clears queue missing fields', async () => {
  const [generated, fees, programs, contacts, scholarships, queue] = await Promise.all([
    readJson('data/generated/institutions/universities.json'),
    readJson('data/institutions/fees.json'),
    readJson('data/institutions/programs.json'),
    readJson('data/institutions/contacts.json'),
    readJson('data/institutions/scholarships.json'),
    readJson('data/staging/institutions/aishe-enrichment-queue.json')
  ]);

  const sourcePack = await readJson(sourceFile);
  const expectedIds = sourcePack.universities.map(record => record.id);
  const generatedById = new Map([...(generated.universities || []), ...(generated.internalOnlyUniversities || [])].map(record => [record.id, record]));

  for (const id of expectedIds) {
    assertPublicQueueFields(queue, generated, id, []);
    assert.ok(generatedById.get(id), id);
  }

  assert.ok(fees.fees.some(item => item.institutionId === 'government-medical-college-kallakurichi' && item.feeSource.includes('tnmedicalselection.net')));
  assert.ok(fees.fees.some(item => item.institutionId === 'government-medical-college-kollam' && item.feeSource.includes('cee.kerala.gov.in')));
  assert.ok(fees.fees.some(item => item.institutionId === 'government-medical-college-machilipatnam' && item.feeSource.includes('FEE-STRUCTURE.pdf')));
  assert.ok(programs.programs.some(item => item.institutionId === 'government-medical-college-karur' && item.name.includes('Radiography')));
  assert.ok(contacts.contacts.some(item => item.institutionId === 'government-medical-college-korba' && item.contact.email === 'gmckorba@gmail.com'));
  assert.ok(scholarships.scholarships.some(item => item.institutionId === 'government-medical-college-kathua' && item.scholarships.some(value => value.includes('Post Matric Scholarship'))));
});

function allowedHost(value) {
  return [
    'cee.kerala.gov.in',
    'gmckallakurichi.tn.gov.in',
    'gmckannur.edu.in',
    'gmckathua.in',
    'gmckollam.edu.in',
    'gmckrishnagiri.ac.in',
    'gmcmachilipatnam-ap-gov.com',
    'karurgmc.ac.in',
    'knruhs.telangana.gov.in',
    'konnimedicalcollege.org',
    'nmc.org.in',
    'sbdmscm.edu.in',
    'tnmedicalselection.net'
  ].includes(new URL(value).hostname.toLowerCase().replace(/^www\./, ''));
}

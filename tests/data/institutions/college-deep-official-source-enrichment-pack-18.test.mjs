import assert from 'node:assert/strict';
import { assertPublicQueueFields } from './helpers/public-enrichment-queue.mjs';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const sourceFile = 'data/archive/institution-batches/institution-overrides-medical-colleges-batch-2017-deep-official-source-enrichment.json';
const auditFile = 'data/college-deep-official-source-enrichment-pack-18-audit.json';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('pack 18 publishes official-source government medical college details', async () => {
  const pack = await readJson(sourceFile);

  assert.equal(pack.meta?.recordCount, 10);
  assert.equal(pack.universities.length, 10);

  const records = new Map(pack.universities.map(record => [record.id, record]));
  assert.ok(records.get('government-medical-college-rajamahendravaram').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 20,00,000'));
  assert.ok(records.get('government-medical-college-ramagundam').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 29,600'));
  assert.equal(records.get('government-medical-college-ramanathapuram').contact.email, 'deangmcramnad@gmail.com');
  assert.ok(records.get('government-medical-college-ratlam').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 1,14,000'));
  assert.ok(records.get('government-medical-college-satna').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 1,00,000'));
  assert.ok(records.get('government-medical-college-siddipet').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 20,000'));
  assert.ok(records.get('government-medical-college-the-nilgiris').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 8,600'));
  assert.equal(records.get('government-medical-college-tiruppur').contact.email, 'gmchtiruppur@gmail.com');
  assert.ok(records.get('government-medical-college-udhampur').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 27,060'));
  assert.equal(records.get('government-medical-college-virudhunagar').contact.email, 'deangmcvnr@gmail.com');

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

test('pack 18 publishes official-source government medical college details (historical audit)', { skip: __skipIfMissing('data/college-deep-official-source-enrichment-pack-18-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.recordCount, 10);
  assert.equal(audit.sourcePolicy.thirdPartyClaimsUsed, false);
  assert.equal(audit.sourcePolicy.estimatedFeesUsed, false);
  assert.equal(audit.sourcePolicy.visualReviewUsedForScannedOfficialPdfs, true);
  assert.equal(audit.publicationBoundary.unsupportedPlacementOutcomesPublished, false);
  assert.equal(audit.publicationBoundary.sourceLimitedSectionsAreVisible, true);
});

test('pack 18 is promoted into generated records and clears queue missing fields', async () => {
  const [generated, fees, programs, contacts, queue] = await Promise.all([
    readJson('data/generated/institutions/universities.json'),
    readJson('data/institutions/fees.json'),
    readJson('data/institutions/programs.json'),
    readJson('data/institutions/contacts.json'),
    readJson('data/staging/institutions/aishe-enrichment-queue.json')
  ]);

  const sourcePack = await readJson(sourceFile);
  const expectedIds = sourcePack.universities.map(record => record.id);
  const generatedById = new Map([...(generated.universities || []), ...(generated.internalOnlyUniversities || [])].map(record => [record.id, record]));

  for (const id of expectedIds) {
    assertPublicQueueFields(queue, generated, id, []);
    assert.ok(generatedById.get(id), id);
  }

  assert.ok(fees.fees.some(item => item.institutionId === 'government-medical-college-rajamahendravaram' && item.feeSource.includes('uga.pdf')));
  assert.ok(fees.fees.some(item => item.institutionId === 'government-medical-college-ramagundam' && item.feeSource.includes('Admission%20Guidlines')));
  assert.ok(fees.fees.some(item => item.institutionId === 'government-medical-college-ratlam' && item.feeSource.includes('1118.pdf')));
  assert.ok(fees.fees.some(item => item.institutionId === 'government-medical-college-siddipet' && item.feeSource.includes('UG-Admissions-2025-26')));
  assert.ok(programs.programs.some(item => item.institutionId === 'government-medical-college-satna' && item.name.includes('MBBS')));
  assert.ok(contacts.contacts.some(item => item.institutionId === 'government-medical-college-virudhunagar' && item.contact.email === 'deangmcvnr@gmail.com'));
});

function allowedHost(value) {
  return [
    'gmcrajamahendravaram.ap.gov.in',
    'gmcramagundam.in',
    'gmcramnad.tn.gov.in',
    'gmcratlam.org',
    'gmcsatna.mp.gov.in',
    'gmcsiddipet.org',
    'gmchnilgiris.ac.in',
    'gmctiruppur.tn.gov.in',
    'gmcudhampur.in',
    'gmcvirudhunagar.tn.gov.in',
    'knruhs.telangana.gov.in',
    'msmer.nmc.org.in',
    'nmc.org.in',
    'tnmedicalselection.net'
  ].includes(new URL(value).hostname.toLowerCase().replace(/^www\./, ''));
}

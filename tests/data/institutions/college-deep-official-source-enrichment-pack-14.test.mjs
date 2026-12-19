import assert from 'node:assert/strict';
import { assertPublicQueueFields } from './helpers/public-enrichment-queue.mjs';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const sourceFile = 'data/archive/institution-batches/institution-overrides-medical-colleges-batch-2013-deep-official-source-enrichment.json';
const auditFile = 'data/college-deep-official-source-enrichment-pack-14-audit.json';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('pack 14 publishes official-source government medical college details', async () => {
  const pack = await readJson(sourceFile);

  assert.equal(pack.meta?.recordCount, 10);
  assert.equal(pack.universities.length, 10);

  const records = new Map(pack.universities.map(record => [record.id, record]));
  assert.equal(records.get('government-medical-college-thrissur').officialWebsite, 'https://gmctcr.kerala.gov.in/');
  assert.equal(records.get('government-medical-college-anantnag').officialWebsite, 'https://gmcanantnag.ac.in/');
  assert.equal(records.get('government-medical-college-baramulla').officialWebsite, 'https://gmcbaramulla.ac.in/');
  assert.ok(records.get('government-medical-college-and-hospital-phulbani').programs.some(program => program.approvedIntake === '100 seats'));
  assert.ok(records.get('government-medical-college-thiruvananthapuram').placement.summary.includes('NIRF 2026'));
  assert.ok(records.get('government-medical-college-anantnag').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 37,581'));
  assert.ok(records.get('government-medical-college-ariyalur').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 18,073'));
  assert.ok(records.get('government-medical-college-badaun').admissionProfile.feeStructure.items.some(row => row.amount.includes('INR 18,000')));
  assert.ok(records.get('government-medical-college-baramati').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 1,66,100'));
  assert.ok(records.get('government-medical-college-chandrapur').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 1,52,100'));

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

test('pack 14 publishes official-source government medical college details (historical audit)', { skip: __skipIfMissing('data/college-deep-official-source-enrichment-pack-14-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.recordCount, 10);
  assert.equal(audit.sourcePolicy.thirdPartyClaimsUsed, false);
  assert.equal(audit.sourcePolicy.estimatedFeesUsed, false);
  assert.equal(audit.publicationBoundary.unsupportedPlacementOutcomesPublished, false);
  assert.equal(audit.publicationBoundary.sourceLimitedSectionsAreVisible, true);
});

test('pack 14 is promoted into generated records and clears queue missing fields', async () => {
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

  assert.ok(fees.fees.some(item => item.institutionId === 'government-medical-college-baramati' && item.feeSource.includes('ADMISSION%20PROFORMA')));
  assert.ok(fees.fees.some(item => item.institutionId === 'government-medical-college-chandrapur' && item.feeSource === 'https://gmcchandrapur.org/uploads/documents/28.pdf'));
  assert.ok(programs.programs.some(item => item.institutionId === 'government-medical-college-anantnag' && item.details?.approvedIntake?.includes('DrNB Cardiology')));
  assert.ok(programs.programs.some(item => item.institutionId === 'government-medical-college-baramulla' && item.name.includes('DNB')));
  assert.ok(contacts.contacts.some(item => item.institutionId === 'government-medical-college-chandrapur' && item.contact.email === 'admissions@gmcchandrapur.org'));
  assert.ok(scholarships.scholarships.some(item => item.institutionId === 'government-medical-college-chandrapur' && item.scholarships.some(value => value.includes('Samaj Kalyan'))));
});

function allowedHost(value) {
  return [
    'admissions.gmcanantnag.ac.in',
    'cee.kerala.gov.in',
    'gmcanantnag.ac.in',
    'gmcazamgarh.com',
    'gmcbaramati.org',
    'gmcbaramulla.ac.in',
    'gmcbadaunup.com',
    'gmcchandrapur.org',
    'gmcariyalur.tn.gov.in',
    'gmchphulbani.odisha.gov.in',
    'gmctcr.kerala.gov.in',
    'tmc.kerala.gov.in'
  ].includes(new URL(value).hostname.toLowerCase().replace(/^www\./, ''));
}

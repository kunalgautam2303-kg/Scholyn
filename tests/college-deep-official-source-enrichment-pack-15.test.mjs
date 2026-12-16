import assert from 'node:assert/strict';
import { assertPublicQueueFields } from './helpers/public-enrichment-queue.mjs';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const sourceFile = 'data/archive/institution-batches/institution-overrides-medical-colleges-batch-2014-deep-official-source-enrichment.json';
const auditFile = 'data/college-deep-official-source-enrichment-pack-15-audit.json';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('pack 15 publishes official-source government medical college details', async () => {
  const pack = await readJson(sourceFile);

  assert.equal(pack.meta?.recordCount, 10);
  assert.equal(pack.universities.length, 10);

  const records = new Map(pack.universities.map(record => [record.id, record]));
  assert.ok(records.get('government-medical-college-chittorgarh').programs.some(program => program.approvedIntake === '100 seats'));
  assert.ok(records.get('government-medical-college-dindigul').programs.some(program => program.approvedIntake === '150 seats'));
  assert.ok(records.get('government-medical-college-dungarpur').programs.some(program => program.approvedIntake === '150 seats'));
  assert.ok(records.get('government-medical-college-eluru').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 25,600'));
  assert.ok(records.get('government-medical-college-ernakulam').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 31,815'));
  assert.ok(records.get('government-medical-college-handwara').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 34,215'));
  assert.ok(records.get('government-medical-college-haridwar').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 1,71,500'));
  assert.ok(records.get('government-medical-college-idukki').scholarships.some(value => value.includes('E-Grants Scholarship')));
  assert.ok(records.get('government-medical-college-jalgaon').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 1,52,100'));
  assert.ok(records.get('government-medical-college-jayashankar-bhupalpally').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 29,000'));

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

test('pack 15 publishes official-source government medical college details (historical audit)', { skip: __skipIfMissing('data/college-deep-official-source-enrichment-pack-15-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.recordCount, 10);
  assert.equal(audit.sourcePolicy.thirdPartyClaimsUsed, false);
  assert.equal(audit.sourcePolicy.estimatedFeesUsed, false);
  assert.equal(audit.publicationBoundary.unsupportedPlacementOutcomesPublished, false);
  assert.equal(audit.publicationBoundary.sourceLimitedSectionsAreVisible, true);
});

test('pack 15 is promoted into generated records and clears queue missing fields', async () => {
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

  assert.ok(fees.fees.some(item => item.institutionId === 'government-medical-college-eluru' && item.feeSource.includes('GMC-ELURU-FEE-STRUCTURE')));
  assert.ok(fees.fees.some(item => item.institutionId === 'government-medical-college-haridwar' && item.feeSource === 'https://gmcharidwar.com/mbbs-courses-details'));
  assert.ok(fees.fees.some(item => item.institutionId === 'government-medical-college-idukki' && item.feeSource.includes('Fee%20Details%20new.pdf')));
  assert.ok(programs.programs.some(item => item.institutionId === 'government-medical-college-jalgaon' && item.name.includes('MD/MS')));
  assert.ok(contacts.contacts.some(item => item.institutionId === 'government-medical-college-dindigul' && item.contact.email === 'dean.mchdindigul@gmail.com'));
  assert.ok(scholarships.scholarships.some(item => item.institutionId === 'government-medical-college-idukki' && item.scholarships.some(value => value.includes('E-Grants'))));
});

function allowedHost(value) {
  return [
    'cmccochin.org',
    'gmcbhpl.com',
    'gmcdindigul.tn.gov.in',
    'gmceluru-ap-gov.com',
    'gmchandwara.co.in',
    'gmcharidwar.com',
    'gmci.in',
    'gmcjalgaon.org',
    'health.kerala.gov.in',
    'medicaleducation.rajasthan.gov.in',
    'msmer.nmc.org.in',
    'nmc.org.in'
  ].includes(new URL(value).hostname.toLowerCase().replace(/^www\./, ''));
}

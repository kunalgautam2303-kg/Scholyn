import assert from 'node:assert/strict';
import { assertPublicQueueFields } from './helpers/public-enrichment-queue.mjs';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const sourceFile = 'data/archive/institution-batches/institution-overrides-colleges-batch-2018-deep-official-source-enrichment.json';
const auditFile = 'data/college-deep-official-source-enrichment-pack-19-audit.json';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('pack 19 publishes official-source priority college details', async () => {
  const pack = await readJson(sourceFile);

  assert.equal(pack.meta?.recordCount, 10);
  assert.equal(pack.universities.length, 10);

  const records = new Map(pack.universities.map(record => [record.id, record]));
  assert.ok(records.get('government-medical-college-vizianagaram').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 20,00,000'));
  assert.ok(records.get('government-medical-college-wayanad').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 52,215'));
  assert.ok(records.get('gsss-school-of-architecture-for-women').sourceLimitations.some(note => /server error/i.test(note)));
  assert.ok(records.get('guwahati-college-of-architecture').placement.summary.includes('ASTU official result records'));
  assert.ok(records.get('hassan-institute-of-medical-sciences').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 65,100'));
  assert.equal(records.get('hindu-college-of-design-architecture-and-planning').contact.email, 'edu.hsasnp@gmail.com');
  assert.ok(records.get('hindusthan-school-of-architecture').programs.some(program => program.approvedIntake === '80 seats'));
  assert.ok(records.get('indira-gandhi-medical-college-shimla').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 60,000'));
  assert.ok(records.get('indubhai-parekh-school-of-architecture').placement.summary.includes('37+ students placed'));
  assert.equal(records.get('iq-city-medical-college').officialWebsite, 'https://medical.iqcity.in/');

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

test('pack 19 publishes official-source priority college details (historical audit)', { skip: __skipIfMissing('data/college-deep-official-source-enrichment-pack-19-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.recordCount, 10);
  assert.equal(audit.sourcePolicy.thirdPartyClaimsUsed, false);
  assert.equal(audit.sourcePolicy.estimatedFeesUsed, false);
  assert.equal(audit.sourcePolicy.unsupportedPlacementClaimsUsed, false);
  assert.equal(audit.sourcePolicy.sourceLimitedSectionsAreVisible, true);
  assert.equal(audit.publicationBoundary.legacyHijackedDomainAvoided, true);
});

test('pack 19 is promoted into generated records and clears queue missing fields', async () => {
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

  assert.ok(fees.fees.some(item => item.institutionId === 'government-medical-college-wayanad' && item.feeSource.includes('Fee%20structure.pdf')));
  assert.ok(fees.fees.some(item => item.institutionId === 'hassan-institute-of-medical-sciences' && item.feeSource.includes('ugneet_fees_mg.pdf')));
  assert.ok(fees.fees.some(item => item.institutionId === 'indira-gandhi-medical-college-shimla' && item.feeSource.includes('final-MBBS-BDS-prospectus-2025')));
  assert.ok(fees.fees.some(item => item.institutionId === 'iq-city-medical-college' && item.feeSource.includes('College-information-for-A.Y.-2025-2026')));
  assert.ok(programs.programs.some(item => item.institutionId === 'indubhai-parekh-school-of-architecture' && item.name.includes('B.Arch')));
  assert.ok(contacts.contacts.some(item => item.institutionId === 'hindu-college-of-design-architecture-and-planning' && item.contact.email === 'edu.hsasnp@gmail.com'));
});

function allowedHost(value) {
  return [
    'amruhp.ac.in',
    'astu.ac.in',
    'cetonline.karnataka.gov.in',
    'cms.medical.iqcity.in',
    'ecoa.in',
    'gmcwka.nmcindia.ac.in',
    'gmcwyd.in',
    'gmcvizianagaram-ap-gov.com',
    'gsss-soaw.ac.in',
    'guwarchcollege.com',
    'himshassan.karnataka.gov.in',
    'hsas.co.in',
    'hsoa.ac.in',
    'igmcshimla.edu.in',
    'ipsarajkot.org',
    'medical.iqcity.in',
    'nata.in',
    'nmc.org.in'
  ].includes(new URL(value).hostname.toLowerCase().replace(/^www\./, ''));
}

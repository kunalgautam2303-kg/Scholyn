import assert from 'node:assert/strict';
import { assertPublicQueueFields } from './helpers/public-enrichment-queue.mjs';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const sourceFile = 'data/archive/institution-batches/institution-overrides-law-colleges-batch-2012-deep-official-source-enrichment.json';
const auditFile = 'data/college-deep-official-source-enrichment-pack-13-audit.json';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('pack 13 publishes official-source government law college details', async () => {
  const pack = await readJson(sourceFile);

  assert.equal(pack.meta?.recordCount, 10);
  assert.equal(pack.universities.length, 10);

  const records = new Map(pack.universities.map(record => [record.id, record]));
  assert.equal(records.get('government-law-college-salem').officialWebsite, 'https://glcsalem.ac.in/');
  assert.equal(records.get('government-law-college-villupuram').officialWebsite, 'https://www.glcvpm.ac.in/');
  assert.equal(records.get('government-law-college-thrissur').officialWebsite, 'https://glcthrissur.com/');
  assert.ok(records.get('government-law-college-thrissur').programs.some(program => program.approvedIntake === '120 seats'));
  assert.ok(records.get('government-law-college-thrissur').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 6,615'));
  assert.ok(records.get('government-law-college-vellore').programs.some(program => program.approvedIntake === '80 seats'));
  assert.ok(records.get('government-law-college-namakkal').scholarships.some(value => value.includes('Jeeva Endowment')));
  assert.ok(records.get('government-law-college-dharmapuri').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 1,000'));
  assert.ok(records.get('government-law-college-coimbatore').facilities.some(value => value.includes('20.12 acres')));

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

test('pack 13 publishes official-source government law college details (historical audit)', { skip: __skipIfMissing('data/college-deep-official-source-enrichment-pack-13-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.recordCount, 10);
  assert.equal(audit.sourcePolicy.thirdPartyClaimsUsed, false);
  assert.equal(audit.sourcePolicy.estimatedFeesUsed, false);
  assert.equal(audit.publicationBoundary.unsupportedPlacementOutcomesPublished, false);
  assert.equal(audit.publicationBoundary.sourceLimitedSectionsAreVisible, true);
});

test('pack 13 is promoted into generated records and clears queue missing fields', async () => {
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

  assert.ok(fees.fees.some(item => item.institutionId === 'government-law-college-thrissur' && item.feeSource === 'https://glcthrissur.com/wp-content/uploads/2025/11/LLB.pdf'));
  assert.ok(programs.programs.some(item => item.institutionId === 'government-law-college-coimbatore' && item.name.includes('Taxation Laws')));
  assert.ok(programs.programs.some(item => item.institutionId === 'government-law-college-villupuram' && item.name.includes('Cyber Security Law')));
  assert.ok(contacts.contacts.some(item => item.institutionId === 'government-law-college-salem' && item.contact.email === 'glcslm@tn.gov.in'));
});

function allowedHost(value) {
  return [
    'glccbe.ac.in',
    'glccgl.ac.in',
    'glcdpi.ac.in',
    'glcmadurai.ac.in',
    'glcnamakkal.ac.in',
    'glcsalem.ac.in',
    'glcthrissur.com',
    'glctvl.ac.in',
    'glcvellore.ac.in',
    'glcvpm.ac.in',
    'tndalu.ac.in'
  ].includes(new URL(value).hostname.toLowerCase().replace(/^www\./, ''));
}

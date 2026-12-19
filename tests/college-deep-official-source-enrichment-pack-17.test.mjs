import assert from 'node:assert/strict';
import { assertPublicQueueFields } from './helpers/public-enrichment-queue.mjs';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const sourceFile = 'data/archive/institution-batches/institution-overrides-medical-colleges-batch-2016-deep-official-source-enrichment.json';
const auditFile = 'data/college-deep-official-source-enrichment-pack-17-audit.json';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('pack 17 publishes official-source government medical college details', async () => {
  const pack = await readJson(sourceFile);

  assert.equal(pack.meta?.recordCount, 10);
  assert.equal(pack.universities.length, 10);

  const records = new Map(pack.universities.map(record => [record.id, record]));
  assert.ok(records.get('government-medical-college-mahabubabad').programs.some(program => program.approvedIntake === '150 seats'));
  assert.equal(records.get('government-medical-college-mahasamund').contact.email, 'gmcmahasamund@gamil.com');
  assert.ok(records.get('government-medical-college-mancherial').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 29,000'));
  assert.ok(records.get('government-medical-college-nagapattinam').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 18,073'));
  assert.equal(records.get('government-medical-college-nagarkurnool').contact.email, 'gmc.nagarkurnool@gmail.com');
  assert.ok(records.get('government-medical-college-namakkal').programs.some(program => program.approvedIntake.includes('150 seats')));
  assert.ok(records.get('government-medical-college-nandurbar').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 1,53,100'));
  assert.ok(records.get('government-medical-college-nandyal').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 20,00,000'));
  assert.ok(records.get('government-medical-college-paderu').sourceLimitations.some(value => value.includes('site-protection HTML')));
  assert.equal(records.get('government-medical-college-pudukkottai').contact.email, 'deanpdktmc@gmail.com');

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

test('pack 17 publishes official-source government medical college details (historical audit)', { skip: __skipIfMissing('data/college-deep-official-source-enrichment-pack-17-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.recordCount, 10);
  assert.equal(audit.sourcePolicy.thirdPartyClaimsUsed, false);
  assert.equal(audit.sourcePolicy.estimatedFeesUsed, false);
  assert.equal(audit.publicationBoundary.unsupportedPlacementOutcomesPublished, false);
  assert.equal(audit.publicationBoundary.sourceLimitedSectionsAreVisible, true);
});

test('pack 17 is promoted into generated records and clears queue missing fields', async () => {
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

  assert.ok(fees.fees.some(item => item.institutionId === 'government-medical-college-mancherial' && item.feeSource.includes('Updated-I-MBBS-Fees-Structure')));
  assert.ok(fees.fees.some(item => item.institutionId === 'government-medical-college-nandurbar' && item.feeSource.includes('GMC-Nandurbar-Admission-Brochure')));
  assert.ok(fees.fees.some(item => item.institutionId === 'government-medical-college-nandyal' && item.feeSource.includes('All-India-Quota.pdf')));
  assert.ok(programs.programs.some(item => item.institutionId === 'government-medical-college-nandyal' && item.name.includes('MBBS')));
  assert.ok(contacts.contacts.some(item => item.institutionId === 'government-medical-college-paderu' && item.contact.email === 'govtmedcollegepaderu@gmail.com'));
});

function allowedHost(value) {
  return [
    'gmc.nagarkurnool.org',
    'gmcmahabubabad.org',
    'gmcmahasamund.edu.in',
    'gmcmancherial.org',
    'gmcnagai.ac.in',
    'gmcnandurbar.com',
    'gmcnandyal-ap-gov.com',
    'gmcnkl.ac.in',
    'gmcpaderu.com',
    'gmcpdkt.com',
    'knruhs.telangana.gov.in',
    'msmer.nmc.org.in',
    'nmc.org.in',
    'tnmedicalselection.net'
  ].includes(new URL(value).hostname.toLowerCase().replace(/^www\./, ''));
}

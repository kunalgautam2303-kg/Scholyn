import assert from 'node:assert/strict';
import { assertPublicQueueFields } from './helpers/public-enrichment-queue.mjs';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const sourceFile = 'data/archive/institution-batches/institution-overrides-medical-colleges-batch-2005-deep-official-source-enrichment.json';
const auditFile = 'data/college-deep-official-source-enrichment-pack-7-audit.json';
const ids = [
  'autonomous-state-medical-college-gonda',
  'autonomous-state-medical-college-hardoi',
  'autonomous-state-medical-college-kaushambi',
  'autonomous-state-medical-college-kushinagar',
  'autonomous-state-medical-college-lakhimpur-kheri',
  'autonomous-state-medical-college-pilibhit'
];

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('UP ASMC medical pack publishes official-source medical fields only', async () => {
  const document = await readJson(sourceFile);
  assert.equal(document.meta?.recordCount, ids.length);
  assert.deepEqual(document.universities.map(record => record.id).sort(), [...ids].sort());

  const byId = new Map(document.universities.map(record => [record.id, record]));
  for (const id of ids) {
    const record = byId.get(id);
    assert.equal(record.reviewStatus, 'official-source-enriched', id);
    assert.equal(record.officialWebsiteVerificationStatus, 'verified', id);
    assert.ok(record.programs.some(program => program.name.includes('MBBS')), id);
    assert.ok(record.admissionProcess.includes('official'), id);
    assert.ok(record.facilities.length > 0, id);
    assert.ok(record.contact?.address || record.contact?.email, id);
    assert.ok(record.placement.summary.includes('No current official placement report'), id);
    assert.ok(record.officialLinks.every(link => allowedHost(link.url)), id);
    assert.equal(JSON.stringify(record).toLowerCase().includes('highestpackage'), false, id);
  }

  assert.ok(byId.get('autonomous-state-medical-college-gonda').admissionProfile.feeStructure.items.some(item => item.amount === 'INR 36,000'));
  assert.ok(byId.get('autonomous-state-medical-college-hardoi').admissionProfile.feeStructure.items.some(item => item.amount === 'INR 27,000'));
  assert.ok(byId.get('autonomous-state-medical-college-kushinagar').admissionProfile.feeStructure.items.some(item => item.program.includes('State quota OBC') && item.amount === 'INR 27,000'));
  assert.ok(byId.get('autonomous-state-medical-college-lakhimpur-kheri').admissionProfile.feeStructure.items.some(item => item.program.includes('Student welfare') && item.amount === 'INR 4,800'));
  assert.equal(byId.get('autonomous-state-medical-college-pilibhit').feeSource, undefined);
  assert.ok(byId.get('autonomous-state-medical-college-pilibhit').sourceLimitations.some(note => note.includes('homepage anchor')));
});

test('UP ASMC medical pack publishes official-source medical fields only (historical audit)', { skip: __skipIfMissing('data/college-deep-official-source-enrichment-pack-7-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.sourcePolicy.thirdPartyClaimsUsed, false);
  assert.equal(audit.publicationBoundary.placementOutcomesPublished, false);
});

test('UP ASMC medical pack is promoted into canonical generated domain records', async () => {
  const [generated, fees, contacts, hostels, queue] = await Promise.all([
    readJson('data/generated/institutions/universities.json'),
    readJson('data/institutions/fees.json'),
    readJson('data/institutions/contacts.json'),
    readJson('data/institutions/hostels.json'),
    readJson('data/staging/institutions/aishe-enrichment-queue.json')
  ]);
  const generatedById = new Map([...(generated.universities || []), ...(generated.internalOnlyUniversities || [])].map(record => [record.id, record]));
  for (const id of ids) {
    const record = generatedById.get(id);
    assert.equal(record?.reviewStatus, 'official-source-enriched', id);
    assert.ok(record?.programs?.some(program => program.name.includes('MBBS')), id);
    assert.ok(contacts.contacts.some(item => item.institutionId === id), id);
  }

  for (const id of ids.filter(value => value !== 'autonomous-state-medical-college-hardoi')) {
    assert.ok(hostels.hostels.some(item => item.institutionId === id), id);
  }

  assert.ok(fees.fees.some(item => item.institutionId === 'autonomous-state-medical-college-lakhimpur-kheri' && item.feeSource.includes('Fees-Structure-MBBS')));
  assert.ok(fees.fees.some(item => item.institutionId === 'autonomous-state-medical-college-kaushambi' && item.feeSource === 'https://asmckaushambi.in/fee-structure/'));

  assertPublicQueueFields(queue, generated, 'C-73180', ['scholarships']);
  assertPublicQueueFields(queue, generated, 'C-73061', ['scholarships']);
  assertPublicQueueFields(queue, generated, 'C-73387', ['scholarships']);
});

function allowedHost(value) {
  const host = new URL(value).hostname.toLowerCase().replace(/^www\./, '');
  return [
    'asmcgonda.org',
    'asmchardoi.org',
    'asmckaushambi.in',
    'asmckushinagar.in',
    'asmclakhimpurkheri.in',
    'asmcpilibhit.com',
    'dashboard.aishe.gov.in'
  ].includes(host);
}

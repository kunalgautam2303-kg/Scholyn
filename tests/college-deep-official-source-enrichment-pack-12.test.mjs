import assert from 'node:assert/strict';
import { assertPublicQueueFields } from './helpers/public-enrichment-queue.mjs';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const sourceFile = 'data/archive/institution-batches/institution-overrides-colleges-batch-2011-deep-official-source-enrichment.json';
const auditFile = 'data/college-deep-official-source-enrichment-pack-12-audit.json';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('pack 12 publishes official-source details and visible source-limited sections', async () => {
  const pack = await readJson(sourceFile);

  assert.equal(pack.meta?.recordCount, 10);
  assert.equal(pack.universities.length, 10);

  const records = new Map(pack.universities.map(record => [record.id, record]));
  assert.ok(records.get('ganga-institute-of-architecture-and-town-planning').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 91,800'));
  assert.ok(records.get('gateway-college-of-architecture-and-design').scholarships.some(value => value.includes('INR 68,000')));
  assert.ok(records.get('global-institute-of-architecture').programs.some(program => program.name.includes('Will be added')));
  assert.ok(records.get('gmers-medical-college-porbandar').sourceLimitations.some(value => value.includes('Web Page Blocked')));
  assert.ok(records.get('gmers-medical-college-valsad').admissionProfile.feeStructure.items.some(row => row.amount === 'USD 25,000'));
  assert.ok(records.get('gndec-school-of-architecture').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 1,450'));
  assert.ok(records.get('gouri-devi-institute-of-medical-sciences-and-hospital').programs.some(program => program.approvedIntake === '200 seats'));

  for (const record of pack.universities) {
    assert.equal(record.reviewStatus, 'official-source-enriched');
    assert.ok(record.programs?.length, record.id);
    assert.ok(record.admissionProcess, record.id);
    assert.ok(record.feeSource, record.id);
    assert.ok(record.scholarships?.length, record.id);
    assert.ok(record.facilities?.length, record.id);
    assert.ok(record.placement?.summary, record.id);
    assert.ok(record.contact, record.id);
    assert.ok(record.officialLinks.every(link => allowedHost(link.url)), record.id);
  }
});

test('pack 12 publishes official-source details and visible source-limited sections (historical audit)', { skip: __skipIfMissing('data/college-deep-official-source-enrichment-pack-12-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.recordCount, 10);
  assert.equal(audit.sourcePolicy.thirdPartyClaimsUsed, false);
  assert.equal(audit.sourcePolicy.estimatedFeesUsed, false);
  assert.equal(audit.publicationBoundary.unsupportedPlacementOutcomesPublished, false);
  assert.equal(audit.publicationBoundary.sourceLimitedSectionsAreVisible, true);
});

test('pack 12 is promoted into generated records and clears queue missing fields', async () => {
  const [generated, fees, scholarships, facilities, contacts, queue] = await Promise.all([
    readJson('data/generated/institutions/universities.json'),
    readJson('data/institutions/fees.json'),
    readJson('data/institutions/scholarships.json'),
    readJson('data/institutions/facilities.json'),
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

  const ganga = generatedById.get('ganga-institute-of-architecture-and-town-planning');
  const valsad = generatedById.get('gmers-medical-college-valsad');
  const gndec = generatedById.get('gndec-school-of-architecture');
  const gimsh = generatedById.get('gouri-devi-institute-of-medical-sciences-and-hospital');

  assert.ok(ganga.programs.some(program => program.name.includes('Master of Planning')));
  assert.ok(valsad.admissionProfile.feeStructure.items.some(row => row.amount === 'INR 3,75,000'));
  assert.ok(gndec.scholarships.some(value => value.includes('Post Matric Scholarship')));
  assert.ok(gimsh.admissionProfile.feeStructure.items.some(row => row.amount === 'INR 10,94,000'));

  assert.ok(fees.fees.some(item => item.institutionId === valsad.id && item.feeSource === 'https://www.gmersmcvalsad.com/Files/FeesStructureMBBS-MD-MS.pdf'));
  assert.ok(scholarships.scholarships.some(item => item.institutionId === gimsh.id && item.scholarships.some(value => value.includes('GIMSH Merit Scholarship'))));
  assert.ok(facilities.facilities.some(item => item.institutionId === gndec.id && item.facilities.some(value => value.includes('97,586 volumes'))));
  assert.ok(contacts.contacts.some(item => item.institutionId === ganga.id && item.contact.email === 'admissions@architectureganga.com'));
});

function allowedHost(value) {
  return [
    'architectureganga.com',
    'dashboard.aishe.gov.in',
    'gateway.edu.in',
    'gia.org.in',
    'gimsh.in',
    'gmersmedicalcollegehimmatnagar.com',
    'gmersmcvalsad.com',
    'gmersmorbi.com',
    'gmersporbandar.com',
    'gmersrajpipla.com',
    'gndec.ac.in',
    'library.gndec.ac.in'
  ].includes(new URL(value).hostname.toLowerCase().replace(/^www\./, ''));
}

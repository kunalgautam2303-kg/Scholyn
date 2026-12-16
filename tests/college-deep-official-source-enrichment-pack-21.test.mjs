import assert from 'node:assert/strict';
import { assertPublicQueueFields } from './helpers/public-enrichment-queue.mjs';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const sourceFile = 'data/archive/institution-batches/institution-overrides-architecture-and-medical-colleges-batch-2020-deep-official-source-enrichment.json';
const auditFile = 'data/college-deep-official-source-enrichment-pack-21-audit.json';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('pack 21 publishes official-source priority college details', async () => {
  const pack = await readJson(sourceFile);

  assert.equal(pack.meta?.recordCount, 10);
  assert.equal(pack.universities.length, 10);

  const records = new Map(pack.universities.map(record => [record.id, record]));
  assert.equal(records.get('kmct-college-of-architecture-manassery').programs[0].approvedIntake, '40 seats');
  assert.ok(records.get('kmct-college-of-architecture-manassery').admissionProfile.feeStructure.items.some(row => row.amount === 'Up to INR 1,37,500'));
  assert.equal(records.get('kmea-college-of-architecture').officialWebsite, 'https://www.kmeaarchitecturecollege.ac.in/');
  assert.ok(records.get('kmea-college-of-architecture').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 2,20,000'));
  assert.ok(records.get('kodagu-institute-of-medical-sciences').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 64,350'));
  assert.equal(records.get('lady-hardinge-medical-college').officialWebsite, 'https://lhmc-hosp.gov.in/');
  assert.ok(records.get('lady-hardinge-medical-college').programs.some(program => program.approvedIntake === '200 seats'));
  assert.ok(records.get('lady-hardinge-medical-college').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 1,655'));
  assert.equal(records.get('autonomous-state-medical-college-mirzapur').programs[0].approvedIntake, '100 seats');
  assert.equal(records.get('maharani-laxmi-bai-medical-college-jhansi').officialWebsite, 'https://mlbmcj.edu.in/');
  assert.ok(records.get('maharani-laxmi-bai-medical-college-jhansi').programs.some(program => program.name === 'MD/MS postgraduate medical courses'));
  assert.ok(records.get('mahatma-vidur-autonomous-state-medical-college-bijnor').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 39,600'));
  assert.equal(records.get('mandya-institute-of-medical-sciences').officialWebsite, 'https://mims.karnataka.gov.in/');
  assert.ok(records.get('mandya-institute-of-medical-sciences').programs.some(program => program.approvedIntake === '98 seats'));
  assert.ok(records.get('mandya-institute-of-medical-sciences').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 64,350'));
  assert.equal(records.get('mangalam-school-of-architecture-and-planning').programs[0].approvedIntake, '60 seats');
  assert.equal(records.get('mangalam-school-of-architecture-and-planning').contact.email, 'masap@mangalam.in');
  assert.equal(records.get('manipal-school-of-architecture-and-planning').programs[0].approvedIntake, '160 seats');
  assert.ok(records.get('manipal-school-of-architecture-and-planning').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 21,95,000'));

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

test('pack 21 publishes official-source priority college details (historical audit)', { skip: __skipIfMissing('data/college-deep-official-source-enrichment-pack-21-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.recordCount, 10);
  assert.equal(audit.sourcePolicy.thirdPartyClaimsUsed, false);
  assert.equal(audit.sourcePolicy.estimatedFeesUsed, false);
  assert.equal(audit.sourcePolicy.unsupportedPlacementClaimsUsed, false);
  assert.equal(audit.sourcePolicy.sourceLimitedSectionsAreVisible, true);
  assert.equal(audit.sourcePolicy.hiddenOfficialFeePdfPromoted, true);
  assert.equal(audit.publicationBoundary.legacyHijackedDomainAvoided, true);
  assert.equal(audit.publicationBoundary.oldGeneratedDomainsCorrected, true);
});

test('pack 21 is promoted into generated records and clears queue missing fields', async () => {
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

  assert.equal(generatedById.get('lady-hardinge-medical-college').officialWebsite, 'https://lhmc-hosp.gov.in/');
  assert.equal(generatedById.get('maharani-laxmi-bai-medical-college-jhansi').officialWebsite, 'https://mlbmcj.edu.in/');
  assert.equal(generatedById.get('mandya-institute-of-medical-sciences').officialWebsite, 'https://mims.karnataka.gov.in/');
  assert.ok(fees.fees.some(item => item.institutionId === 'kmea-college-of-architecture' && item.feeSource.includes('kmeaarchitecturecollege.ac.in/admission')));
  assert.ok(fees.fees.some(item => item.institutionId === 'kodagu-institute-of-medical-sciences' && item.feeSource.includes('UGNEET_FEES_MED_MBBS')));
  assert.ok(fees.fees.some(item => item.institutionId === 'mahatma-vidur-autonomous-state-medical-college-bijnor' && item.feeSource.includes('Fee_Details.pdf')));
  assert.ok(fees.fees.some(item => item.institutionId === 'mandya-institute-of-medical-sciences' && item.feeSource.includes('UGNEET_FEES_MED_MBBS')));
  assert.ok(fees.fees.some(item => item.institutionId === 'manipal-school-of-architecture-and-planning' && item.feeSource.includes('mahe-general-category-fees-2025.pdf')));
  assert.ok(programs.programs.some(item => item.institutionId === 'maharani-laxmi-bai-medical-college-jhansi' && item.name === 'MD/MS postgraduate medical courses'));
  assert.ok(programs.programs.some(item => item.institutionId === 'mandya-institute-of-medical-sciences' && item.name === 'MD/MS postgraduate medical courses'));
  assert.ok(contacts.contacts.some(item => item.institutionId === 'mangalam-school-of-architecture-and-planning' && item.contact.email === 'masap@mangalam.in'));
});

function allowedHost(value) {
  return [
    'abvmuup.edu.in',
    'cetonline.karnataka.gov.in',
    'ecoa.in',
    'fmsc.ac.in',
    'kimskodagu.karnataka.gov.in',
    'kmctarchitecturecollege.org',
    'kmeaarchitecturecollege.ac.in',
    'lhmc-hosp.gov.in',
    'manipal.edu',
    'masap.in',
    'mims.karnataka.gov.in',
    'mlbmcj.edu.in',
    'mvasmc.edu.in',
    'mvasmcbijnor.org'
  ].includes(new URL(value).hostname.toLowerCase().replace(/^www\./, ''));
}

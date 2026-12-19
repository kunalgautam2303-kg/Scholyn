import assert from 'node:assert/strict';
import { assertPublicQueueFields } from './helpers/public-enrichment-queue.mjs';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const sourceFile = 'data/archive/institution-batches/institution-overrides-colleges-batch-2010-deep-official-source-enrichment.json';
const auditFile = 'data/college-deep-official-source-enrichment-pack-11-audit.json';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('pack 11 publishes official-source college details with source-limited boundaries', async () => {
  const pack = await readJson(sourceFile);

  assert.equal(pack.meta?.recordCount, 10);
  assert.equal(pack.universities.length, 10);

  const records = new Map(pack.universities.map(record => [record.id, record]));
  assert.ok(records.get('dr-kiran-c-patel-medical-college-and-research-institute').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 26,00,000'));
  assert.ok(records.get('dr-kns-memorial-institute-of-medical-sciences').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 20,30,961'));
  assert.ok(records.get('erode-college-of-law').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 2,000'));
  assert.ok(records.get('fddi-patna').programs.some(program => program.name.includes('BBA') && program.approvedIntake.includes('30')));
  assert.ok(records.get('fddi-rohtak').scholarships.some(value => value.includes('SC Scholarship')));
  assert.ok(records.get('gandhi-medical-college-bhopal').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 1,00,000'));
  assert.ok(records.get('gandhi-medical-college-secunderabad').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 29,000'));

  const rgmch = records.get('dr-radhakrishnan-government-medical-college-hamirpur');
  assert.ok(rgmch.sourceLimitations.some(value => value.includes('JavaScript/AES')));
  assert.equal(rgmch.programs, undefined);
  assert.ok(rgmch.fieldNotes.fees.includes('not estimated'));

  for (const record of pack.universities) {
    assert.equal(record.reviewStatus, 'official-source-enriched');
    assert.ok(record.officialLinks.every(link => allowedHost(link.url)), record.id);
  }
});

test('pack 11 publishes official-source college details with source-limited boundaries (historical audit)', { skip: __skipIfMissing('data/college-deep-official-source-enrichment-pack-11-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.recordCount, 10);
  assert.equal(audit.sourcePolicy.thirdPartyClaimsUsed, false);
  assert.equal(audit.publicationBoundary.unsupportedFeesPublished, false);
  assert.equal(audit.publicationBoundary.unsupportedPlacementOutcomesPublished, false);
});

test('pack 11 is promoted into generated records and clears only supported queue rows', async () => {
  const [generated, fees, scholarships, facilities, contacts, queue] = await Promise.all([
    readJson('data/generated/institutions/universities.json'),
    readJson('data/institutions/fees.json'),
    readJson('data/institutions/scholarships.json'),
    readJson('data/institutions/facilities.json'),
    readJson('data/institutions/contacts.json'),
    readJson('data/staging/institutions/aishe-enrichment-queue.json')
  ]);

  const generatedById = new Map([...(generated.universities || []), ...(generated.internalOnlyUniversities || [])].map(record => [record.id, record]));
  const missingById = new Map(queue.matched.map(item => [item.curatedId, item.missingFields]));

  assertPublicQueueFields(queue, generated, 'dr-kiran-c-patel-medical-college-and-research-institute', []);
  assertPublicQueueFields(queue, generated, 'dr-kns-memorial-institute-of-medical-sciences', []);
  assertPublicQueueFields(queue, generated, 'erode-college-of-law', []);
  assertPublicQueueFields(queue, generated, 'fddi-chhindwara', []);
  assertPublicQueueFields(queue, generated, 'fddi-guna', []);
  assertPublicQueueFields(queue, generated, 'fddi-patna', []);
  assertPublicQueueFields(queue, generated, 'fddi-rohtak', []);
  assertPublicQueueFields(queue, generated, 'gandhi-medical-college-bhopal', []);
  assertPublicQueueFields(queue, generated, 'gandhi-medical-college-secunderabad', []);
  assert.deepEqual(missingById.get('dr-radhakrishnan-government-medical-college-hamirpur'), [
    'admissionProcess',
    'officialAdmissionsLink',
    'scholarships',
    'facilities',
    'contactOrLocationDetails'
  ]);

  const kmcri = generatedById.get('dr-kiran-c-patel-medical-college-and-research-institute');
  const mims = generatedById.get('dr-kns-memorial-institute-of-medical-sciences');
  const erode = generatedById.get('erode-college-of-law');
  const fddiPatna = generatedById.get('fddi-patna');
  const gmcBhopal = generatedById.get('gandhi-medical-college-bhopal');
  const gmcSecunderabad = generatedById.get('gandhi-medical-college-secunderabad');

  assert.ok(kmcri.admissionProfile.feeStructure.items.some(row => row.amount === 'INR 9,50,000'));
  assert.ok(mims.programs.some(program => program.name.includes('MBBS')));
  assert.ok(erode.facilities.some(value => value.includes('moot court')));
  assert.ok(fddiPatna.admissionProfile.feeStructure.items.some(row => row.amount === 'INR 95,600'));
  assert.ok(gmcBhopal.hostel.some(value => value.includes('8 hostels')));
  assert.ok(gmcSecunderabad.admissionProfile.feeStructure.items.some(row => row.amount === 'INR 12,000'));

  assert.ok(fees.fees.some(item => item.institutionId === fddiPatna.id && item.feeSource === 'https://fddiindia.com/fees-structure'));
  assert.ok(scholarships.scholarships.some(item => item.institutionId === fddiPatna.id && item.scholarships.some(value => value.includes('Bihar Student Credit Card'))));
  assert.ok(facilities.facilities.some(item => item.institutionId === gmcBhopal.id && item.facilities.some(value => value.includes('5-floor library'))));
  assert.ok(contacts.contacts.some(item => item.institutionId === kmcri.id && item.contact.email === 'adm@bharuchmedical.org'));
});

function allowedHost(value) {
  return [
    'admissions.fddiindia.com',
    'bodhisatvauniversity.com',
    'dashboard.aishe.gov.in',
    'erodecollegeoflaw.com',
    'fddiindia.com',
    'gmcsecunderabad.org',
    'gmcbhopal.net',
    'kmcri.ac.in',
    'knruhs.telangana.gov.in',
    'rgmchamirpur.org'
  ].includes(new URL(value).hostname.toLowerCase().replace(/^www\./, ''));
}

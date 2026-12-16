import assert from 'node:assert/strict';
import { assertPublicQueueFields } from './helpers/public-enrichment-queue.mjs';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const sourceFile = 'data/archive/institution-batches/institution-overrides-colleges-batch-2019-deep-official-source-enrichment.json';
const auditFile = 'data/college-deep-official-source-enrichment-pack-20-audit.json';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('pack 20 publishes official-source priority college details', async () => {
  const pack = await readJson(sourceFile);

  assert.equal(pack.meta?.recordCount, 10);
  assert.equal(pack.universities.length, 10);

  const records = new Map(pack.universities.map(record => [record.id, record]));
  assert.ok(records.get('jalpaiguri-government-medical-college-and-hospital').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 6,550'));
  assert.ok(records.get('jhargram-government-medical-college-and-hospital').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 8,000'));
  assert.ok(records.get('jogesh-chandra-chaudhuri-law-college').programs.some(program => program.name === 'LL.M.'));
  assert.ok(records.get('jogesh-chandra-chaudhuri-law-college').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 7,030'));
  assert.ok(records.get('k-s-school-of-architecture').placement.summary.includes('100% placements'));
  assert.ok(records.get('kakatiya-medical-college-warangal').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 10,000'));
  assert.ok(records.get('kasturba-medical-college-mangalore').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 70,88,500'));
  assert.equal(records.get('kasturba-medical-college-manipal').contact.email, 'dean.kmc@manipal.edu');
  assert.ok(records.get('kmc-college-of-law').programs.some(program => program.name === 'B.A. LL.B.'));
  assert.ok(records.get('kmc-college-of-law').programs.some(program => program.name === 'LL.B.'));
  assert.ok(records.get('kmc-medical-college-and-hospital-maharajganj').admissionProfile.feeStructure.items.some(row => row.amount === 'INR 13,05,825'));
  assert.equal(records.get('kmct-college-of-architecture-kallanthode').programs[0].approvedIntake, '40 seats');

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

test('pack 20 publishes official-source priority college details (historical audit)', { skip: __skipIfMissing('data/college-deep-official-source-enrichment-pack-20-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.recordCount, 10);
  assert.equal(audit.sourcePolicy.thirdPartyClaimsUsed, false);
  assert.equal(audit.sourcePolicy.estimatedFeesUsed, false);
  assert.equal(audit.sourcePolicy.unsupportedPlacementClaimsUsed, false);
  assert.equal(audit.sourcePolicy.sourceLimitedSectionsAreVisible, true);
  assert.equal(audit.sourcePolicy.visualReviewUsedForScannedOfficialPdfs, true);
  assert.equal(audit.publicationBoundary.sharedInitialsDomainsSeparated, true);
});

test('pack 20 is promoted into generated records and clears queue missing fields', async () => {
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

  assert.ok(fees.fees.some(item => item.institutionId === 'jalpaiguri-government-medical-college-and-hospital' && item.feeSource.includes('nmc-student-2024-25.pdf')));
  assert.ok(fees.fees.some(item => item.institutionId === 'kakatiya-medical-college-warangal' && item.feeSource.includes('KNRUHS%20-%20MBBS%20ADMISSIONS')));
  assert.ok(fees.fees.some(item => item.institutionId === 'kasturba-medical-college-mangalore' && item.feeSource.includes('mahe-general-category-fees-2025.pdf')));
  assert.ok(fees.fees.some(item => item.institutionId === 'kasturba-medical-college-manipal' && item.feeSource.includes('mahe-general-category-fees-2025.pdf')));
  assert.ok(fees.fees.some(item => item.institutionId === 'kmc-medical-college-and-hospital-maharajganj' && item.feeSource.includes('feestructure.pdf')));
  assert.ok(programs.programs.some(item => item.institutionId === 'kmct-college-of-architecture-kallanthode' && item.name.includes('B.Arch')));
  assert.ok(contacts.contacts.some(item => item.institutionId === 'kasturba-medical-college-manipal' && item.contact.email === 'dean.kmc@manipal.edu'));
  assert.ok(contacts.contacts.some(item => item.institutionId === 'kmc-college-of-law' && item.contact.phone.includes('99433')));
});

function allowedHost(value) {
  return [
    'ecoa.in',
    'jcclawcollege.in',
    'jgmch.ac.in',
    'jgmch.edu.in',
    'kmclawcollege.edu.in',
    'kmcmedicalcollege.com',
    'kmct.edu.in',
    'kmcwgl.com',
    'knruhs.telangana.gov.in',
    'ksgi.edu.in',
    'kssa.edu.in',
    'manipal.edu',
    'vtu.ac.in'
  ].includes(new URL(value).hostname.toLowerCase().replace(/^www\./, ''));
}

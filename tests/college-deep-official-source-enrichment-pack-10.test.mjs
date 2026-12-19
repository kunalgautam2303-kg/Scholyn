import assert from 'node:assert/strict';
import { assertPublicQueueFields } from './helpers/public-enrichment-queue.mjs';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const medicalSourceFile = 'data/archive/institution-batches/institution-overrides-medical-colleges-batch-2009-deep-official-source-enrichment.json';
const architectureSourceFile = 'data/archive/institution-batches/institution-overrides-architecture-colleges-batch-2009-deep-official-source-enrichment.json';
const auditFile = 'data/college-deep-official-source-enrichment-pack-10-audit.json';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('pack 10 publishes official-source medical and architecture fee details only', async () => {
  const [medical, architecture] = await Promise.all([
    readJson(medicalSourceFile),
    readJson(architectureSourceFile)
  ]);

  assert.equal(medical.meta?.recordCount, 5);
  assert.equal(architecture.meta?.recordCount, 3);

  const records = [...medical.universities, ...architecture.universities];
  assert.equal(records.length, 8);
  assert.ok(records.every(record => record.reviewStatus === 'official-source-enriched'));
  assert.ok(records.every(record => record.officialLinks.every(link => allowedHost(link.url))));

  const byId = new Map(records.map(record => [record.id, record]));
  assert.ok(byId.get('chamarajanagar-institute-of-medical-sciences').admissionProfile.feeStructure.items.some(item => item.amount === 'INR 82,000'));
  assert.ok(byId.get('chamarajanagar-institute-of-medical-sciences').hostel.some(value => value.includes('subject to availability')));

  assert.ok(byId.get('diamond-harbour-government-medical-college-and-hospital').admissionProfile.feeStructure.items.some(item => item.program.includes('MBBS') && item.amount === 'INR 11,350'));
  assert.ok(byId.get('diamond-harbour-government-medical-college-and-hospital').admissionProfile.feeStructure.items.some(item => item.program === 'DNB' && item.amount === 'INR 1,25,000'));

  assert.ok(byId.get('diphu-medical-college').admissionProfile.feeStructure.items.some(item => item.amount === 'INR 20,600'));
  assert.ok(byId.get('diphu-medical-college').admissionProfile.feeStructure.items.some(item => item.amount === 'INR 47,500'));

  assert.ok(byId.get('dr-br-ambedkar-state-institute-of-medical-sciences-mohali').admissionProfile.feeStructure.items.some(item => item.amount === 'INR 1,92,000'));
  assert.ok(byId.get('dr-br-ambedkar-state-institute-of-medical-sciences-mohali').admissionProfile.feeStructure.items.some(item => item.amount === 'USD 1,10,000'));

  const ctiap = byId.get('ct-institute-of-architecture-and-planning');
  assert.ok(ctiap.programs[0].eligibility.includes('NATA'));
  assert.ok(ctiap.scholarships.some(value => value.includes('CTSET')));

  const diap = byId.get('delhi-institute-of-architecture-and-planning');
  assert.equal(diap.programs.length, 2);
  assert.equal(diap.feeSource, undefined);
  assert.ok(diap.sourceLimitations.some(value => value.includes('generic B.Plan fee')));

  const dbsa = byId.get('dev-bhoomi-school-of-architecture');
  assert.ok(dbsa.admissionProfile.feeStructure.items.some(item => item.amount === 'INR 82,500'));
  assert.ok(dbsa.scholarships.some(value => value.includes('50%')));
  assert.ok(dbsa.hostel.some(value => value.includes('yearly basis')));
});

test('pack 10 publishes official-source medical and architecture fee details only (historical audit)', { skip: __skipIfMissing('data/college-deep-official-source-enrichment-pack-10-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.recordCount, 8);
  assert.equal(audit.sourcePolicy.thirdPartyClaimsUsed, false);
  assert.equal(audit.publicationBoundary.placementOutcomesPublished, false);
  assert.equal(audit.sourcePolicy.scannedOfficialPdfsRenderedBeforeNumericFeesPublished, true);
  const inputs = await Promise.all([medicalSourceFile, architectureSourceFile].map(readJson));
  const records = inputs.flatMap(input => input.universities);
  assert.equal(records.length, audit.recordCount);
});

test('pack 10 is promoted into canonical generated domain records', async () => {
  const [generated, programs, fees, scholarships, facilities, contacts, queue] = await Promise.all([
    readJson('data/generated/institutions/universities.json'),
    readJson('data/institutions/programs.json'),
    readJson('data/institutions/fees.json'),
    readJson('data/institutions/scholarships.json'),
    readJson('data/institutions/facilities.json'),
    readJson('data/institutions/contacts.json'),
    readJson('data/staging/institutions/aishe-enrichment-queue.json')
  ]);

  const generatedById = new Map([...(generated.universities || []), ...(generated.internalOnlyUniversities || [])].map(record => [record.id, record]));
  const cims = generatedById.get('chamarajanagar-institute-of-medical-sciences');
  const diphu = generatedById.get('diphu-medical-college');
  const ctiap = generatedById.get('ct-institute-of-architecture-and-planning');
  const dbsa = generatedById.get('dev-bhoomi-school-of-architecture');

  assert.ok(cims?.programs?.some(program => program.name.includes('MBBS')));
  assert.ok(fees.fees.some(item => item.institutionId === cims.id && item.feeSource.includes('UGAdmissionBrochure-2025-26')));
  assert.ok(contacts.contacts.some(item => item.institutionId === cims.id && item.contact.email === 'directorcimscrnagara@gmail.com'));

  assert.ok(diphu?.programs?.some(program => program.name.includes('MBBS')));
  assert.ok(diphu.admissionProfile.feeStructure.items.some(row => row.amount === 'INR 47,500'));

  assert.ok(ctiap?.programs?.some(program => program.name.includes('B.Arch')));
  assert.ok(programs.programs.some(item => item.institutionId === ctiap.id && item.details?.eligibility?.includes('NATA')));
  assert.ok(scholarships.scholarships.some(item => item.institutionId === ctiap.id && item.scholarships.some(value => value.includes('CTSET'))));

  assert.ok(dbsa?.programs?.some(program => program.name.includes('B.Arch')));
  assert.ok(dbsa.admissionProfile.feeStructure.items.some(row => row.amount === 'INR 82,500'));
  assert.ok(facilities.facilities.some(item => item.institutionId === dbsa.id && item.facilities.some(value => value.includes('building material lab'))));

  assertPublicQueueFields(queue, generated, 'C-58011', []);
  assertPublicQueueFields(queue, generated, 'C-63918', []);
  assertPublicQueueFields(queue, generated, 'C-52112', []);
  assertPublicQueueFields(queue, generated, 'C-56420', []);
  assertPublicQueueFields(queue, generated, 'C-58074', []);
});

function allowedHost(value) {
  return [
    'aimsmohali.punjab.gov.in',
    'apply.dbuu.ac.in',
    'cimscrnagara.karnataka.gov.in',
    'dbsa.in',
    'dbuu.ac.in',
    'dhgmc.edu.in',
    'diap.in',
    'diphumch.assam.gov.in',
    'dmgmch.edu.in',
    'ssp.karnataka.gov.in',
    'shahpur.ctgroup.in'
  ].includes(new URL(value).hostname.toLowerCase().replace(/^www\./, ''));
}

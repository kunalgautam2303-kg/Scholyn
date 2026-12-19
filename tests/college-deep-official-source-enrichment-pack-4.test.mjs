import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const sourceFile = 'data/archive/institution-batches/institution-overrides-medical-colleges-batch-2003-deep-official-source-enrichment.json';
const auditFile = 'data/college-deep-official-source-enrichment-pack-4-audit.json';
const institutionId = 'agartala-government-medical-college';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('AGMC pack uses current official AGMC sources and preserves dead-domain boundary', async () => {
  const document = await readJson(sourceFile);
  const [record] = document.universities;
  const serialized = JSON.stringify(record).toLowerCase();

  assert.equal(document.meta?.recordCount, 1);
  assert.equal(record.id, institutionId);
  assert.equal(record.reviewStatus, 'official-source-enriched');
  assert.equal(record.officialWebsiteVerificationStatus, 'verified');
  assert.equal(host(record.officialWebsite), 'agmc.ac.in');
  assert.equal(host(record.admissionsWebsite), 'agmc.ac.in');
  assert.equal(host(record.feeSource), 'agmc.ac.in');
  assert.ok(record.summary.includes('agmc.nic.in domain did not resolve'));
  assert.ok(record.sourceLimitations.some(note => note.includes('agmc.nic.in')));
  assert.ok(record.officialLinks.every(link => ['agmc.ac.in', 'dashboard.aishe.gov.in'].includes(host(link.url))));

  for (const blocked of ['averagepackage', 'highestpackage', 'placementrate', 'recruiters', 'ranking position']) {
    assert.equal(serialized.includes(blocked), false, `${blocked} must remain absent`);
  }
});

test('AGMC pack uses current official AGMC sources and preserves dead-domain boundary (historical audit)', { skip: __skipIfMissing('data/college-deep-official-source-enrichment-pack-4-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.sourcePolicy.deadAisheDomainUsedForClaims, false);
  assert.equal(audit.sourcePolicy.thirdPartyClaimsUsed, false);
});

test('AGMC pack publishes official programmes, fees, concession, recognition and contact', async () => {
  const { universities: [record] } = await readJson(sourceFile);

  assert.ok(record.programs.some(program => program.name.includes('MBBS')));
  assert.ok(record.programs.some(program => program.name === 'Doctor of Medicine (MD)' && program.specializations.includes('Pediatrics')));
  assert.ok(record.programs.some(program => program.name === 'Master of Surgery (MS)' && program.specializations.includes('General Surgery')));
  assert.ok(record.admissionProcess.includes('UG admission documents for Academic year 2025'));
  assert.ok(record.admissionProcess.includes('PG admission documents for Academic year 2025'));
  assert.ok(record.admissionProfile.feeStructure.items.some(item => item.program.includes('MBBS') && item.amount === 'INR 1,15,500'));
  assert.ok(record.admissionProfile.feeStructure.items.some(item => item.program.includes('Postgraduate course first year') && item.amount === 'INR 2,00,000'));
  assert.ok(record.scholarships.some(value => value.includes('25% concession')));
  assert.ok(record.accreditation.some(value => value.includes('MBBS Recognition')));
  assert.ok(record.accreditation.some(value => value.includes('PG Recognition')));
  assert.ok(record.facilities.some(value => /clinical skills labs/i.test(value)));
  assert.ok(record.facilities.some(value => /libraries/i.test(value)));
  assert.ok(record.hostel.some(value => /Hostel Rules/i.test(value)));
  assert.equal(record.contact.email, 'agmc@gov.in');
  assert.ok(record.contact.address.includes('Kunjaban-799006'));
});

test('AGMC pack is promoted into canonical generated domain records', async () => {
  const [
    generated,
    programs,
    admissions,
    fees,
    scholarships,
    accreditation,
    facilities,
    hostels,
    contacts,
    placements
  ] = await Promise.all([
    readJson('data/generated/institutions/universities.json'),
    readJson('data/institutions/programs.json'),
    readJson('data/institutions/admissions.json'),
    readJson('data/institutions/fees.json'),
    readJson('data/institutions/scholarships.json'),
    readJson('data/institutions/accreditation.json'),
    readJson('data/institutions/facilities.json'),
    readJson('data/institutions/hostels.json'),
    readJson('data/institutions/contacts.json'),
    readJson('data/institutions/placements.json')
  ]);

  const record = [...(generated.universities || []), ...(generated.internalOnlyUniversities || [])].find(item => item.id === institutionId);
  assert.equal(record?.reviewStatus, 'official-source-enriched');
  assert.equal(host(record?.officialWebsite), 'agmc.ac.in');
  assert.ok(record?.sourceLimitations?.some(note => note.includes('agmc.nic.in')));
  assert.ok(record?.admissionProfile?.feeStructure?.items?.some(item => item.amount === 'INR 2,00,000'));
  assert.ok(programs.programs.some(item => item.institutionId === institutionId && item.name.includes('MBBS')));
  assert.ok(admissions.admissions.some(item => item.institutionId === institutionId && item.admissionProcess.includes('Academic year 2025')));
  assert.ok(fees.fees.some(item => item.institutionId === institutionId && host(item.feeSource) === 'agmc.ac.in'));
  assert.ok(scholarships.scholarships.some(item => item.institutionId === institutionId && item.scholarships.some(value => value.includes('25% concession'))));
  assert.ok(accreditation.accreditation.some(item => item.institutionId === institutionId && item.accreditation.some(value => value.includes('recognition files for 2022'))));
  assert.ok(facilities.facilities.some(item => item.institutionId === institutionId && item.facilities.some(value => /research labs/i.test(value))));
  assert.ok(hostels.hostels.some(item => item.institutionId === institutionId && item.hostel.some(value => /accommodation facilities/i.test(value))));
  assert.ok(contacts.contacts.some(item => item.institutionId === institutionId && item.contact.email === 'agmc@gov.in'));
  assert.ok(placements.placements.some(item => item.institutionId === institutionId && item.placement.summary.includes('No current official placement report')));
});

function host(value) {
  return new URL(value).hostname.toLowerCase().replace(/^www\./, '');
}

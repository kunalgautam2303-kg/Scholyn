import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const sourceFile = 'data/archive/institution-batches/institution-overrides-architecture-colleges-batch-2004-deep-official-source-enrichment.json';
const auditFile = 'data/college-deep-official-source-enrichment-pack-5-audit.json';
const institutionId = 'aurora-s-design-institute';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('ADI pack publishes official programme, admission, facility and contact claims only', async () => {
  const document = await readJson(sourceFile);
  const [record] = document.universities;
  const serialized = JSON.stringify(record).toLowerCase();

  assert.equal(document.meta?.recordCount, 1);
  assert.equal(record.id, institutionId);
  assert.equal(record.reviewStatus, 'official-source-enriched');
  assert.equal(record.officialWebsiteVerificationStatus, 'verified');
  assert.equal(host(record.officialWebsite), 'adi.edu.in');
  assert.equal(record.programs.length, 2);
  assert.ok(record.programs.some(program => program.name.includes('B.Arch') && program.duration.includes('5-year') && program.eligibility.includes('NATA')));
  assert.ok(record.programs.some(program => program.name.includes('B.Tech Planning') && program.duration.includes('4-year') && program.entranceExams.includes('EAMCET')));
  assert.ok(record.admissionProcess.includes('NATA'));
  assert.ok(record.admissionProcess.includes('EAMCET'));
  assert.equal(record.feeSource, undefined);
  assert.equal(record.admissionProfile, undefined);
  assert.ok(record.sourceLimitations.some(note => note.includes('fee table')));
  assert.ok(record.accreditation.some(value => value.includes('Council of Architecture')));
  assert.ok(record.facilities.some(value => /well-equipped library/i.test(value)));
  assert.ok(record.facilities.some(value => /Computer Lab/i.test(value)));
  assert.ok(record.hostel.some(value => /hostel facility/i.test(value)));
  assert.ok(record.contact.address.includes('Uppal'));
  assert.equal(record.contact.email, 'adi.info.edu@gmail.com');
  assert.ok(record.officialLinks.every(link => ['adi.edu.in', 'dashboard.aishe.gov.in'].includes(host(link.url))));

  for (const blocked of ['averagepackage', 'highestpackage', 'placementrate', 'recruiters']) {
    assert.equal(serialized.includes(blocked), false, `${blocked} must remain absent`);
  }
});

test('ADI pack publishes official programme, admission, facility and contact claims only (historical audit)', { skip: __skipIfMissing('data/college-deep-official-source-enrichment-pack-5-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.sourcePolicy.thirdPartyClaimsUsed, false);
  assert.equal(audit.publicationBoundary.feeAmountPublished, false);
  assert.equal(audit.publicationBoundary.placementOutcomesPublished, false);
});

test('ADI pack is promoted into canonical generated domain records', async () => {
  const [
    generated,
    programs,
    admissions,
    accreditation,
    facilities,
    contacts,
    hostels,
    placements
  ] = await Promise.all([
    readJson('data/generated/institutions/universities.json'),
    readJson('data/institutions/programs.json'),
    readJson('data/institutions/admissions.json'),
    readJson('data/institutions/accreditation.json'),
    readJson('data/institutions/facilities.json'),
    readJson('data/institutions/contacts.json'),
    readJson('data/institutions/hostels.json'),
    readJson('data/institutions/placements.json')
  ]);

  const record = [...(generated.universities || []), ...(generated.internalOnlyUniversities || [])].find(item => item.id === institutionId);
  assert.equal(record?.reviewStatus, 'official-source-enriched');
  assert.equal(record?.programs?.length, 2);
  assert.ok(record?.sourceLimitations?.some(note => note.includes('fee table')));
  assert.ok(programs.programs.some(item => item.institutionId === institutionId && item.name.includes('B.Arch') && item.details?.duration.includes('5-year')));
  assert.ok(programs.programs.some(item => item.institutionId === institutionId && item.name.includes('B.Tech Planning') && item.details?.duration.includes('4-year')));
  assert.ok(admissions.admissions.some(item => item.institutionId === institutionId && item.admissionProcess.includes('EAMCET')));
  assert.ok(accreditation.accreditation.some(item => item.institutionId === institutionId && item.accreditation.some(value => value.includes('AICTE'))));
  assert.ok(facilities.facilities.some(item => item.institutionId === institutionId && item.facilities.some(value => /material/i.test(value))));
  assert.ok(contacts.contacts.some(item => item.institutionId === institutionId && item.contact.email === 'adi.info.edu@gmail.com'));
  assert.ok(hostels.hostels.some(item => item.institutionId === institutionId));
  assert.ok(placements.placements.some(item => item.institutionId === institutionId && item.placement.summary.includes('No current official placement report')));
});

function host(value) {
  return new URL(value).hostname.toLowerCase().replace(/^www\./, '');
}

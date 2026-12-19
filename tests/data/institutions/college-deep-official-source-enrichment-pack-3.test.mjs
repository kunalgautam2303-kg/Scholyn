import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const sourceFile = 'data/archive/institution-batches/institution-overrides-architecture-colleges-batch-2002-deep-official-source-enrichment.json';
const auditFile = 'data/college-deep-official-source-enrichment-pack-3-audit.json';
const institutionId = 'asian-school-of-architecture-and-design-innovations';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('ASADI pack publishes only official programme, admission and fee claims', async () => {
  const document = await readJson(sourceFile);
  const [record] = document.universities;
  const serialized = JSON.stringify(record).toLowerCase();

  assert.equal(document.meta?.recordCount, 1);
  assert.equal(record.id, institutionId);
  assert.equal(record.reviewStatus, 'official-source-enriched');
  assert.equal(record.officialWebsiteVerificationStatus, 'verified');
  assert.equal(host(record.officialWebsite), 'asadi.edu.in');
  assert.equal(host(record.admissionsWebsite), 'asadi.edu.in');
  assert.equal(host(record.feeSource), 'asadi.edu.in');
  assert.equal(record.programs.length, 2);
  assert.ok(record.programs.some(program => program.name.includes('B.Arch') && program.duration === '5 Years (10 Semesters)' && program.eligibility.includes('NATA 2026')));
  assert.ok(record.programs.some(program => program.name.includes('M.Arch') && program.duration === '2 Years (4 Semesters)' && program.eligibility.includes('PGETA')));
  assert.ok(record.admissionProcess.includes('2026-27'));
  assert.ok(record.admissionProfile.feeStructure.items.some(item => item.amount.includes('INR 1,12,500')));
  assert.ok(record.admissionProfile.feeStructure.items.some(item => item.amount.includes('INR 2,25,000')));
  assert.ok(record.scholarships.some(value => value.includes('INR 35,000')));
  assert.ok(record.accreditation.some(value => value.includes('Council of Architecture')));
  assert.ok(record.facilities.some(value => /digital fabrication lab/i.test(value)));
  assert.ok(record.facilities.some(value => /materials lab/i.test(value)));
  assert.ok(record.contact.address.includes('Silversand Island'));
  assert.equal(record.contact.email, 'info@asadi.edu.in');
  assert.equal(record.contact.admissionsPhone, '+91 9847312299');
  assert.ok(record.officialLinks.every(link => ['asadi.edu.in', 'dashboard.aishe.gov.in'].includes(host(link.url))));

  for (const blocked of ['averagepackage', 'highestpackage', 'placementrate', 'recruiters']) {
    assert.equal(serialized.includes(blocked), false, `${blocked} must remain absent`);
  }
});

test('ASADI pack publishes only official programme, admission and fee claims (historical audit)', { skip: __skipIfMissing('data/college-deep-official-source-enrichment-pack-3-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.sourcePolicy.thirdPartyClaimsUsed, false);
  assert.equal(audit.publicationBoundary.placementOutcomesPublished, false);
});

test('ASADI pack is promoted into canonical generated domain records', async () => {
  const [
    generated,
    programs,
    admissions,
    fees,
    scholarships,
    accreditation,
    facilities,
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
    readJson('data/institutions/contacts.json'),
    readJson('data/institutions/placements.json')
  ]);

  const record = [...(generated.universities || []), ...(generated.internalOnlyUniversities || [])].find(item => item.id === institutionId);
  assert.equal(record?.reviewStatus, 'official-source-enriched');
  assert.equal(record?.programs?.length, 2);
  assert.ok(record?.admissionProfile?.feeStructure?.items?.some(item => item.amount.includes('INR 2,25,000')));
  assert.ok(record?.sourceLimitations?.some(note => note.includes('placement report')));
  assert.ok(programs.programs.some(item => item.institutionId === institutionId && item.name.includes('B.Arch') && item.details?.duration === '5 Years (10 Semesters)'));
  assert.ok(admissions.admissions.some(item => item.institutionId === institutionId && item.admissionProcess.includes('NATA 2026')));
  assert.ok(fees.fees.some(item => item.institutionId === institutionId && host(item.feeSource) === 'asadi.edu.in'));
  assert.ok(scholarships.scholarships.some(item => item.institutionId === institutionId && item.scholarships.some(value => value.includes('INR 35,000'))));
  assert.ok(accreditation.accreditation.some(item => item.institutionId === institutionId && item.accreditation.some(value => value.includes('Mahatma Gandhi University'))));
  assert.ok(facilities.facilities.some(item => item.institutionId === institutionId && item.facilities.some(value => /library/i.test(value))));
  assert.ok(contacts.contacts.some(item => item.institutionId === institutionId && item.contact.email === 'info@asadi.edu.in'));
  assert.ok(placements.placements.some(item => item.institutionId === institutionId && item.placement.summary.includes('No current official placement report')));
});

function host(value) {
  return new URL(value).hostname.toLowerCase().replace(/^www\./, '');
}

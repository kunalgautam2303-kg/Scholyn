import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const sourceFile = 'data/archive/institution-batches/institution-overrides-law-colleges-batch-2004-deep-official-source-enrichment.json';
const auditFile = 'data/college-deep-official-source-enrichment-pack-6-audit.json';
const institutionId = 'abbs-school-of-law';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('ABBS Law pack uses official law-school sources and no fee or salary claims', async () => {
  const document = await readJson(sourceFile);
  const [record] = document.universities;
  const serialized = JSON.stringify(record).toLowerCase();

  assert.equal(document.meta?.recordCount, 1);
  assert.equal(record.id, institutionId);
  assert.equal(record.reviewStatus, 'official-source-enriched');
  assert.equal(host(record.officialWebsite), 'abbslaw.edu.in');
  assert.equal(record.programs.length, 2);
  assert.ok(record.programs.some(program => program.name === 'BBA LL.B.' && program.duration.includes('5-year') && program.eligibility.includes('10+2')));
  assert.ok(record.programs.some(program => program.name === 'LL.B.' && program.duration.includes('3 years') && program.eligibility.includes('graduation')));
  assert.ok(record.admissionProcess.includes('online application'));
  assert.equal(record.feeSource, undefined);
  assert.ok(record.scholarships.some(value => /merit scholarship/i.test(value)));
  assert.ok(record.accreditation.some(value => /Bar Council of India/i.test(value)));
  assert.ok(record.facilities.some(value => /Moot Court Hall/i.test(value)));
  assert.ok(record.hostel.some(value => value.includes('24/7 security')));
  assert.equal(record.contact.email, 'admissions@abbs.edu.in');
  assert.ok(record.officialLinks.every(link => ['abbslaw.edu.in', 'dashboard.aishe.gov.in'].includes(host(link.url))));

  for (const blocked of ['averagepackage', 'highestpackage', 'placementrate', 'salarypackage']) {
    assert.equal(serialized.includes(blocked), false, `${blocked} must remain absent`);
  }
});

test('ABBS Law pack uses official law-school sources and no fee or salary claims (historical audit)', { skip: __skipIfMissing('data/college-deep-official-source-enrichment-pack-6-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.sourcePolicy.thirdPartyClaimsUsed, false);
  assert.equal(audit.publicationBoundary.feeAmountPublished, false);
  assert.equal(audit.publicationBoundary.placementOutcomesPublished, false);
});

test('ABBS Law pack is promoted into canonical generated domain records', async () => {
  const [
    generated,
    programs,
    admissions,
    scholarships,
    accreditation,
    facilities,
    contacts,
    hostels,
    placements
  ] = await Promise.all([
    readJson('data/generated/institutions/universities.json'),
    readJson('data/institutions/programs.json'),
    readJson('data/institutions/admissions.json'),
    readJson('data/institutions/scholarships.json'),
    readJson('data/institutions/accreditation.json'),
    readJson('data/institutions/facilities.json'),
    readJson('data/institutions/contacts.json'),
    readJson('data/institutions/hostels.json'),
    readJson('data/institutions/placements.json')
  ]);

  const record = [...(generated.universities || []), ...(generated.internalOnlyUniversities || [])].find(item => item.id === institutionId);
  assert.equal(record?.reviewStatus, 'official-source-enriched');
  assert.equal(host(record?.officialWebsite), 'abbslaw.edu.in');
  assert.equal(record?.programs?.length, 2);
  assert.ok(programs.programs.some(item => item.institutionId === institutionId && item.name === 'BBA LL.B.'));
  assert.ok(programs.programs.some(item => item.institutionId === institutionId && item.name === 'LL.B.'));
  assert.ok(admissions.admissions.some(item => item.institutionId === institutionId && item.admissionProcess.includes('Karnataka State Law University')));
  assert.ok(scholarships.scholarships.some(item => item.institutionId === institutionId && item.scholarships.some(value => /CLAT/i.test(value))));
  assert.ok(accreditation.accreditation.some(item => item.institutionId === institutionId && item.accreditation.some(value => /Bar Council of India/i.test(value))));
  assert.ok(facilities.facilities.some(item => item.institutionId === institutionId && item.facilities.some(value => /classrooms/i.test(value))));
  assert.ok(contacts.contacts.some(item => item.institutionId === institutionId && item.contact.email === 'admissions@abbs.edu.in'));
  assert.ok(hostels.hostels.some(item => item.institutionId === institutionId));
  assert.ok(placements.placements.some(item => item.institutionId === institutionId && item.placement.summary.includes('internship and placement support')));
});

function host(value) {
  return new URL(value).hostname.toLowerCase().replace(/^www\./, '');
}

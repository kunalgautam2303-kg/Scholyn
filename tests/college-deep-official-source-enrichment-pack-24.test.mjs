import assert from 'node:assert/strict';
import { assertPublicQueueFields } from './helpers/public-enrichment-queue.mjs';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const sourceFiles = [
  'data/archive/institution-batches/institution-overrides-colleges-batch-2050-deep-official-source-enrichment.json',
  'data/archive/institution-batches/institution-overrides-architecture-institutions-batch-2050-deep-official-source-enrichment.json',
  'data/archive/institution-batches/institution-overrides-law-colleges-batch-2050-deep-official-source-enrichment.json'
];
const auditFile = 'data/college-deep-official-source-enrichment-pack-24-audit.json';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('pack 24 publishes deeper official-source college details', async () => {
  const [packs] = await Promise.all([
    Promise.all(sourceFiles.map(readJson))
  ]);
  const records = packs.flatMap(pack => pack.universities || []);
  const byId = new Map(records.map(record => [record.id, record]));

  assert.equal(records.length, 4);

  const niper = byId.get('niper-kolkata');
  assert.ok(niper.programs.some(program => program.name === 'M.Tech. Medical Devices'));
  assert.ok(niper.programs.some(program => program.name === 'MS (Pharm.) Pharmacology & Toxicology'));
  assert.ok(niper.admissionProcess.includes('NIPER JEE 2026'));
  assert.ok(niper.admissionProfile.feeStructure.items.some(row => row.amount === 'INR 1,05,663'));
  assert.ok(niper.scholarships.some(value => value.includes('INR 12,400')));
  assert.ok(niper.facilities.some(value => value.includes('PM-ONOS')));
  assert.ok(niper.hostel.details.includes('Bidhannagar'));
  assert.ok(niper.placement.summary.includes('INR 6 lakh'));
  assert.equal(niper.contact.coordinates.latitude, 22.579824285179118);

  const ppsu = byId.get('pp-savani-school-of-architecture');
  assert.ok(ppsu.programs.some(program => program.name === 'Bachelor of Architecture (B.Arch.)' && program.duration === '5 years'));
  assert.ok(ppsu.programs.some(program => program.name === 'Master of Urban Planning (M.Plan)' && program.duration === '2 years'));
  assert.ok(ppsu.admissionProfile.feeStructure.items.some(row => row.amount === 'INR 57,850'));
  assert.ok(ppsu.admissionProfile.feeStructure.items.some(row => row.amount === 'INR 47,250'));
  assert.ok(ppsu.scholarships.some(value => value.includes('Digital Gujarat Scholarships')));
  assert.ok(ppsu.facilities.some(value => value.includes('Concept to Reality')));
  assert.ok(ppsu.socialLinks.some(link => link.platform === 'Instagram'));
  assert.ok(ppsu.sourceLimitations.some(value => /intake conflict/i.test(value)));

  const papni = byId.get('papni-school-of-architecture');
  assert.ok(papni.programs.some(program => program.name === 'Bachelor of Architecture (B.Arch)' && program.duration.includes('10 semesters')));
  assert.ok(papni.admissionProcess.includes('TNEA code 1530'));
  assert.ok(papni.facilities.some(value => value.includes('advanced CADD lab')));
  assert.ok(papni.accreditation.some(value => value.includes('Anna University')));
  assert.equal(papni.feeSource, undefined);
  assert.ok(papni.fieldNotes.fees.includes('intentionally not promoted'));

  const pendekanti = byId.get('pendekanti-law-college');
  assert.ok(pendekanti.programs.some(program => program.name === 'LL.B 3-YDC' && program.approvedIntake === '240 seats'));
  assert.ok(pendekanti.programs.some(program => program.name.includes('LL.M') && program.specialization === 'Corporate Law'));
  assert.ok(pendekanti.admissionProcess.includes('PGLCET'));
  assert.ok(pendekanti.feeSource.includes('Notification_2025-2026.pdf'));
  assert.ok(pendekanti.facilities.some(value => value.includes('Manupatra')));
  assert.equal(pendekanti.contact.email, 'pendekantilawcollege@gmail.com');
  assert.equal(pendekanti.contact.coordinates.longitude, 78.4945067);

  for (const record of records) {
    assert.equal(record.reviewStatus, 'official-source-enriched', record.id);
    assert.ok(record.programs?.length, record.id);
    assert.ok(record.admissionProcess, record.id);
    assert.ok(record.admissionsWebsite, record.id);
    assert.ok(record.scholarships?.length, record.id);
    assert.ok(record.facilities?.length, record.id);
    assert.ok(record.placement?.summary, record.id);
    assert.ok(record.contact, record.id);
    assert.ok(record.officialLinks.some(link => /admission|course|programme|program|eligibility/i.test(link.name)), record.id);
    assert.ok(record.officialLinks.every(link => allowedHost(link.url)), record.id);
    assert.equal(/\b(shiksha|collegedunia|careers360|getmyuni|wikipedia)\b/i.test(JSON.stringify(record)), false, record.id);
    assert.equal(JSON.stringify(record).includes('AISHE-listed website; current courses, fees, admissions and placements stay pending'), false, record.id);
    if (record.id !== 'papni-school-of-architecture') assert.ok(record.feeSource, record.id);
  }
});

test('pack 24 publishes deeper official-source college details (historical audit)', { skip: __skipIfMissing('data/college-deep-official-source-enrichment-pack-24-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.recordCount, 4);
  assert.equal(audit.sourcePolicy.officialSourcesOnly, true);
  assert.equal(audit.sourcePolicy.thirdPartyClaimsUsed, false);
  assert.equal(audit.sourcePolicy.estimatedFeesUsed, false);
  assert.equal(audit.sourcePolicy.unsupportedPlacementClaimsUsed, false);
  assert.equal(audit.sourcePolicy.sourceConflictsAreRecordedInsteadOfCollapsed, true);
  assert.equal(audit.publicationBoundary.studentFacingRegistryLabelsRemoved, true);
});

test('pack 24 is promoted into generated records and narrows queue missing fields', async () => {
  const [generated, fees, programs, contacts, facilities, placements, scholarships, socialLinks, queue] = await Promise.all([
    readJson('data/generated/institutions/universities.json'),
    readJson('data/institutions/fees.json'),
    readJson('data/institutions/programs.json'),
    readJson('data/institutions/contacts.json'),
    readJson('data/institutions/facilities.json'),
    readJson('data/institutions/placements.json'),
    readJson('data/institutions/scholarships.json'),
    readJson('data/institutions/social-links.json'),
    readJson('data/staging/institutions/aishe-enrichment-queue.json')
  ]);

  const expectedIds = [
    'niper-kolkata',
    'pp-savani-school-of-architecture',
    'papni-school-of-architecture',
    'pendekanti-law-college'
  ];
  const generatedById = new Map([...(generated.universities || []), ...(generated.internalOnlyUniversities || [])].map(record => [record.id, record]));

  assertPublicQueueFields(queue, generated, 'niper-kolkata', []);
  assertPublicQueueFields(queue, generated, 'pp-savani-school-of-architecture', []);
  assertPublicQueueFields(queue, generated, 'pendekanti-law-college', []);
  assertPublicQueueFields(queue, generated, 'papni-school-of-architecture', []);

  for (const id of expectedIds) assert.ok(generatedById.get(id), id);

  assert.ok(fees.fees.some(item => item.institutionId === 'niper-kolkata' && item.feeSource.includes('2026_Masters_Brochure')));
  assert.ok(fees.fees.some(item => item.institutionId === 'pp-savani-school-of-architecture' && item.feeSource.includes('fees-structure-2026-2027')));
  assert.ok(fees.fees.some(item => item.institutionId === 'pendekanti-law-college' && item.feeSource.includes('Notification_2025-2026.pdf')));
  assert.equal(fees.fees.some(item => item.institutionId === 'papni-school-of-architecture'), false);
  assert.ok(programs.programs.some(item => item.institutionId === 'papni-school-of-architecture' && item.name === 'Bachelor of Architecture (B.Arch)'));
  assert.ok(contacts.contacts.some(item => item.institutionId === 'niper-kolkata' && item.contact.coordinates?.latitude === 22.579824285179118));
  assert.ok(facilities.facilities.some(item => item.institutionId === 'pendekanti-law-college' && item.facilities.some(value => value.includes('Manupatra'))));
  assert.ok(placements.placements.some(item => item.institutionId === 'pp-savani-school-of-architecture' && item.placement.summary.includes('Training and Placement Cell')));
  assert.ok(scholarships.scholarships.some(item => item.institutionId === 'niper-kolkata' && item.scholarships.some(value => value.includes('INR 12,400'))));
  assert.ok(socialLinks.socialLinks.some(item => item.institutionId === 'pp-savani-school-of-architecture' && item.socialLinks.some(link => link.platform === 'YouTube')));
});

function allowedHost(value) {
  return [
    'catbplc2025.plchyd.ac.in',
    'dashboard.aishe.gov.in',
    'ecoa.in',
    'jacpcldce.ac.in',
    'niper.gov.in',
    'niperkolkata.edu.in',
    'papniarch.ac.in',
    'plchyd.ac.in',
    'www.niper.gov.in',
    'www.niperkolkata.edu.in',
    'www.papniarch.ac.in',
    'www.plchyd.ac.in',
    'www.ppsu.ac.in'
  ].includes(new URL(value).hostname.toLowerCase());
}

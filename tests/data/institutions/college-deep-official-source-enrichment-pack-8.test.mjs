import assert from 'node:assert/strict';
import { assertPublicQueueFields } from './helpers/public-enrichment-queue.mjs';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const sourceFile = 'data/archive/institution-batches/institution-overrides-architecture-colleges-batch-2006-deep-official-source-enrichment.json';
const auditFile = 'data/college-deep-official-source-enrichment-pack-8-audit.json';
const institutionId = 'avani-institute-of-design';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('Avani pack publishes official programme, admission and facility claims', async () => {
  const document = await readJson(sourceFile);
  const [record] = document.universities;

  assert.equal(document.meta?.recordCount, 1);
  assert.equal(record.id, institutionId);
  assert.equal(host(record.officialWebsite), 'avani.edu.in');
  assert.equal(record.programs.length, 2);
  assert.ok(record.programs.some(program => program.name.includes('B.Arch') && program.eligibility.includes('NATA')));
  assert.ok(record.programs.some(program => program.name.includes('B.Des+M.Des') && program.eligibility.includes('UCEED')));
  assert.ok(record.admissionProcess.includes('2026-27'));
  assert.ok(record.admissionProfile.feeStructure.note.includes('Fee Regulatory Authority'));
  assert.ok(record.scholarships.some(value => value.includes('N/A')));
  assert.ok(record.facilities.some(value => value.includes('Computer Lab')));
  assert.ok(record.hostel.some(value => value.includes('Residence')));
  assert.equal(record.contact.email, 'info@avani.edu.in');
  assert.ok(record.officialLinks.every(link => ['avani.edu.in', 'dashboard.aishe.gov.in'].includes(host(link.url))));
});

test('Avani pack publishes official programme, admission and facility claims (historical audit)', { skip: __skipIfMissing('data/college-deep-official-source-enrichment-pack-8-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.sourcePolicy.thirdPartyClaimsUsed, false);
  assert.equal(audit.publicationBoundary.feeAmountPublished, false);
  assert.equal(audit.publicationBoundary.placementOutcomesPublished, false);
});

test('Avani pack is promoted into canonical generated domain records', async () => {
  const [generated, programs, fees, scholarships, facilities, contacts, queue] = await Promise.all([
    readJson('data/generated/institutions/universities.json'),
    readJson('data/institutions/programs.json'),
    readJson('data/institutions/fees.json'),
    readJson('data/institutions/scholarships.json'),
    readJson('data/institutions/facilities.json'),
    readJson('data/institutions/contacts.json'),
    readJson('data/staging/institutions/aishe-enrichment-queue.json')
  ]);

  const record = [...(generated.universities || []), ...(generated.internalOnlyUniversities || [])].find(item => item.id === institutionId);
  assert.equal(record?.reviewStatus, 'official-source-enriched');
  assert.equal(record?.programs?.length, 2);
  assert.ok(programs.programs.some(item => item.institutionId === institutionId && item.name.includes('B.Arch')));
  assert.ok(fees.fees.some(item => item.institutionId === institutionId && host(item.feeSource) === 'avani.edu.in'));
  assert.ok(scholarships.scholarships.some(item => item.institutionId === institutionId && item.scholarships.some(value => value.includes('N/A'))));
  assert.ok(facilities.facilities.some(item => item.institutionId === institutionId && item.facilities.some(value => value.includes('Studio'))));
  assert.ok(contacts.contacts.some(item => item.institutionId === institutionId && item.contact.email === 'info@avani.edu.in'));
  assertPublicQueueFields(queue, generated, 'C-57327', []);
});

function host(value) {
  return new URL(value).hostname.toLowerCase().replace(/^www\./, '');
}

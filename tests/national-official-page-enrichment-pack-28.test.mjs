import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.map(String).join(', ')} is gitignored and not present in this checkout` : false; };

const batchDirUrl = new URL('../data/archive/institution-batches/', import.meta.url);
const auditUrl = new URL('../data/national-official-page-enrichment-pack-28-audit.json', import.meta.url);
const progressUrl = new URL('../data/national-official-page-enrichment-pack-28-progress.json', import.meta.url);
const institutionsUrl = new URL('../data/institutions/institutions.json', import.meta.url);
const verificationUrl = new URL('../data/institutions/verification.json', import.meta.url);

const CATEGORY = 'national-official-page-enrichment-pack-28';
const PACK_SIZE = 50;
const REVIEW_DATE = '2026-07-31';
const AUTHORITY_HOST_SUFFIXES = [
  'mcc.nic.in',
  'aiimsexams.ac.in',
  'admissions.nid.edu',
  'samarth.edu.in'
];
const FORBIDDEN_HOST_PATTERN = /(?:shiksha|collegedunia|careers360|collegebatch|wikipedia|facebook|instagram|linkedin|youtube)\./i;

test('national official-page enrichment pack 28 is complete and evidence-safe', async () => {
  const [
    packBatches,
    progress,
    institutionDocument,
    verificationDocument
  ] = await Promise.all([
    readPackBatches(),
    readJson(progressUrl),
    readJson(institutionsUrl),
    readJson(verificationUrl)
  ]);

  assert.ok(packBatches.length >= 2, 'expected pack 28 to span main and companion batches');
  assert.equal(progress.pack, 28);
  assert.equal(progress.targetInstitutionCount, PACK_SIZE);
  assert.equal(progress.completedInstitutionCount, PACK_SIZE);
  assert.equal(progress.activeCandidates.length, PACK_SIZE);

  const expectedIds = new Set(progress.activeCandidates);
  const allPackRecords = packBatches.flatMap(batch => batch.document.universities || []);
  const packRecordsById = new Map();
  const companionIds = new Set();

  for (const batch of packBatches) {
    assert.equal(batch.document.meta.category, CATEGORY);
    assert.equal(batch.document.meta.targetRecordCount, PACK_SIZE);
    assert.equal(batch.document.meta.lastReviewed, REVIEW_DATE);
    assert.equal(batch.document.meta.nextReviewAt, '2027-01-31');
    assert.equal(batch.document.meta.recordCount, batch.document.universities.length);
    assert.ok(batch.document.meta.publicationBoundaries.some(boundary => boundary.includes('Institution-owned')));

    if (!batch.fileName.endsWith('universities-batch-49.json')) {
      for (const record of batch.document.universities) companionIds.add(record.id);
    }

    for (const record of batch.document.universities) {
      assert.ok(expectedIds.has(record.id), `unexpected pack record ${record.id} in ${batch.fileName}`);
      packRecordsById.set(record.id, record);
      assertPackRecord(record);
    }
  }

  assert.deepEqual(new Set(packRecordsById.keys()), expectedIds);
  assert.ok(companionIds.size > 0, 'expected higher-priority companion records');

  const serialized = JSON.stringify(packBatches.map(batch => batch.document));
  assert.doesNotMatch(serialized, /\b(?:INR|Rs\.?|lakh|crore)\b|\u20b9/i);
  assert.doesNotMatch(serialized, /highest package|average package|placement rate|recruiter list/i);

  const canonicalInstitutions = new Map(institutionDocument.institutions.map(record => [record.id, record]));
  const institutionVerifications = new Map(
    verificationDocument.verifications
      .filter(record => record.dataset === 'institutions')
      .map(record => [record.institutionId, record])
  );

  for (const id of expectedIds) {
    const packRecord = packRecordsById.get(id);
    const canonical = canonicalInstitutions.get(id);
    assert.ok(canonical, `missing canonical institution ${id}`);
    assert.equal(canonical.publicationStatus, 'verified', `canonical publication status for ${id}`);
    assert.equal(canonical.aisheCode, packRecord.aisheCode, `canonical AISHE code for ${id}`);
    assert.ok(isOfficialOrAuthorityHost(canonical.officialWebsite, packRecord), `unexpected canonical host for ${id}`);

    const verification = institutionVerifications.get(id);
    assert.ok(verification, `missing institution verification for ${id}`);
    assert.equal(verification.status, 'verified', `institution verification status for ${id}`);
    assert.equal(verification.lastVerified, REVIEW_DATE, `institution lastVerified for ${id}`);
    assert.equal(verification.legacyFields?.reviewStatus, 'official-source-enriched', `legacy review status for ${id}`);
  }
});

test('national official-page enrichment pack 28 is complete and evidence-safe (historical audit)', { skip: __skipIfMissing(auditUrl) }, async () => {
  const audit = await readJson(auditUrl);
  assert.equal(audit.pack, 28);
  assert.equal(audit.targetInstitutionCount, PACK_SIZE);
  assert.equal(audit.institutionCount, PACK_SIZE);
  assert.ok(audit.publicationBoundaries.some(boundary => boundary.includes('No aggregator')));
});

async function readPackBatches() {
  const fileNames = await fs.readdir(batchDirUrl);
  const batches = [];
  for (const fileName of fileNames.filter(file => /^institution-overrides.*\.json$/.test(file)).sort()) {
    const document = await readJson(new URL(fileName, batchDirUrl));
    if (document.meta?.category === CATEGORY) batches.push({ fileName, document });
  }
  return batches;
}

function assertPackRecord(record) {
  assert.equal(record.reviewStatus, 'official-source-enriched', `review status for ${record.id}`);
  assert.equal(record.lastVerifiedAt, REVIEW_DATE, `lastVerifiedAt for ${record.id}`);
  assert.equal(record.nextReviewAt, '2027-01-31', `nextReviewAt for ${record.id}`);
  assert.match(record.aisheCode, /^U-\d{4}$/u, `AISHE university code for ${record.id}`);
  assert.match(record.officialWebsite, /^https?:\/\//u, `official website for ${record.id}`);
  assert.match(record.sourceUrl, /^https?:\/\//u, `source URL for ${record.id}`);
  assert.match(record.admissionsWebsite, /^https?:\/\//u, `admissions URL for ${record.id}`);
  assert.match(record.feeSource, /^https?:\/\//u, `fee source for ${record.id}`);
  assert.ok(Array.isArray(record.programs) && record.programs.length >= 1, `programmes for ${record.id}`);
  assert.ok(record.admissionProcess?.length > 50, `admission process for ${record.id}`);
  assert.ok(Array.isArray(record.facilities) && record.facilities.length >= 3, `facilities for ${record.id}`);
  assert.ok(Array.isArray(record.officialLinks) && record.officialLinks.length >= 2, `official links for ${record.id}`);

  for (const link of record.officialLinks) {
    assert.match(link.url, /^https?:\/\//u, `official link URL for ${record.id}`);
    const host = normalizeHost(link.url);
    assert.doesNotMatch(host, FORBIDDEN_HOST_PATTERN, `forbidden host ${host} for ${record.id}`);
    assert.ok(isOfficialOrAuthorityHost(link.url, record), `unexpected official link host ${host} for ${record.id}`);
  }
}

function isOfficialOrAuthorityHost(url, record) {
  const host = normalizeHost(url);
  const officialHost = normalizeHost(record.officialWebsite);
  return host.endsWith(officialHost)
    || AUTHORITY_HOST_SUFFIXES.some(suffix => host.endsWith(suffix));
}

function normalizeHost(url) {
  return new URL(url).hostname.replace(/^www\./, '');
}

async function readJson(url) {
  return JSON.parse(await fs.readFile(url, 'utf8'));
}

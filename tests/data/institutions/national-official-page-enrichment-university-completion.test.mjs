import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

const CATEGORY = 'national-official-page-enrichment-universities-completion';
const REVIEW_DATE = '2026-07-31';
const EXPECTED_UNIVERSITIES = 1420;
const FORBIDDEN_HOST_PATTERN = /(?:shiksha|collegedunia|careers360|getmyuni|collegebatch|wikipedia|facebook|instagram|linkedin|youtube|youtu\.be|blogspot|wordpress)\./i;
const VOLATILE_CLAIM_PATTERN = /\b(?:INR|Rs\.?|lakh|crore)\b|\u20b9|highest package|average package|placement rate|recruiter list|\b\d+(?:\.\d+)?\s*(?:lpa|lakhs?|crores?)\b/i;

test('university completion archive chunks cover the remaining AISHE university work', async () => {
  const [completionBatches, progress, audit] = await Promise.all([
    readCompletionBatches(),
    readJson('data/national-official-page-enrichment-universities-completion-progress.json'),
    readJson('data/national-official-page-enrichment-universities-completion-audit.json')
  ]);

  assert.equal(progress.status, 'complete');
  assert.equal(progress.targetUniversityCount, EXPECTED_UNIVERSITIES);
  assert.equal(progress.completedUniversityCount, EXPECTED_UNIVERSITIES);
  assert.equal(progress.remainingBeforeCompletion, 1338);
  assert.equal(progress.fullEnrichmentOverlayCount, 1338);
  assert.equal(progress.aisheCodeAlignmentOverlayCount, 28);
  assert.equal(progress.completionBatchFileCount, completionBatches.length);
  assert.equal(audit.institutionCount, EXPECTED_UNIVERSITIES);
  assert.equal(audit.completedOfficialSourceEnrichedCount, EXPECTED_UNIVERSITIES);

  const recordCodes = new Set();
  let recordCount = 0;
  for (const batch of completionBatches) {
    assert.equal(batch.document.meta.category, CATEGORY);
    assert.equal(batch.document.meta.lastReviewed, REVIEW_DATE);
    assert.ok(batch.document.meta.recordCount > 0);
    assert.ok(batch.document.meta.recordCount <= 50, `${batch.fileName} exceeds the approved 50-record chunk size`);
    assert.equal(batch.document.meta.recordCount, batch.document.universities.length);
    assert.ok(batch.document.meta.publicationBoundaries.some(value => value.includes('Institution-owned')));

    for (const record of batch.document.universities) {
      recordCount += 1;
      recordCodes.add(record.aisheCode);
      assert.match(record.aisheCode, /^U-\d{4}$/u, `AISHE code for ${record.id}`);
      assert.equal(record.reviewStatus, 'official-source-enriched', `review status for ${record.id}`);
      assert.match(record.sourceUrl, /^https?:\/\//u, `source URL for ${record.id}`);
      if (record.lastVerifiedAt) assert.match(record.lastVerifiedAt, /^\d{4}-\d{2}-\d{2}/u, `lastVerifiedAt for ${record.id}`);
      if (record.officialWebsite) assertAllowedUrl(record.officialWebsite, `${record.id}.officialWebsite`);
      assertAllowedUrl(record.sourceUrl, `${record.id}.sourceUrl`);
      assertAllowedUrl(record.admissionsWebsite, `${record.id}.admissionsWebsite`);
      assertAllowedUrl(record.feeSource, `${record.id}.feeSource`);
      for (const source of record.officialLinks || []) assertAllowedUrl(source.url, `${record.id}.officialLinks`);
    }
  }

  assert.equal(recordCount, progress.fullEnrichmentOverlayCount + progress.aisheCodeAlignmentOverlayCount);
  assert.ok(recordCodes.size >= progress.fullEnrichmentOverlayCount, 'completion overlays should be keyed by AISHE university codes');

  const serialized = JSON.stringify(completionBatches.map(batch => batch.document));
  assert.doesNotMatch(serialized, VOLATILE_CLAIM_PATTERN);
  assert.ok(audit.sourceExceptions.some(value => value.includes('AISHE directory')));
});

test('every AISHE university is deep official-source enriched in the national ledger and generated library', async () => {
  const [
    registryManifest,
    registryRows,
    ledger,
    generatedMaster,
    canonicalInstitutions,
    verificationDocument
  ] = await Promise.all([
    readJson('data/registry/aishe/search-manifest.json'),
    readJson('data/registry/aishe/search-index.json'),
    readJson('data/generated/institutions/national-enrichment-index.json'),
    readJson('data/generated/institutions/universities.json'),
    readJson('data/institutions/institutions.json'),
    readJson('data/institutions/verification.json')
  ]);

  const registryField = Object.fromEntries(registryManifest.searchIndex.schema.map((name, index) => [name, index]));
  const ledgerField = Object.fromEntries(ledger.schema.map((name, index) => [name, index]));
  const universityCodes = registryRows
    .filter(row => row[registryField.categoryKey] === 'universities' || /^U-/i.test(String(row[registryField.aisheCode] || '')))
    .map(row => String(row[registryField.aisheCode]).trim().toUpperCase());

  assert.equal(universityCodes.length, EXPECTED_UNIVERSITIES);
  assert.equal(new Set(universityCodes).size, EXPECTED_UNIVERSITIES);

  const ledgerByCode = new Map(ledger.rows.map(row => [row[ledgerField.aisheCode], row]));
  const generatedByCode = indexByAisheCode(generatedMaster.universities || []);
  const canonicalByCode = indexByAisheCode(canonicalInstitutions.institutions || []);
  const institutionVerificationById = new Map(
    (verificationDocument.verifications || [])
      .filter(record => record.dataset === 'institutions')
      .map(record => [record.institutionId, record])
  );

  for (const code of universityCodes) {
    const ledgerRow = ledgerByCode.get(code);
    assert.ok(ledgerRow, `missing national ledger row for ${code}`);
    assert.equal(ledgerRow[ledgerField.evidenceTier], 'official-source-enriched', `ledger evidence tier for ${code}`);
    assert.equal(ledgerRow[ledgerField.reviewStatus], 'official-source-enriched', `ledger review status for ${code}`);
    assert.equal(ledgerRow[ledgerField.nextAction], 'scheduled-reverification', `ledger next action for ${code}`);

    const generated = generatedByCode.get(code);
    assert.ok(generated, `missing generated institution record for ${code}`);
    assert.equal(generated.reviewStatus, 'official-source-enriched', `generated review status for ${code}`);
    assert.match(generated.sourceUrl, /^https?:\/\//u, `generated source URL for ${code}`);
    assertAllowedUrl(generated.officialWebsite, `${generated.id}.officialWebsite`);
    assertAllowedUrl(generated.sourceUrl, `${generated.id}.sourceUrl`);
    for (const source of generated.officialLinks || []) assertAllowedUrl(source.url, `${generated.id}.officialLinks`);

    const canonical = canonicalByCode.get(code);
    assert.ok(canonical, `missing canonical institution for ${code}`);
    assert.equal(canonical.publicationStatus, 'verified', `canonical publication status for ${code}`);

    const verification = institutionVerificationById.get(canonical.id);
    assert.ok(verification, `missing institution verification for ${code}`);
    assert.equal(verification.status, 'verified', `institution verification status for ${code}`);
    assert.equal(verification.legacyFields?.reviewStatus, 'official-source-enriched', `legacy review status for ${code}`);
  }
});

async function readCompletionBatches() {
  const batchDir = new URL('../data/archive/institution-batches/', import.meta.url);
  const fileNames = await fs.readdir(batchDir);
  const batches = [];
  for (const fileName of fileNames.filter(file => /^institution-overrides.*\.json$/.test(file)).sort()) {
    const document = await readJson(new URL(fileName, batchDir));
    if (document.meta?.category === CATEGORY) batches.push({ fileName, document });
  }
  return batches;
}

function indexByAisheCode(records) {
  const byCode = new Map();
  for (const record of records) {
    const code = String(record.aisheCode || '').trim().toUpperCase();
    if (!/^U-\d+$/u.test(code)) continue;
    assert.ok(!byCode.has(code), `duplicate generated AISHE university code ${code}`);
    byCode.set(code, record);
  }
  return byCode;
}

function assertAllowedUrl(value, label) {
  if (!value) return;
  assert.match(value, /^https?:\/\//u, `${label} must be HTTP(S)`);
  const host = new URL(value).hostname.toLowerCase();
  assert.doesNotMatch(host, FORBIDDEN_HOST_PATTERN, `forbidden host ${host} in ${label}`);
}

async function readJson(pathOrUrl) {
  return JSON.parse(await fs.readFile(pathOrUrl, 'utf8'));
}

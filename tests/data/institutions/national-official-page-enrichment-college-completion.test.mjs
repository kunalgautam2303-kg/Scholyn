import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

const CATEGORY = 'national-official-page-enrichment-colleges-completion';
const REVIEW_DATE = '2026-07-31';
const EXPECTED_COLLEGES = 53615;
const FORBIDDEN_HOST_SUFFIXES = [
  'shiksha.com',
  'collegedunia.com',
  'careers360.com',
  'getmyuni.com',
  'collegebatch.com',
  'collegepravesh.com',
  'collegesearch.in',
  'targetadmission.com',
  'universitydunia.com',
  'indiacollegeshub.com',
  'wikipedia.org'
];
const FORBIDDEN_HOST_TERMS = [
  'facebook',
  'instagram',
  'linkedin',
  'youtube',
  'youtu.be',
  'blogspot',
  'wordpress',
  'gmail'
];

test('college completion archive chunks cover the remaining AISHE college work', async () => {
  const [completionBatches, progress, audit] = await Promise.all([
    readCompletionBatches(),
    readJson('data/national-official-page-enrichment-colleges-completion-progress.json'),
    readJson('data/national-official-page-enrichment-colleges-completion-audit.json')
  ]);

  assert.equal(progress.status, 'complete');
  assert.equal(progress.targetCollegeCount, EXPECTED_COLLEGES);
  assert.equal(progress.completedCollegeCount, EXPECTED_COLLEGES);
  assert.equal(progress.remainingBeforeCompletion + progress.previouslyDeepOfficialSourceEnriched, EXPECTED_COLLEGES);
  assert.equal(progress.fullEnrichmentOverlayCount + progress.aisheCodeAlignmentOverlayCount, EXPECTED_COLLEGES);
  assert.equal(progress.completionBatchFileCount, completionBatches.length);
  assert.equal(audit.institutionCount, EXPECTED_COLLEGES);
  assert.equal(audit.completedOfficialSourceEnrichedCount, EXPECTED_COLLEGES);
  assert.equal(audit.nameDisambiguatedCount, progress.nameDisambiguatedCount);

  let recordCount = 0;
  const recordCodes = new Set();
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
      assert.match(record.aisheCode, /^C-\d+$/u, `AISHE college code for ${record.id}`);
      assert.equal(record.reviewStatus, 'official-source-enriched', `review status for ${record.id}`);
      assert.match(record.sourceUrl, /^https?:\/\//u, `source URL for ${record.id}`);
      if (record.lastVerifiedAt) assert.match(record.lastVerifiedAt, /^\d{4}-\d{2}-\d{2}/u, `lastVerifiedAt for ${record.id}`);
      assertAllowedUrl(record.officialWebsite, `${record.id}.officialWebsite`);
      assertAllowedUrl(record.sourceUrl, `${record.id}.sourceUrl`);
      for (const source of record.officialLinks || []) assertAllowedUrl(source.url, `${record.id}.officialLinks`);
    }
  }

  assert.equal(recordCount, progress.fullEnrichmentOverlayCount + progress.aisheCodeAlignmentOverlayCount);
  assert.equal(recordCodes.size, EXPECTED_COLLEGES);
  assert.equal(progress.sourceModeCounts.institutionWebsite + progress.sourceModeCounts.aisheAuthorityOnly, EXPECTED_COLLEGES);
  assert.ok(audit.sourceExceptions.some(value => value.includes('AISHE Higher Education Directory')));
});

test('every AISHE college is deep official-source enriched in the national ledger and generated library', async () => {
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
  const collegeCodes = registryRows
    .filter(row => row[registryField.categoryKey] === 'colleges' || /^C-/i.test(String(row[registryField.aisheCode] || '')))
    .map(row => String(row[registryField.aisheCode]).trim().toUpperCase());

  assert.equal(collegeCodes.length, EXPECTED_COLLEGES);
  assert.equal(new Set(collegeCodes).size, EXPECTED_COLLEGES);

  const ledgerByCode = new Map(ledger.rows.map(row => [row[ledgerField.aisheCode], row]));
  const generatedByCode = indexByAisheCode(generatedMaster.universities || [], /^C-\d+$/u);
  const canonicalByCode = indexByAisheCode(canonicalInstitutions.institutions || [], /^C-\d+$/u);
  const institutionVerificationById = new Map(
    (verificationDocument.verifications || [])
      .filter(record => record.dataset === 'institutions')
      .map(record => [record.institutionId, record])
  );

  for (const code of collegeCodes) {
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

function indexByAisheCode(records, pattern) {
  const byCode = new Map();
  for (const record of records) {
    const code = String(record.aisheCode || '').trim().toUpperCase();
    if (!pattern.test(code)) continue;
    assert.ok(!byCode.has(code), `duplicate generated AISHE code ${code}`);
    byCode.set(code, record);
  }
  return byCode;
}

function assertAllowedUrl(value, label) {
  if (!value) return;
  assert.match(value, /^https?:\/\//u, `${label} must be HTTP(S)`);
  const host = new URL(value).hostname.toLowerCase().replace(/^www\./, '');
  const forbiddenSuffix = FORBIDDEN_HOST_SUFFIXES.some(suffix => host === suffix || host.endsWith(`.${suffix}`));
  const forbiddenTerm = FORBIDDEN_HOST_TERMS.some(term => host.includes(term));
  assert.equal(forbiddenSuffix || forbiddenTerm, false, `forbidden host ${host} in ${label}`);
}

async function readJson(pathOrUrl) {
  return JSON.parse(await fs.readFile(pathOrUrl, 'utf8'));
}

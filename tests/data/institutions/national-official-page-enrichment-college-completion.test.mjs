import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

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
const ALLOWED_EVIDENCE_TIERS = new Set([
  'official-source-enriched',
  'curated-reviewed',
  'curated-source-limited',
  'registry-plus-single-host-candidate',
  'registry-plus-shared-host-candidate',
  'registry-identity-only'
]);

test('legacy college completion archive remains reproducible provenance', async () => {
  const [completionBatches, progress] = await Promise.all([
    readCompletionBatches(),
    readJson('data/national-official-page-enrichment-colleges-completion-progress.json')
  ]);

  assert.equal(progress.status, 'complete');
  assert.equal(progress.targetCollegeCount, EXPECTED_COLLEGES);
  assert.equal(progress.completedCollegeCount, EXPECTED_COLLEGES);
  assert.equal(progress.remainingBeforeCompletion + progress.previouslyDeepOfficialSourceEnriched, EXPECTED_COLLEGES);
  assert.equal(progress.fullEnrichmentOverlayCount + progress.aisheCodeAlignmentOverlayCount, EXPECTED_COLLEGES);
  assert.equal(progress.completionBatchFileCount, completionBatches.length);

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
      assert.equal(record.reviewStatus, 'official-source-enriched', `legacy review status for ${record.id}`);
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
});

test('legacy college completion archive remains reproducible provenance (historical audit)', { skip: __skipIfMissing('data/national-official-page-enrichment-colleges-completion-audit.json') }, async () => {
  const progress = await readJson('data/national-official-page-enrichment-colleges-completion-progress.json');
  const audit = await readJson('data/national-official-page-enrichment-colleges-completion-audit.json');
  assert.equal(audit.institutionCount, EXPECTED_COLLEGES);
  assert.equal(audit.completedOfficialSourceEnrichedCount, EXPECTED_COLLEGES);
  assert.equal(audit.nameDisambiguatedCount, progress.nameDisambiguatedCount);
  assert.ok(audit.sourceExceptions.some(value => value.includes('AISHE Higher Education Directory')));
});

test('every AISHE college has a truthful national ledger state and unfinished deep review remains explicit', async () => {
  const [registryManifest, registryRows, ledger, summary] = await Promise.all([
    readJson('data/registry/aishe/search-manifest.json'),
    readJson('data/registry/aishe/search-index.json'),
    readJson('data/generated/institutions/national-enrichment-index.json'),
    readJson('data/generated/institutions/national-enrichment-summary.json')
  ]);

  const registryField = Object.fromEntries(registryManifest.searchIndex.schema.map((name, index) => [name, index]));
  const ledgerField = Object.fromEntries(ledger.schema.map((name, index) => [name, index]));
  const collegeCodes = registryRows
    .filter(row => row[registryField.categoryKey] === 'colleges' || /^C-/i.test(String(row[registryField.aisheCode] || '')))
    .map(row => String(row[registryField.aisheCode]).trim().toUpperCase());

  assert.equal(collegeCodes.length, EXPECTED_COLLEGES);
  assert.equal(new Set(collegeCodes).size, EXPECTED_COLLEGES);
  assert.equal(ledger.publicationControls.baselineCompletionIsNotDeepEnrichment, true);
  assert.equal(summary.completionContract.baselineCompletionIsNotDeepEnrichment, true);
  assert.ok(summary.counts.pendingDeepOfficialSourceReview > 0);

  const ledgerByCode = new Map(ledger.rows.map(row => [row[ledgerField.aisheCode], row]));
  let deepCount = 0;
  let pendingCount = 0;

  for (const code of collegeCodes) {
    const ledgerRow = ledgerByCode.get(code);
    assert.ok(ledgerRow, `missing national ledger row for ${code}`);
    assert.equal(ledgerRow[ledgerField.baselineStatus], 'complete', `baseline status for ${code}`);
    const evidenceTier = ledgerRow[ledgerField.evidenceTier];
    const reviewStatus = ledgerRow[ledgerField.reviewStatus];
    const nextAction = ledgerRow[ledgerField.nextAction];
    assert.ok(ALLOWED_EVIDENCE_TIERS.has(evidenceTier), `unsupported evidence tier ${evidenceTier} for ${code}`);
    assert.ok(reviewStatus, `missing review status for ${code}`);
    assert.ok(nextAction, `missing next action for ${code}`);

    if (evidenceTier === 'official-source-enriched') {
      deepCount += 1;
      assert.equal(reviewStatus, 'official-source-enriched', `deep review status for ${code}`);
      assert.equal(nextAction, 'scheduled-reverification', `deep next action for ${code}`);
    } else {
      pendingCount += 1;
      assert.notEqual(reviewStatus, 'official-source-enriched', `pending record cannot retain deep review status for ${code}`);
      assert.notEqual(nextAction, 'scheduled-reverification', `pending record cannot use deep reverification action for ${code}`);
    }
  }

  assert.equal(deepCount + pendingCount, EXPECTED_COLLEGES);
  assert.ok(pendingCount > 0, 'college evidence review must retain a real remaining queue');
  assert.ok(deepCount < EXPECTED_COLLEGES, 'baseline college coverage must not masquerade as universal deep enrichment');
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

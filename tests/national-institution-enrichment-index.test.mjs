import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

const expectedTotal = Number(process.env.SCHOLYN_PHASE1_EXPECTED_TOTAL || 71841);

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('national enrichment ledger covers every AISHE identity exactly once', async () => {
  const [registry, ledger, summary] = await Promise.all([
    readJson('data/registry/aishe/search-index.json'),
    readJson('data/generated/institutions/national-enrichment-index.json'),
    readJson('data/generated/institutions/national-enrichment-summary.json')
  ]);
  assert.equal(registry.length, expectedTotal);
  assert.equal(ledger.rows.length, expectedTotal);
  assert.equal(summary.counts.baselineEnrichedIdentities, expectedTotal);
  assert.equal(new Set(ledger.rows.map(row => row[0])).size, expectedTotal);
  assert.deepEqual(ledger.rows.map(row => row[0]), registry.map(row => String(row[0]).trim().toUpperCase()));
});

test('every institution has evidence, website, review, traceability and next-action states', async () => {
  const ledger = await readJson('data/generated/institutions/national-enrichment-index.json');
  for (const row of ledger.rows) {
    assert.equal(row[1], 'complete');
    assert.ok(row[2]);
    assert.ok(row[3]);
    assert.ok(row[6]);
    assert.ok(Number.isInteger(row[8]) && row[8] > 0);
    assert.ok(row[9]);
    assert.ok(row[10]);
  }
});

test('baseline completion is never misreported as nationwide deep enrichment', async () => {
  const [ledger, summary] = await Promise.all([
    readJson('data/generated/institutions/national-enrichment-index.json'),
    readJson('data/generated/institutions/national-enrichment-summary.json')
  ]);
  const deepRows = ledger.rows.filter(row => row[2] === 'official-source-enriched');
  assert.equal(ledger.publicationControls.baselineCompletionIsNotDeepEnrichment, true);
  assert.equal(summary.completionContract.baselineCompletionIsNotDeepEnrichment, true);
  assert.equal(summary.counts.deepOfficialSourceEnriched, deepRows.length);
  assert.ok(summary.counts.deepOfficialSourceEnriched < expectedTotal);
  assert.ok(summary.counts.pendingDeepOfficialSourceReview > 0);
  for (const row of deepRows) {
    assert.ok(row[4], `${row[0]} deep evidence requires a canonical record`);
    assert.equal(row[6], 'official-source-enriched');
    assert.equal(row[10], 'scheduled-reverification');
  }
});

test('known deep official-source record remains distinguishable from registry baseline', async () => {
  const ledger = await readJson('data/generated/institutions/national-enrichment-index.json');
  const agmc = ledger.rows.find(row => row[0] === 'C-9587');
  assert.ok(agmc, 'Expected AISHE C-9587 in the national ledger.');
  assert.equal(agmc[2], 'official-source-enriched');
  assert.equal(agmc[6], 'official-source-enriched');
});

test('national enrichment never converts pending evidence into unsupported claims', async () => {
  const [ledger, summary, policy] = await Promise.all([
    readJson('data/generated/institutions/national-enrichment-index.json'),
    readJson('data/generated/institutions/national-enrichment-summary.json'),
    readJson('data/national-institution-enrichment-policy.json')
  ]);
  assert.equal(ledger.publicationControls.automaticProgrammeClaims, false);
  assert.equal(ledger.publicationControls.automaticAdmissionClaims, false);
  assert.equal(ledger.publicationControls.automaticFeeClaims, false);
  assert.equal(ledger.publicationControls.automaticApprovalOrAccreditationClaims, false);
  assert.equal(ledger.publicationControls.automaticRankingPlacementSalaryOrOutcomeClaims, false);
  assert.equal(summary.completionContract.unsupportedClaimsPublished, false);
  assert.equal(policy.deepEnrichmentPolicy.automaticPublication, false);
});

test('nationwide enrichment preserves the existing UI design boundary', async () => {
  const [ledger, summary, policy] = await Promise.all([
    readJson('data/generated/institutions/national-enrichment-index.json'),
    readJson('data/generated/institutions/national-enrichment-summary.json'),
    readJson('data/national-institution-enrichment-policy.json')
  ]);
  assert.equal(ledger.publicationControls.changesUiDesign, false);
  assert.equal(summary.completionContract.uiDesignChanged, false);
  assert.equal(policy.completionCriteria.uiDesignChanges, 0);
});

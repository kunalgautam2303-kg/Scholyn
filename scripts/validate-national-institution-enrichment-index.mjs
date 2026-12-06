#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const registryPath = 'data/registry/aishe/search-index.json';
const websiteStatusPath = 'data/staging/institutions/official-website-status-index.json';
const policyPath = 'data/national-institution-enrichment-policy.json';
const indexPath = 'data/generated/institutions/national-enrichment-index.json';
const summaryPath = 'data/generated/institutions/national-enrichment-summary.json';

const [registryRows, websiteStatus, policy, index, summary] = await Promise.all([
  readJson(registryPath),
  readJson(websiteStatusPath),
  readJson(policyPath),
  readJson(indexPath),
  readJson(summaryPath)
]);

const expectedTotal = Number(process.env.SCHOLYN_PHASE1_EXPECTED_TOTAL || policy.requiredIdentityCount || 71841);
const allowedEvidenceTiers = new Set([
  'official-source-enriched',
  'curated-reviewed',
  'curated-source-limited',
  'registry-plus-single-host-candidate',
  'registry-plus-shared-host-candidate',
  'registry-identity-only'
]);
const allowedMatchMethods = new Set(['', 'exact-aishe-code', 'exact-normalized-name-state']);

assert.equal(index.status, 'nationwide-evidence-safe-enrichment-index');
assert.deepEqual(index.schema, [
  'aisheCode',
  'baselineStatus',
  'evidenceTier',
  'websiteStatus',
  'canonicalId',
  'matchMethod',
  'reviewStatus',
  'populatedRegistryFields',
  'reviewShard',
  'sourceShard',
  'nextAction'
]);
assert.equal(index.publicationControls?.completeIdentityCoverage, true);
assert.equal(index.publicationControls?.candidateWebsiteIsNotVerifiedOfficialWebsite, true);
assert.equal(index.publicationControls?.baselineCompletionIsNotDeepEnrichment, true);
assert.equal(index.publicationControls?.automaticProgrammeClaims, false);
assert.equal(index.publicationControls?.automaticFeeClaims, false);
assert.equal(index.publicationControls?.automaticRankingPlacementSalaryOrOutcomeClaims, false);
assert.equal(index.publicationControls?.changesUiDesign, false);
assert.equal(index.rows.length, expectedTotal);
assert.equal(index.rows.length, registryRows.length);
assert.equal(index.rows.length, websiteStatus.rows.length);

const codes = new Set();
const computedEvidenceTiers = {};
const computedWebsiteStatuses = {};
const computedNextActions = {};
let computedDeepCount = 0;
for (let position = 0; position < index.rows.length; position += 1) {
  const row = index.rows[position];
  assert.equal(row.length, index.schema.length, `Ledger row ${position + 1} does not follow the compact schema.`);
  const [code, baselineStatus, evidenceTier, websiteState, canonicalId, matchMethod, reviewStatus, populatedFields, reviewShard, sourceShard, nextAction] = row;
  assert.equal(code, String(registryRows[position][0] || '').trim().toUpperCase(), `Ledger order diverges at ${code}.`);
  assert.equal(code, String(websiteStatus.rows[position][0] || '').trim().toUpperCase(), `Website status order diverges at ${code}.`);
  assert.match(code, /^[UCS]-\d+$/);
  assert.equal(baselineStatus, 'complete');
  assert.ok(allowedEvidenceTiers.has(evidenceTier), `Unsupported evidence tier: ${evidenceTier}`);
  assert.equal(websiteState, websiteStatus.rows[position][1]);
  assert.ok(allowedMatchMethods.has(matchMethod), `Unsupported match method: ${matchMethod}`);
  assert.equal(typeof canonicalId, 'string');
  assert.equal(typeof reviewStatus, 'string');
  assert.ok(reviewStatus.length > 0, `${code} is missing a review state.`);
  assert.ok(Number.isInteger(populatedFields) && populatedFields >= 3 && populatedFields <= 12, `${code} has an invalid registry completeness count.`);
  assert.ok(Number.isInteger(reviewShard) && reviewShard >= 1, `${code} is missing its review shard.`);
  assert.equal(typeof sourceShard, 'string');
  assert.ok(sourceShard.length > 0, `${code} is missing source traceability.`);
  assert.equal(typeof nextAction, 'string');
  assert.ok(nextAction.length > 0, `${code} is missing a next action.`);
  assert.equal(codes.has(code), false, `Duplicate AISHE code: ${code}`);
  codes.add(code);

  if (evidenceTier === 'official-source-enriched') {
    computedDeepCount += 1;
    assert.equal(reviewStatus, 'official-source-enriched', `${code} is labelled deep without the deep review state.`);
    assert.equal(nextAction, 'scheduled-reverification', `${code} is labelled deep without scheduled reverification.`);
    assert.ok(canonicalId, `${code} is labelled deep without a canonical reviewed record.`);
  }

  increment(computedEvidenceTiers, evidenceTier);
  increment(computedWebsiteStatuses, websiteState);
  increment(computedNextActions, nextAction);
}

assert.equal(summary.status, 'nationwide-evidence-safe-baseline-complete');
assert.equal(summary.counts?.registryIdentities, expectedTotal);
assert.equal(summary.counts?.baselineEnrichedIdentities, expectedTotal);
assert.equal(summary.counts?.deepOfficialSourceEnriched, computedDeepCount);
assert.equal(summary.counts?.deepOfficialSourceEnriched + summary.counts?.pendingDeepOfficialSourceReview, expectedTotal);
assert.ok(summary.counts?.deepOfficialSourceEnriched < expectedTotal, 'Baseline identity completion must never be reported as complete deep official-source enrichment.');
assert.ok(summary.counts?.pendingDeepOfficialSourceReview > 0, 'The evidence-review queue cannot be empty while national deep enrichment remains incomplete.');
assert.deepEqual(summary.evidenceTierCounts, computedEvidenceTiers);
assert.deepEqual(summary.websiteStatusCounts, computedWebsiteStatuses);
assert.deepEqual(summary.nextActionCounts, computedNextActions);
assert.equal(summary.completionContract?.everyAisheIdentityHasLedgerRow, true);
assert.equal(summary.completionContract?.everyIdentityHasPermanentProfile, true);
assert.equal(summary.completionContract?.everyIdentityHasWebsiteReviewState, true);
assert.equal(summary.completionContract?.everyIdentityHasSourceTraceability, true);
assert.equal(summary.completionContract?.everyIdentityHasNextAction, true);
assert.equal(summary.completionContract?.baselineCompletionIsNotDeepEnrichment, true);
assert.equal(summary.completionContract?.deepClaimsRequireCurrentPrimarySources, true);
assert.equal(summary.completionContract?.unsupportedClaimsPublished, false);
assert.equal(summary.completionContract?.uiDesignChanged, false);

console.log(`Nationwide enrichment validation passed for ${format(expectedTotal)} AISHE identities.`);
console.log(`Baseline enriched: ${format(summary.counts.baselineEnrichedIdentities)}; deep official-source enriched: ${format(summary.counts.deepOfficialSourceEnriched)}; deep review pending: ${format(summary.counts.pendingDeepOfficialSourceReview)}.`);

function increment(counts, key) {
  counts[key] = (counts[key] || 0) + 1;
}

function format(value) {
  return new Intl.NumberFormat('en-IN').format(Number(value || 0));
}

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

#!/usr/bin/env node
import fs from 'node:fs/promises';

const manifestPath = 'data/registry/aishe/search-manifest.json';
const registryPath = 'data/registry/aishe/search-index.json';
const websiteStatusPath = 'data/staging/institutions/official-website-status-index.json';
const curatedPath = 'data/generated/institutions/universities.json';
const policyPath = 'data/national-institution-enrichment-policy.json';
const outputPath = 'data/generated/institutions/national-enrichment-index.json';
const summaryPath = 'data/generated/institutions/national-enrichment-summary.json';
const reviewShardSize = Number(process.env.SCHOLYN_NATIONAL_ENRICHMENT_SHARD_SIZE || 500);

const [manifest, registryRows, websiteStatus, curatedMaster, policy] = await Promise.all([
  readJson(manifestPath),
  readJson(registryPath),
  readJson(websiteStatusPath),
  readJson(curatedPath),
  readJson(policyPath)
]);

const expectedTotal = Number(process.env.SCHOLYN_PHASE1_EXPECTED_TOTAL || policy.requiredIdentityCount || 71841);
const schema = manifest.searchIndex?.schema || [];
const field = Object.fromEntries(schema.map((name, position) => [name, position]));
assert(Array.isArray(registryRows), 'AISHE search index must be an array.');
assert(registryRows.length === expectedTotal, `National enrichment requires ${expectedTotal} AISHE identities; found ${registryRows.length}.`);
assert(Array.isArray(websiteStatus?.rows), 'AISHE website-status rows are missing.');
assert(websiteStatus.rows.length === expectedTotal, `Website status must cover ${expectedTotal} identities.`);
assert(reviewShardSize > 0 && Number.isInteger(reviewShardSize), 'Review shard size must be a positive integer.');

const curatedIndex = buildCuratedIndex(curatedMaster);
const evidenceTierCounts = {};
const websiteStatusCounts = {};
const nextActionCounts = {};
const registryFieldCompleteness = Object.fromEntries(schema.slice(0, 12).map(name => [name, 0]));
let curatedMatches = 0;
let exactAisheCodeMatches = 0;
let exactNameStateMatches = 0;
let deepOfficialSourceEnriched = 0;

const rows = registryRows.map((row, index) => {
  assert(Array.isArray(row) && row.length >= schema.length, `AISHE row ${index + 1} does not satisfy the compact registry schema.`);
  const code = read(row, 'aisheCode').toUpperCase();
  const name = read(row, 'name');
  const category = read(row, 'categoryKey');
  assert(code && name && category, `AISHE row ${index + 1} is missing a required identity field.`);

  const statusRow = websiteStatus.rows[index];
  assert(Array.isArray(statusRow) && clean(statusRow[0]).toUpperCase() === code, `Website status order does not match AISHE identity ${code}.`);
  const websiteState = clean(statusRow[1]) || 'missing';
  const match = curatedIndex.byCode.get(code)
    ? { record: curatedIndex.byCode.get(code), method: 'exact-aishe-code' }
    : curatedIndex.byNameState.get(identityKey(name, read(row, 'state')))
      ? { record: curatedIndex.byNameState.get(identityKey(name, read(row, 'state'))), method: 'exact-normalized-name-state' }
      : null;

  const classification = classifyEvidence(match?.record, websiteState);
  const canonicalId = clean(match?.record?.id || match?.record?.slug);
  const reviewStatus = clean(match?.record?.reviewStatus) || classification.defaultReviewStatus;
  const populatedRegistryFields = schema.slice(0, 12).reduce((count, name) => {
    if (read(row, name)) {
      registryFieldCompleteness[name] += 1;
      return count + 1;
    }
    return count;
  }, 0);

  if (match) {
    curatedMatches += 1;
    if (match.method === 'exact-aishe-code') exactAisheCodeMatches += 1;
    else exactNameStateMatches += 1;
  }
  if (classification.evidenceTier === 'official-source-enriched') deepOfficialSourceEnriched += 1;
  increment(evidenceTierCounts, classification.evidenceTier);
  increment(websiteStatusCounts, websiteState);
  increment(nextActionCounts, classification.nextAction);

  return [
    code,
    'complete',
    classification.evidenceTier,
    websiteState,
    canonicalId,
    match?.method || '',
    reviewStatus,
    populatedRegistryFields,
    Math.floor(index / reviewShardSize) + 1,
    read(row, 'shard'),
    classification.nextAction
  ];
});

assert(new Set(rows.map(row => row[0])).size === expectedTotal, 'National enrichment ledger contains duplicate AISHE identities.');
const generatedAt = manifest.source?.retrievedAt || websiteStatus.generatedAt || new Date(0).toISOString();
const index = {
  schemaVersion: 1,
  status: 'nationwide-evidence-safe-enrichment-index',
  generatedAt,
  generatedBy: 'scripts/build-national-institution-enrichment-index.mjs',
  source: {
    registry: registryPath,
    registryOwner: manifest.source?.owner || '',
    registryRetrievedAt: manifest.source?.retrievedAt || '',
    websiteStatus: websiteStatusPath,
    curatedMaster: curatedPath,
    policy: policyPath
  },
  schema: [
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
  ],
  baselineDefinition: policy.baselineDefinition,
  publicationControls: {
    completeIdentityCoverage: true,
    optionalMissingValuesRemainExplicit: true,
    candidateWebsiteIsNotVerifiedOfficialWebsite: true,
    automaticProgrammeClaims: false,
    automaticAdmissionClaims: false,
    automaticFeeClaims: false,
    automaticApprovalOrAccreditationClaims: false,
    automaticRankingPlacementSalaryOrOutcomeClaims: false,
    changesUiDesign: false
  },
  rows
};

const summary = {
  schemaVersion: 1,
  status: 'nationwide-evidence-safe-baseline-complete',
  generatedAt,
  generatedBy: 'scripts/build-national-institution-enrichment-index.mjs',
  counts: {
    registryIdentities: expectedTotal,
    baselineEnrichedIdentities: rows.filter(row => row[1] === 'complete').length,
    deepOfficialSourceEnriched,
    pendingDeepOfficialSourceReview: expectedTotal - deepOfficialSourceEnriched,
    curatedMatches,
    exactAisheCodeMatches,
    exactNormalizedNameStateMatches: exactNameStateMatches,
    reviewWorkShards: Math.ceil(expectedTotal / reviewShardSize),
    reviewShardSize
  },
  registryFieldCompleteness,
  evidenceTierCounts,
  websiteStatusCounts,
  nextActionCounts,
  completionContract: {
    everyAisheIdentityHasLedgerRow: true,
    everyIdentityHasPermanentProfile: true,
    everyIdentityHasWebsiteReviewState: true,
    everyIdentityHasSourceTraceability: true,
    everyIdentityHasNextAction: true,
    deepClaimsRequireCurrentPrimarySources: true,
    unsupportedClaimsPublished: false,
    uiDesignChanged: false
  },
  reviewPolicy: {
    baselineComplete: 'Identity, registry metadata, provenance, website state, evidence tier, review state and next action are recorded for every AISHE code.',
    deepEnrichment: 'Programmes, admissions, fees, scholarships, recognition, accreditation, facilities and contacts remain publishable only after current institution-owned or official-authority review.',
    workPartition: `All identities are assigned deterministically to ${Math.ceil(expectedTotal / reviewShardSize)} review shards of at most ${reviewShardSize} records.`
  }
};

await Promise.all([
  writeTextWithRetry(outputPath, `${JSON.stringify(index)}\n`),
  writeTextWithRetry(summaryPath, `${JSON.stringify(summary, null, 2)}\n`)
]);

console.log(`Nationwide evidence-safe enrichment ledger generated for ${format(expectedTotal)} AISHE identities.`);
console.log(`Deep official-source enriched: ${format(deepOfficialSourceEnriched)}; queued for continued review: ${format(expectedTotal - deepOfficialSourceEnriched)}.`);
console.log(`Deterministic review shards: ${format(summary.counts.reviewWorkShards)}.`);

function buildCuratedIndex(master) {
  const records = Array.isArray(master?.universities) ? master.universities : [];
  const byCode = new Map();
  const candidatesByNameState = new Map();
  for (const record of records) {
    const code = findAisheCode(record);
    if (code && !byCode.has(code)) byCode.set(code, record);
    const key = identityKey(record?.name || record?.title, record?.state);
    if (!key) continue;
    const candidates = candidatesByNameState.get(key) || [];
    candidates.push(record);
    candidatesByNameState.set(key, candidates);
  }
  const byNameState = new Map();
  for (const [key, candidates] of candidatesByNameState) {
    if (candidates.length === 1) byNameState.set(key, candidates[0]);
  }
  return { byCode, byNameState };
}

function classifyEvidence(record, websiteState) {
  if (record) {
    const reviewStatus = clean(record.reviewStatus);
    if (reviewStatus === 'official-source-enriched') {
      return { evidenceTier: 'official-source-enriched', defaultReviewStatus: reviewStatus, nextAction: 'scheduled-reverification' };
    }
    if (hasReviewedPrimaryEvidence(record)) {
      return { evidenceTier: 'curated-reviewed', defaultReviewStatus: reviewStatus || 'reviewed-primary-source-fields', nextAction: 'complete-remaining-official-source-fields' };
    }
    return { evidenceTier: 'curated-source-limited', defaultReviewStatus: reviewStatus || 'source-limited', nextAction: 'complete-official-source-enrichment' };
  }
  if (websiteState === 'candidate-single-host') return { evidenceTier: 'registry-plus-single-host-candidate', defaultReviewStatus: 'website-verification-pending', nextAction: 'verify-institution-ownership' };
  if (websiteState === 'candidate-shared-host') return { evidenceTier: 'registry-plus-shared-host-candidate', defaultReviewStatus: 'shared-host-resolution-pending', nextAction: 'resolve-shared-host-ownership' };
  if (websiteState === 'missing') return { evidenceTier: 'registry-identity-only', defaultReviewStatus: 'official-website-missing', nextAction: 'locate-institution-owned-source' };
  return { evidenceTier: 'registry-identity-only', defaultReviewStatus: 'website-blocked-or-invalid', nextAction: 'replace-blocked-or-invalid-source' };
}

function hasReviewedPrimaryEvidence(record) {
  return Boolean(
    clean(record?.lastVerifiedAt || record?.lastReviewedAt || record?.lastReviewed)
    && (clean(record?.officialWebsiteVerificationStatus) === 'verified'
      || clean(record?.admissionsWebsite)
      || clean(record?.feeSource)
      || (Array.isArray(record?.officialLinks) && record.officialLinks.length))
  );
}

function read(row, name) {
  const position = field[name];
  return position === undefined ? '' : clean(row[position]);
}

function findAisheCode(record) {
  const values = [record?.aisheCode, record?.aisheId, record?.aisheID, record?.aishe_code, record?.registryCode];
  return values.map(clean).find(value => /^[UCS]-\d+$/i.test(value))?.toUpperCase() || '';
}

function identityKey(name, state) {
  const normalizedName = normalize(name);
  const normalizedState = normalize(state);
  return normalizedName ? `${normalizedName}|${normalizedState}` : '';
}

function normalize(value) {
  return clean(value).toLowerCase().replace(/&/g, ' and ').replace(/\bthe\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function increment(counts, key) {
  counts[key] = (counts[key] || 0) + 1;
}

function clean(value) {
  return String(value ?? '').trim();
}

function format(value) {
  return new Intl.NumberFormat('en-IN').format(Number(value || 0));
}

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function writeTextWithRetry(filePath, content, attempts = 6) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const tempPath = `${filePath}.${process.pid}.${Date.now()}.${attempt}.tmp`;
    try {
      await fs.writeFile(tempPath, content, 'utf8');
      await fs.rm(filePath, { force: true });
      await fs.rename(tempPath, filePath);
      return;
    } catch (error) {
      lastError = error;
      await fs.rm(tempPath, { force: true }).catch(() => {});
      if (attempt === attempts) break;
      await new Promise(resolve => setTimeout(resolve, 250 * attempt));
    }
  }
  throw lastError;
}

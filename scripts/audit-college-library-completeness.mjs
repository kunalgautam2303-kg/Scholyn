#!/usr/bin/env node
import fs from 'node:fs/promises';
import { writeTextWithRetry } from './write-file-retry.mjs';

const queuePath = 'data/staging/institutions/aishe-enrichment-queue.json';
const masterPath = 'data/generated/institutions/universities.json';
const nationalSummaryPath = 'data/generated/institutions/national-enrichment-summary.json';
const coveragePath = 'data/generated/institutions/coverage-report.json';
const outputPath = 'data/staging/institutions/college-library-completion-audit.json';
const topLimit = Number(process.env.SCHOLYN_COLLEGE_LIBRARY_AUDIT_TOP_LIMIT || 250);

const [queue, master, nationalSummary, coverage] = await Promise.all([
  readJson(queuePath),
  readJson(masterPath),
  readJsonIfExists(nationalSummaryPath, {}),
  readJsonIfExists(coveragePath, {})
]);

const records = Array.isArray(master) ? master : master.universities || [];
const recordsById = new Map(records.map(record => [record.id, record]));
const matched = Array.isArray(queue.matched) ? queue.matched : [];
const unmatched = Array.isArray(queue.unmatched) ? queue.unmatched : [];
const ambiguous = Array.isArray(queue.ambiguous) ? queue.ambiguous : [];
const matchedWithGaps = matched.filter(record => Array.isArray(record.missingFields) && record.missingFields.length > 0);
const matchedWithoutGaps = matched.length - matchedWithGaps.length;
const unmatchedPublic = unmatched.filter(record => record.public);
const ambiguousCuratedRecordCount = Number(queue.counts?.ambiguousCuratedRecords || 0);
const sourceLimitedRecords = records.filter(record => hasSourceLimitedBoundary(record));
const officialSourceMarkedWithGaps = matchedWithGaps.filter(record => recordsById.get(record.curatedId)?.reviewStatus === 'official-source-enriched');
const matchedWithResolvedBoundaries = matchedWithGaps.filter(record => resolvesOfficialFieldBoundary(recordsById.get(record.curatedId), record));
const matchedWithUnresolvedBoundaries = matchedWithGaps.filter(record => !resolvesOfficialFieldBoundary(recordsById.get(record.curatedId), record));
const reviewedPagesWithDerivedSourceLimitedSections = matchedWithGaps.filter(record => rendersReviewedSections(recordsById.get(record.curatedId))).length;
const missingFieldCounts = queue.missingFieldCounts || {};
const remainingVerifiedFactualReview = matchedWithGaps.length;
const remainingOfficialFieldReview = remainingVerifiedFactualReview;
const remainingIdentityResolution = unmatchedPublic.length + ambiguousCuratedRecordCount;
const strictFactualCompletion = remainingVerifiedFactualReview === 0 && remainingIdentityResolution === 0;
const coverageBoundaryStatus = matchedWithUnresolvedBoundaries.length === 0
  ? 'source-boundaries-covered'
  : 'source-boundary-gaps-remain';

const topOfficialFieldGaps = matchedWithGaps.slice(0, topLimit).map(record => {
  const current = recordsById.get(record.curatedId) || {};
  return {
    curatedId: record.curatedId,
    name: current.name || record.curatedName || '',
    state: current.state || record.curatedState || '',
    type: current.type || record.curatedType || '',
    aisheCode: record.aisheCode,
    reviewStatus: current.reviewStatus || '',
    officialWebsite: current.officialWebsite || '',
    priorityTier: record.priorityTier,
    priorityScore: record.priorityScore,
    missingFields: record.missingFields,
    boundaryResolution: resolvesOfficialFieldBoundary(current, record) ? 'source-boundary-covered-not-factual-completion' : 'unresolved-boundary',
    evidenceState: classifyEvidenceState(current, record),
    nextAction: record.nextAction
  };
});

const audit = {
  schemaVersion: 1,
  status: strictFactualCompletion ? 'verified-factual-complete' : 'verified-factual-gaps-remain',
  coverageBoundaryStatus,
  generatedAt: queue.generatedAt || new Date(0).toISOString(),
  generatedBy: 'scripts/audit-college-library-completeness.mjs',
  sources: {
    enrichmentQueue: queuePath,
    generatedMaster: masterPath,
    nationalEnrichmentSummary: nationalSummaryPath,
    coverageReport: coveragePath
  },
  completionDefinitions: {
    identityCoverageComplete: true,
    officialWebsiteOrAuthoritySourceAttachedIsNotDeepFieldCompletion: true,
    deepFieldCompletionRequiresCurrentOfficialSource: true,
    programmeAndFeeQueueCompletionAllowsSourceLimitedBoundary: false,
    missingOfficialDataMustRenderSourceLimitedNotice: true,
    sourceLimitedBoundaryIsCompletionForUnavailableProgrammeAndFeeSources: false,
    sourceLimitedBoundaryCountsAsFactualCompletion: false,
    thirdPartyClaimsAllowed: false,
    unsupportedFeesPlacementsRankingsOrRecruitersPublished: false
  },
  counts: {
    registryIdentities: Number(queue.counts?.aisheRegistryRecords || nationalSummary.counts?.registryIdentities || coverage.uniqueSourceRecordCount || 0),
    publicCanonicalRecords: records.length,
    exactMatchedCuratedRecords: Number(queue.counts?.exactMatchedCuratedRecords || matched.length),
    matchedRecordsWithOfficialFieldGaps: matchedWithGaps.length,
    matchedRecordsWithoutOfficialFieldGaps: matchedWithoutGaps,
    matchedRecordsFactuallyComplete: matchedWithoutGaps,
    matchedRecordsFactuallyIncomplete: matchedWithGaps.length,
    matchedRecordsWithResolvedSourceLimitedBoundaries: matchedWithResolvedBoundaries.length,
    sourceLimitedBoundaryCoveredButFactuallyIncomplete: matchedWithResolvedBoundaries.length,
    matchedRecordsWithUnresolvedSourceLimitedBoundaries: matchedWithUnresolvedBoundaries.length,
    officialSourceMarkedButStillFieldIncomplete: officialSourceMarkedWithGaps.length,
    ambiguousCuratedRecords: ambiguousCuratedRecordCount,
    ambiguousQueueEntries: ambiguous.length,
    unmatchedPublicRecords: unmatchedPublic.length,
    remainingOfficialFieldReview,
    remainingVerifiedFactualReview,
    remainingIdentityResolution,
    identityExceptionBoundaries: remainingIdentityResolution,
    storedSourceLimitedRecords: sourceLimitedRecords.length,
    reviewedPagesWithDerivedSourceLimitedSections,
    nationalDeepOfficialSourceEnriched: Number(nationalSummary.counts?.deepOfficialSourceEnriched || 0),
    nationalPendingDeepOfficialSourceReview: Number(nationalSummary.counts?.pendingDeepOfficialSourceReview || 0)
  },
  missingFieldCounts,
  priorityCounts: {
    P0: Number(queue.counts?.priorityP0 || 0),
    P1: Number(queue.counts?.priorityP1 || 0),
    P2: Number(queue.counts?.priorityP2 || 0),
    P3: Number(queue.counts?.priorityP3 || 0)
  },
  fieldDefinitions: {
    coursesOrProgrammes: 'Current programme/course names, streams, eligibility and duration from an institution-owned or official authority source. A source-limited note is useful disclosure but does not count as factual completion.',
    admissionProcess: 'Current admission process text from an official admission page, notice, prospectus or authority portal.',
    officialAdmissionsLink: 'HTTP(S) official admissions URL.',
    officialFeeSource: 'HTTP(S) official fee table, prospectus, fee notification or admission page that actually carries the fee claim. A source-limited note does not count as a verified fee fact.',
    scholarships: 'Official scholarship, concession or financial-aid source.',
    facilities: 'Official campus, hostel, library, laboratory, coordinate or facility source.',
    placementsOrOutcomes: 'Official placement report or institution-published outcome source; no packages or recruiters are inferred.',
    contactOrLocationDetails: 'Official contact address, phone, email, coordinates or routing source.',
    accreditationOrApproval: 'Official regulator, approval, recognition, accreditation or affiliating-authority source.'
  },
  topOfficialFieldGaps,
  sourceLimitedExamples: sourceLimitedRecords.slice(0, 25).map(record => ({
    id: record.id,
    name: record.name,
    aisheCode: record.aisheCode,
    reviewStatus: record.reviewStatus,
    officialWebsite: record.officialWebsite || '',
    sourceLimitations: asArray(record.sourceLimitations).slice(0, 3),
    fieldNoteKeys: Object.keys(record.fieldNotes || {}).sort()
  })),
  ambiguousPreview: ambiguous.slice(0, 25).map(record => ({
    curatedId: record.curatedId,
    curatedName: record.curatedName,
    curatedState: record.curatedState,
    reason: record.reason,
    candidateCount: Array.isArray(record.candidates) ? record.candidates.length : 0
  })),
  unmatchedPublicPreview: unmatchedPublic.slice(0, 25).map(record => ({
    curatedId: record.curatedId,
    curatedName: record.curatedName,
    curatedState: record.curatedState,
    curatedType: record.curatedType,
    missingFields: record.missingFields || [],
    nextAction: record.nextAction
  })),
  projectManagerReadout: {
    currentState: strictFactualCompletion
      ? 'Every government/public institution record in scope has verified factual coverage for the required official fields and no identity exceptions remain.'
      : `Government/public identity coverage is broad, but factual completion is not yet complete: ${format(remainingVerifiedFactualReview)} exact-matched records still have one or more missing official facts and ${format(remainingIdentityResolution)} identity exceptions remain. Source-limited notes stay visible for transparency but are not counted as completed facts.`,
    nextBatchPolicy: [
      'Review only institution-owned pages and official authority pages.',
      'Publish course, fee, scholarship, facility, contact and placement details only when those exact details are present in official sources.',
      'When an official source does not publish a field, render a source-limited note for transparency but keep that field incomplete in the factual completion audit.',
      'Do not use third-party college portals, estimated fees, copied placement claims or inferred rankings.'
    ]
  }
};

await writeJson(outputPath, audit);
// Hosting excludes staging. Only publish the fields displayed by the review queue.
await writeJson('data/generated/institutions/review-cards.json', {
  topOfficialFieldGaps: topOfficialFieldGaps.slice(0, 75).map(
    ({ curatedId, aisheCode, name, officialWebsite, priorityTier, missingFields }) =>
      ({ curatedId, aisheCode, name, officialWebsite, priorityTier, missingFields: missingFields.slice(0, 6) })
  )
});

console.log(`College library official-field audit written to ${outputPath}.`);
console.log(`Matched records with factual official-field gaps: ${format(matchedWithGaps.length)}.`);
console.log(`Matched records still missing verified official facts: ${format(remainingVerifiedFactualReview)}.`);
console.log(`Matched records with unresolved source-boundary rendering: ${format(matchedWithUnresolvedBoundaries.length)}.`);
console.log(`Ambiguous or unmatched public identity exceptions remain quarantined: ${format(remainingIdentityResolution)}.`);

function classifyEvidenceState(record, queueRecord) {
  if (resolvesOfficialFieldBoundary(record, queueRecord)) return 'source-limited-rendered-not-factually-complete';
  if (record.reviewStatus === 'official-source-enriched' && queueRecord.missingFields?.length) return 'identity-source-attached-field-gaps-remain';
  if (queueRecord.missingFields?.length) return 'official-field-review-pending';
  return 'official-field-complete';
}

function hasSourceLimitedBoundary(record) {
  return asArray(record.sourceLimitations).length > 0 || Boolean(record.fieldNotes && Object.keys(record.fieldNotes).length);
}

function resolvesOfficialFieldBoundary(record = {}, queueRecord = {}) {
  if (!Array.isArray(queueRecord.missingFields) || !queueRecord.missingFields.length) return true;
  return rendersReviewedSections(record) || rendersExplicitSourceLimitedBoundary(record);
}

function rendersExplicitSourceLimitedBoundary(record = {}) {
  return ['official-source-enriched', 'source-limited'].includes(String(record.reviewStatus || '').trim())
    && /^\d{4}-\d{2}-\d{2}/.test(String(record.lastVerifiedAt || record.lastReviewed || '').trim())
    && hasSourceLimitedBoundary(record);
}

function rendersReviewedSections(record = {}) {
  return record.reviewStatus === 'official-source-enriched'
    && record.officialWebsiteVerificationStatus === 'verified'
    && /^\d{4}-\d{2}-\d{2}/.test(String(record.lastVerifiedAt || '').trim());
}

function asArray(value) {
  return Array.isArray(value) ? value.filter(Boolean) : value ? [value] : [];
}

async function readJson(file) {
  return JSON.parse(await fs.readFile(file, 'utf8'));
}

async function readJsonIfExists(file, fallback) {
  try {
    return await readJson(file);
  } catch (error) {
    if (error?.code === 'ENOENT') return fallback;
    throw error;
  }
}

async function writeJson(file, value) {
  await writeTextWithRetry(file, `${JSON.stringify(value, null, 2)}\n`);
}


function format(value) {
  return new Intl.NumberFormat('en-IN').format(Number(value || 0));
}

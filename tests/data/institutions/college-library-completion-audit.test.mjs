import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const auditPath = 'data/staging/institutions/college-library-completion-audit.json';
const queuePath = 'data/staging/institutions/aishe-enrichment-queue.json';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('college library completion audit mirrors the official field queue', { skip: __skipIfMissing('data/staging/institutions/college-library-completion-audit.json') }, async () => {
  const [audit, queue] = await Promise.all([readJson(auditPath), readJson(queuePath)]);
  const matched = queue.matched || [];
  const unmatchedPublic = (queue.unmatched || []).filter(record => record.public);
  const matchedWithGaps = matched.filter(record => Array.isArray(record.missingFields) && record.missingFields.length);
  const identityExceptions = unmatchedPublic.length + Number(queue.counts.ambiguousCuratedRecords || 0);

  assert.equal(audit.status, audit.counts.remainingVerifiedFactualReview === 0 && audit.counts.remainingIdentityResolution === 0 ? 'verified-factual-complete' : 'verified-factual-gaps-remain');
  assert.equal(audit.counts.matchedRecordsWithOfficialFieldGaps, matchedWithGaps.length);
  assert.equal(
    audit.counts.matchedRecordsWithResolvedSourceLimitedBoundaries + audit.counts.matchedRecordsWithUnresolvedSourceLimitedBoundaries,
    matchedWithGaps.length
  );
  assert.equal(audit.counts.unmatchedPublicRecords, unmatchedPublic.length);
  assert.equal(audit.counts.ambiguousCuratedRecords, queue.counts.ambiguousCuratedRecords);
  assert.equal(audit.counts.remainingOfficialFieldReview, matchedWithGaps.length);
  assert.equal(audit.counts.remainingVerifiedFactualReview, matchedWithGaps.length);
  assert.equal(audit.counts.matchedRecordsFactuallyIncomplete, matchedWithGaps.length);
  assert.equal(audit.counts.matchedRecordsFactuallyComplete, matched.length - matchedWithGaps.length);
  assert.equal(audit.counts.remainingIdentityResolution, identityExceptions);
  assert.equal(audit.counts.identityExceptionBoundaries, identityExceptions);
  assert.deepEqual(audit.missingFieldCounts, queue.missingFieldCounts);
  assert.deepEqual(audit.topOfficialFieldGaps.map(record => record.curatedId), matchedWithGaps.slice(0, audit.topOfficialFieldGaps.length).map(record => record.curatedId));
});

test('audit separates factual field gaps from completed source-limited boundaries', { skip: __skipIfMissing('data/staging/institutions/college-library-completion-audit.json') }, async () => {
  const audit = await readJson(auditPath);

  assert.equal(audit.completionDefinitions.identityCoverageComplete, true);
  assert.equal(audit.completionDefinitions.officialWebsiteOrAuthoritySourceAttachedIsNotDeepFieldCompletion, true);
  assert.equal(audit.completionDefinitions.deepFieldCompletionRequiresCurrentOfficialSource, true);
  assert.equal(audit.completionDefinitions.programmeAndFeeQueueCompletionAllowsSourceLimitedBoundary, false);
  assert.equal(audit.completionDefinitions.sourceLimitedBoundaryIsCompletionForUnavailableProgrammeAndFeeSources, false);
  assert.equal(audit.completionDefinitions.sourceLimitedBoundaryCountsAsFactualCompletion, false);
  assert.equal(audit.completionDefinitions.thirdPartyClaimsAllowed, false);
  assert.ok(audit.counts.matchedRecordsWithOfficialFieldGaps > 0, 'current nationwide library should not be falsely declared factually complete while official fields are missing');
  assert.equal(audit.counts.remainingVerifiedFactualReview, audit.counts.matchedRecordsWithOfficialFieldGaps);
  assert.equal(audit.status, 'verified-factual-gaps-remain');
  assert.match(audit.projectManagerReadout.currentState, /not yet complete/i);
  assert.match(audit.projectManagerReadout.currentState, /Source-limited notes/i);
});

test('source-limited records are reported with visible field-note keys', { skip: __skipIfMissing('data/staging/institutions/college-library-completion-audit.json') }, async () => {
  const audit = await readJson(auditPath);
  const example = audit.sourceLimitedExamples.find(record => record.reviewStatus === 'official-source-enriched');

  assert.ok(example, 'At least one official-source source-limited example should be included');
  assert.equal(example.reviewStatus, 'official-source-enriched');
  assert.ok(example.sourceLimitations.length > 0);
  assert.ok(example.sourceLimitations.every(note => !/AISHE-listed|jpcollege\.in\.com/.test(note)));
  for (const key of ['programs', 'fees', 'placements', 'facilities']) {
    assert.ok(example.fieldNoteKeys.includes(key), `missing ${key} field note`);
  }
});

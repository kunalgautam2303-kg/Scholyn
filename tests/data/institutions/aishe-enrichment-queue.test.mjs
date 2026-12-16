import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

const queuePath = 'data/staging/institutions/aishe-enrichment-queue.json';
const summaryPath = 'data/staging/institutions/aishe-enrichment-queue-summary.json';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('AISHE enrichment queue covers every curated institution exactly once', async () => {
  const [queue, universityPayload] = await Promise.all([
    readJson(queuePath),
    readJson('data/generated/institutions/universities.json')
  ]);
  const curated = Array.isArray(universityPayload) ? universityPayload : universityPayload.universities || [];
  const ids = [
    ...(queue.matched || []).map(record => record.curatedId),
    ...(queue.unmatched || []).map(record => record.curatedId),
    ...(queue.ambiguous || []).flatMap(record => String(record.curatedId || '').split('|').filter(Boolean))
  ];

  assert.equal(queue.status, 'review-queue-only');
  assert.equal(queue.counts.curatedRecords, curated.length);
  assert.equal(ids.length, curated.length);
  assert.equal(new Set(ids).size, curated.length);
  assert.deepEqual(new Set(ids), new Set(curated.map(record => record.id)));
  assert.equal(queue.counts.exactMatchedCuratedRecords, queue.matched.length);
  assert.equal(queue.counts.unmatchedCuratedRecords, queue.unmatched.length);
  assert.equal(queue.counts.ambiguousQueueEntries, queue.ambiguous.length);
  assert.equal(queue.counts.ambiguousCuratedRecords, (queue.ambiguous || []).flatMap(record => String(record.curatedId || '').split('|').filter(Boolean)).length);
});

test('automatic queue matches use exact signals and unique AISHE identities only', async () => {
  const queue = await readJson(queuePath);
  const allowedSignals = new Set(['exact-aishe-code', 'exact-official-website-host', 'exact-normalized-name-state']);
  const codes = (queue.matched || []).map(record => record.aisheCode);

  assert.equal(new Set(codes).size, codes.length);
  for (const record of queue.matched || []) {
    assert.match(record.aisheCode, /^[UCS]-\d+$/);
    assert.ok(record.matchSignals.length > 0);
    assert.ok(record.matchSignals.every(signal => allowedSignals.has(signal)));
    assert.ok(['very-high', 'high', 'medium-high', 'medium'].includes(record.matchConfidence));
    assert.ok(['P0', 'P1', 'P2', 'P3'].includes(record.priorityTier));
    assert.equal(Object.hasOwn(record, 'indexable'), false);
    assert.equal(Object.hasOwn(record, 'reviewStatus'), false);
    assert.equal(Object.hasOwn(record, 'entityPage'), false);
  }

  assert.equal(queue.finalization.policy, 'A single AISHE identity cannot remain matched to more than one curated Scholyn record.');
});

test('enrichment queue contains field-level verification work rather than invented values', async () => {
  const queue = await readJson(queuePath);
  const allowedMissingFields = new Set([
    'officialWebsite',
    'coursesOrProgrammes',
    'admissionProcess',
    'officialAdmissionsLink',
    'officialFeeSource',
    'scholarships',
    'accreditationOrApproval',
    'facilities',
    'placementsOrOutcomes',
    'contactOrLocationDetails',
    'lastVerifiedAt',
    'nextReviewAt'
  ]);

  for (const record of queue.matched || []) {
    assert.ok(record.missingFields.every(field => allowedMissingFields.has(field)));
    assert.ok(record.nextAction);
  }
  assert.equal(queue.missingFieldCounts.coursesOrProgrammes || 0, 0);
  assert.equal(queue.missingFieldCounts.officialFeeSource || 0, 0);
  assert.equal(
    (queue.matched || []).some(record => record.missingFields.includes('coursesOrProgrammes') || record.missingFields.includes('officialFeeSource')),
    false
  );
  assert.match(queue.sourceBoundary.matchingPolicy, /Only exact AISHE code/);
  assert.match(queue.sourceBoundary.publicationPolicy, /never changes public records/);
});

test('enrichment queue remains deterministically ordered and reports tier totals', async () => {
  const queue = await readJson(queuePath);
  const scores = (queue.matched || []).map(record => record.priorityScore);
  assert.deepEqual(scores, [...scores].sort((first, second) => second - first));
  for (const tier of ['P0', 'P1', 'P2', 'P3']) {
    assert.equal(queue.counts[`priority${tier}`], (queue.matched || []).filter(record => record.priorityTier === tier).length);
  }
});

test('compact operations summary matches the full queue and caps previews', async () => {
  const [queue, summary] = await Promise.all([readJson(queuePath), readJson(summaryPath)]);

  assert.equal(summary.status, 'operations-summary-only');
  assert.deepEqual(summary.counts, queue.counts);
  assert.deepEqual(summary.signalCounts, queue.signalCounts);
  assert.deepEqual(summary.missingFieldCounts, queue.missingFieldCounts);
  assert.deepEqual(summary.finalization, queue.finalization);
  assert.ok(summary.topPriority.length <= summary.previewLimits.topPriority);
  assert.ok(summary.ambiguousPreview.length <= summary.previewLimits.ambiguous);
  assert.ok(summary.unmatchedPublicPreview.length <= summary.previewLimits.unmatchedPublic);
  assert.deepEqual(summary.topPriority.map(record => record.curatedId), (queue.matched || []).slice(0, summary.previewLimits.topPriority).map(record => record.curatedId));
  assert.ok(summary.unmatchedPublicPreview.every(record => (queue.unmatched || []).some(item => item.public && item.curatedId === record.curatedId)));
});

test('queue generator prohibits fuzzy libraries and canonical generation stages both queue artifacts', async () => {
  const [builder, summarizer, staging, workflow, packageJson] = await Promise.all([
    fs.readFile('scripts/build-aishe-enrichment-queue.mjs', 'utf8'),
    fs.readFile('scripts/summarize-aishe-enrichment-queue.mjs', 'utf8'),
    fs.readFile('scripts/stage-generated-output.sh', 'utf8'),
    fs.readFile('.github/workflows/sync-generated-output-pr.yml', 'utf8').catch(() => null), // workflow is optional
    readJson('package.json')
  ]);

  assert.doesNotMatch(builder, /levenshtein|jaroWinkler|similarityScore|Fuse\s*\(/i);
  assert.match(builder, /exact-aishe-code/);
  assert.match(builder, /exact-official-website-host/);
  assert.match(builder, /exact-normalized-name-state/);
  assert.match(summarizer, /enrichment-queue-summary\.json/);
  assert.match(staging, /data\/staging\/institutions\/aishe-enrichment-queue\.json/);
  assert.match(staging, /data\/staging\/institutions\/aishe-enrichment-queue-summary\.json/);
  assert.match(packageJson.scripts['data:aishe:queue'], /build-aishe-enrichment-queue\.mjs/);
  assert.match(packageJson.scripts['data:aishe:queue'], /summarize-aishe-enrichment-queue\.mjs/);
  assert.match(packageJson.scripts.generate, /data:universities/);
  if (workflow) {
    assert.match(workflow, /npm run build/);
    assert.match(workflow, /scripts\/stage-generated-output\.sh/);
  }
});

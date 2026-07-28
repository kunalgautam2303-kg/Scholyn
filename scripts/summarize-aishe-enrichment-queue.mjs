#!/usr/bin/env node
import fs from 'node:fs/promises';

const queuePath = 'data/staging/institutions/aishe-enrichment-queue.json';
const outputPath = 'data/staging/institutions/aishe-enrichment-queue-summary.json';
const queue = JSON.parse(await fs.readFile(queuePath, 'utf8'));

const topPriority = (queue.matched || []).slice(0, 50).map(record => ({
  curatedId: record.curatedId,
  curatedName: record.curatedName,
  curatedState: record.curatedState,
  aisheCode: record.aisheCode,
  matchSignals: record.matchSignals,
  matchConfidence: record.matchConfidence,
  priorityTier: record.priorityTier,
  priorityScore: record.priorityScore,
  missingFields: record.missingFields,
  nextAction: record.nextAction
}));

const ambiguousPreview = (queue.ambiguous || []).slice(0, 25).map(record => ({
  curatedId: record.curatedId,
  curatedName: record.curatedName,
  curatedState: record.curatedState,
  reason: record.reason,
  candidates: (record.candidates || []).slice(0, 10)
}));

const unmatchedPublicPreview = (queue.unmatched || [])
  .filter(record => record.public)
  .slice(0, 25)
  .map(record => ({
    curatedId: record.curatedId,
    curatedName: record.curatedName,
    curatedState: record.curatedState,
    curatedType: record.curatedType,
    missingFields: record.missingFields,
    nextAction: record.nextAction
  }));

const summary = {
  status: 'operations-summary-only',
  generatedAt: queue.generatedAt,
  generatedBy: 'scripts/summarize-aishe-enrichment-queue.mjs',
  sourceQueue: queuePath,
  sourceBoundary: queue.sourceBoundary,
  counts: queue.counts,
  signalCounts: queue.signalCounts,
  missingFieldCounts: queue.missingFieldCounts,
  finalization: queue.finalization,
  previewLimits: {
    topPriority: 50,
    ambiguous: 25,
    unmatchedPublic: 25
  },
  topPriority,
  ambiguousPreview,
  unmatchedPublicPreview
};

await fs.writeFile(outputPath, `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
console.log(`AISHE enrichment summary generated: ${topPriority.length} priority previews, ${ambiguousPreview.length} ambiguity previews, ${unmatchedPublicPreview.length} unmatched-public previews.`);

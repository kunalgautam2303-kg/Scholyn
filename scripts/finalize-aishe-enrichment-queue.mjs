#!/usr/bin/env node
import fs from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const queuePath = 'data/staging/institutions/aishe-enrichment-queue.json';

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await main();
}

async function main() {
  const queue = JSON.parse(await fs.readFile(queuePath, 'utf8'));
  finalizeAisheEnrichmentQueue(queue);

  await writeTextWithRetry(queuePath, `${JSON.stringify(queue)}\n`);
  console.log(`AISHE enrichment queue finalized: ${queue.matched.length} matched; ${queue.counts.ambiguousCuratedRecords} curated records ambiguous; ${queue.finalization.duplicateAisheCodesQuarantined} duplicate AISHE codes quarantined.`);
}

export function finalizeAisheEnrichmentQueue(queue) {
  const byAisheCode = new Map();

  for (const record of queue.matched || []) {
    const values = byAisheCode.get(record.aisheCode) || [];
    values.push(record);
    byAisheCode.set(record.aisheCode, values);
  }

  const duplicateCodes = new Set([...byAisheCode.entries()].filter(([, records]) => records.length > 1).map(([code]) => code));
  if (duplicateCodes.size) {
    const retained = [];
    for (const record of queue.matched || []) {
      if (!duplicateCodes.has(record.aisheCode)) retained.push(record);
    }

    for (const code of [...duplicateCodes].sort()) {
      const collisions = byAisheCode.get(code) || [];
      queue.ambiguous.push({
        curatedId: collisions.map(record => record.curatedId).join('|'),
        curatedName: collisions.map(record => record.curatedName).join(' / '),
        curatedState: collisions.map(record => record.curatedState).filter(Boolean).join(' / '),
        reason: 'One AISHE identity matched multiple curated Scholyn records; all candidates were removed from automatic enrichment.',
        candidates: collisions.map(record => ({
          aisheCode: record.aisheCode,
          name: record.aisheName,
          state: record.aisheState,
          district: record.aisheDistrict,
          signals: record.matchSignals,
          curatedId: record.curatedId,
          curatedName: record.curatedName
        }))
      });
    }
    queue.matched = retained;
  }

  queue.ambiguous.sort((first, second) => String(first.curatedName || '').localeCompare(String(second.curatedName || '')));
  const ambiguousCuratedIds = queue.ambiguous.flatMap(record => String(record.curatedId || '').split('|').filter(Boolean));
  queue.counts.exactMatchedCuratedRecords = queue.matched.length;
  queue.counts.ambiguousQueueEntries = queue.ambiguous.length;
  queue.counts.ambiguousCuratedRecords = ambiguousCuratedIds.length;
  queue.counts.publicMatchedRecords = queue.matched.filter(record => record.public).length;
  for (const tier of ['P0', 'P1', 'P2', 'P3']) {
    queue.counts[`priority${tier}`] = queue.matched.filter(record => record.priorityTier === tier).length;
  }
  queue.signalCounts = countSignals(queue.matched);
  queue.missingFieldCounts = countMissingFields(queue.matched);
  queue.finalization = {
    duplicateAisheCodesQuarantined: duplicateCodes.size,
    policy: 'A single AISHE identity cannot remain matched to more than one curated Scholyn record.'
  };
  queue.matched = queue.matched.map(record => ({
    curatedId: record.curatedId,
    public: record.public,
    aisheCode: record.aisheCode,
    matchSignals: record.matchSignals,
    matchConfidence: record.matchConfidence,
    missingFields: record.missingFields,
    priorityScore: record.priorityScore,
    priorityTier: record.priorityTier,
    nextAction: record.nextAction
  }));
}

function countSignals(records) {
  const counts = {};
  for (const record of records) for (const signal of record.matchSignals || []) counts[signal] = (counts[signal] || 0) + 1;
  return Object.fromEntries(Object.entries(counts).sort((first, second) => second[1] - first[1] || first[0].localeCompare(second[0])));
}

function countMissingFields(records) {
  const counts = {};
  for (const record of records) for (const field of record.missingFields || []) counts[field] = (counts[field] || 0) + 1;
  return Object.fromEntries(Object.entries(counts).sort((first, second) => second[1] - first[1] || first[0].localeCompare(second[0])));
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

#!/usr/bin/env node
import fs from 'node:fs/promises';

const queuePath = 'data/staging/institutions/aishe-enrichment-queue.json';
const queue = JSON.parse(await fs.readFile(queuePath, 'utf8'));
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

await fs.writeFile(queuePath, `${JSON.stringify(queue, null, 2)}\n`, 'utf8');
console.log(`AISHE enrichment queue finalized: ${queue.matched.length} matched; ${ambiguousCuratedIds.length} curated records ambiguous; ${duplicateCodes.size} duplicate AISHE codes quarantined.`);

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

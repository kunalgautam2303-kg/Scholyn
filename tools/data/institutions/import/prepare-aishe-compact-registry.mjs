#!/usr/bin/env node
import fs from 'node:fs/promises';

const fullManifestPath = 'data/registry/aishe/manifest.json';
const compactManifestPath = 'data/registry/aishe/search-manifest.json';
const full = JSON.parse(await fs.readFile(fullManifestPath, 'utf8'));

const compact = {
  schemaVersion: 1,
  mode: 'compact-registry-search',
  source: full.source,
  searchIndex: full.searchIndex,
  counts: full.counts,
  liveCountSummary: full.liveCountSummary,
  userSuppliedSnapshot: full.userSuppliedSnapshot,
  discrepancies: full.discrepancies || [],
  publicationControls: {
    registryOnly: true,
    generateEntityPages: false,
    includeInSitemaps: false,
    mergePolicy: 'Exact curated matches may be suppressed from registry results; AISHE-only records never replace curated Scholyn records.',
    volatileClaims: 'Courses, fees, admissions, approval, accreditation, intake, rankings, placements and outcomes require separate current primary-source verification.'
  },
  performanceControls: {
    searchExecution: 'Web Worker',
    blankQueryReturnsRecords: false,
    minimumQueryCharacters: 2,
    maximumReturnedResults: 100,
    fullStateShardsLoadedByVisitors: false
  }
};

if (!compact.source?.url || !compact.searchIndex?.records || !compact.counts?.total) {
  throw new Error('Full AISHE manifest is missing required source, index or count fields.');
}
if (compact.searchIndex.records !== compact.counts.total) {
  throw new Error('AISHE search-index and total counts do not match.');
}

await fs.writeFile(compactManifestPath, `${JSON.stringify(compact, null, 2)}\n`, 'utf8');
console.log(`Prepared compact AISHE manifest for ${compact.counts.total.toLocaleString('en-IN')} registry entries.`);

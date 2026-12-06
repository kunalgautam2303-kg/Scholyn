#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const OUTPUT_DIR = path.resolve(process.env.SCHOLYN_PHASE1_OUTPUT || '_site');
const EXPECTED_SOURCE_TOTAL = Number(process.env.SCHOLYN_PHASE1_EXPECTED_TOTAL || 71841);
const PUBLICATION_INDEX = path.join(ROOT, 'data/generated/institutions/publication-index.json');
const PUBLICATION_COPY = path.join(OUTPUT_DIR, 'data/generated/institutions/publication-index.json');
const PHASE1_DIRECTORY = path.join(OUTPUT_DIR, 'institutions');

const [publication, coverage, homepage] = await Promise.all([
  readJson(PUBLICATION_INDEX),
  readJson(path.join(OUTPUT_DIR, 'data/phase1-institution-coverage.json')),
  fs.readFile(path.join(OUTPUT_DIR, 'index.html'), 'utf8')
]);

const records = Array.isArray(publication?.records) ? publication.records : [];
const publicCanonicalProfileCount = Number(publication?.coverage?.publicProfileCount || 0);
assert(publication?.status === 'government-public-only', 'Institution publication index must use the government/public-only policy.');
assert(publicCanonicalProfileCount > 0, 'Available canonical institution coverage is empty.');
assert(records.length === Number(publication?.coverage?.courseDetailProfileCount || 0), 'Course-detail path overrides are stale.');
assert(Number(coverage?.generatedEntityPages) > 0 && Number(coverage?.generatedEntityPages) < EXPECTED_SOURCE_TOTAL, 'Government/public basic-profile count must be non-zero and smaller than the full AISHE source registry.');
assert(await exists(path.join(PHASE1_DIRECTORY, 'universities')), 'University identity pages are missing from the public artifact.');
assert(await exists(path.join(PHASE1_DIRECTORY, 'colleges')), 'College identity pages are missing from the public artifact.');
assert(await exists(path.join(PHASE1_DIRECTORY, 'standalone-institutions')), 'Standalone institution pages are missing from the public artifact.');
assert(!/University Directory|College Library|Browse University Directory/i.test(homepage), 'Homepage still exposes an institution-directory option.');

const publicBasicProfileCount = Number(coverage?.generatedEntityPages || 0);
const updatedCoverage = {
  ...coverage,
  status: 'government-public-only',
  sourceIdentityCount: EXPECTED_SOURCE_TOTAL,
  publicBasicProfileCount,
  governmentPublicInstitutionCount: publicBasicProfileCount,
  publicAvailableCanonicalProfileCount: publicCanonicalProfileCount,
  excludedPrivateOrNonPublicCount: EXPECTED_SOURCE_TOTAL - publicBasicProfileCount,
  publicationControls: {
    ...(coverage.publicationControls || {}),
    governmentPublicInstitutionsOnly: true,
    privateInstitutionsPublished: false,
    privateUniversityEntranceTestsPublished: false,
    missingOptionalFieldsRemainBlank: true
  }
};

await fs.writeFile(path.join(OUTPUT_DIR, 'data/phase1-institution-coverage.json'), `${JSON.stringify(updatedCoverage, null, 2)}\n`, 'utf8');
await fs.mkdir(path.dirname(PUBLICATION_COPY), { recursive: true });
await fs.copyFile(PUBLICATION_INDEX, PUBLICATION_COPY);

console.log(`Public institution artifact contains ${format(publicBasicProfileCount)} government/public AISHE profiles from ${format(EXPECTED_SOURCE_TOTAL)} source identities, plus ${format(publicCanonicalProfileCount)} government/public canonical profiles.`);

async function readJson(filePath) {
  return JSON.parse(await fs.readFile(filePath, 'utf8'));
}

async function exists(target) {
  try {
    await fs.access(target);
    return true;
  } catch {
    return false;
  }
}

function format(value) {
  return new Intl.NumberFormat('en-IN').format(Number(value || 0));
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

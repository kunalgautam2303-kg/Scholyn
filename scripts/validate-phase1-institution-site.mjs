#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { isGovernmentAisheInstitution } from './public-education-policy.mjs';
import { loadCanonicalInstitutionData } from './load-canonical-institutions.mjs';

const ROOT = process.cwd();
const OUTPUT_DIR = path.resolve(process.env.SCHOLYN_PHASE1_OUTPUT || '_site');
const EXPECTED_SOURCE_TOTAL = Number(process.env.SCHOLYN_PHASE1_EXPECTED_TOTAL || 71841);
const CATEGORY_SEGMENTS = { universities: 'universities', colleges: 'colleges', standalone: 'standalone-institutions' };

for (const relative of ['docs', 'src', 'tools', 'content', 'config', 'schemas', 'public', 'data/archive', 'data/staging', 'package.json', 'package-lock.json']) {
  assert(!(await fs.stat(path.join(OUTPUT_DIR, relative)).then(() => true, error => {
    if (error.code !== 'ENOENT') throw error;
    return false;
  })), 'Build-only input in Hosting output: ' + relative);
}

const download = path.join(OUTPUT_DIR, 'course-sources/course-review-queue.csv');
await assertFileExists(download);
assert((await fs.readFile(download)).equals(await fs.readFile(path.join(ROOT, 'docs/course-review-queue.csv'))),
  'Public course review list differs from the validated queue.');
assert((await fs.readFile(path.join(OUTPUT_DIR, 'course-sources/index.html'), 'utf8')).includes('href="./course-review-queue.csv"'),
  'The course source page does not link to its deployed review list.');

const [registryRows, publicationIndex, coverage, policy, homepage] = await Promise.all([
  readJson(path.join(ROOT, 'data/registry/aishe/search-index.json')),
  readJson(path.join(ROOT, 'data/generated/institutions/publication-index.json')),
  readJson(path.join(OUTPUT_DIR, 'data/phase1-institution-coverage.json')),
  readJson(path.join(ROOT, 'data/phase1-institution-catalog-policy.json')),
  fs.readFile(path.join(OUTPUT_DIR, 'index.html'), 'utf8')
]);

assert(Array.isArray(registryRows), 'AISHE source search index must remain available.');
assert(registryRows.length === EXPECTED_SOURCE_TOTAL, 'AISHE source identity count is stale.');

const governmentRows = registryRows.filter(row => isGovernmentAisheInstitution({
  name: row?.[1],
  category: row?.[4],
  institutionType: row?.[5],
  management: row?.[7]
}));
assert(governmentRows.length > 0, 'Government/public institution policy produced an empty AISHE set.');
assert(governmentRows.length < EXPECTED_SOURCE_TOTAL, 'Government/public institution policy failed to exclude non-public AISHE records.');

assert(publicationIndex?.status === 'government-public-only', 'Institution publication index is not using the government/public-only policy.');
assert(Number(publicationIndex?.coverage?.publicProfileCount) > 0, 'Government/public canonical institution coverage is empty.');
assert(Array.isArray(publicationIndex?.records), 'Course-detail path overrides are missing.');
assert(publicationIndex.records.length === Number(publicationIndex?.coverage?.courseDetailProfileCount), 'Course-detail path override count is stale.');

assert(Number(coverage.sourceIdentityCount) === EXPECTED_SOURCE_TOTAL, 'Coverage source identity count is stale.');
assert(Number(coverage.generatedEntityPages) === governmentRows.length, 'Generated institution count must equal the government/public AISHE subset before Hosting optimization.');
assert(Number(coverage.publicBasicProfileCount) === governmentRows.length, 'Public basic-profile count must equal the government/public AISHE subset before Hosting optimization.');
assert(Number(coverage.excludedPrivateOrNonPublicCount) === EXPECTED_SOURCE_TOTAL - governmentRows.length, 'Excluded private/non-public count is stale.');
assert(coverage.publicationControls?.governmentPublicInstitutionsOnly === true, 'Government/public institution control is not enabled.');
assert(coverage.publicationControls?.privateInstitutionsPublished === false, 'Private institution publication must remain disabled.');
assert(coverage.publicationControls?.privateUniversityEntranceTestsPublished === false, 'Private-university entrance-test publication must remain disabled.');
assert(policy.publicationRules?.governmentPublicInstitutionsOnly === true, 'Catalogue policy is not government/public only.');
assert(policy.publicationRules?.privateUniversitiesExcluded === true, 'Private universities are not explicitly excluded by policy.');
assert(policy.publicationRules?.privateCollegesExcluded === true, 'Private colleges are not explicitly excluded by policy.');
assert(policy.publicationRules?.privateUniversityEntranceTestsExcluded === true, 'Private-university entrance tests are not explicitly excluded by policy.');
assert(policy.deployment?.requiredEntityPageCountMode === 'government-public-filtered-source-identities', 'Deployment count mode is not government/public filtered.');
assert(!/University Directory|College Library|Browse University Directory/i.test(homepage), 'Homepage still exposes an institution-directory option.');

let countedProfiles = 0;
for (const [category, segment] of Object.entries(CATEGORY_SEGMENTS)) {
  const expected = Number(coverage?.categories?.[category] || 0);
  const directory = path.join(OUTPUT_DIR, 'institutions', segment);
  const entries = await safeReadDir(directory);
  const profileDirectories = entries.filter(entry => entry.isDirectory() && /^[a-z]-\d+$/i.test(entry.name));
  assert(profileDirectories.length === expected, category + ' government/public profile count must be ' + expected + '; found ' + profileDirectories.length + '.');
  countedProfiles += profileDirectories.length;

  for (const entry of [profileDirectories[0], profileDirectories.at(-1)].filter(Boolean)) {
    const html = await fs.readFile(path.join(directory, entry.name, 'index.html'), 'utf8');
    assert(/<meta\s+name=["']robots["'][^>]*(?:index,follow|noindex,follow)/i.test(html), 'Basic profile has invalid robots metadata: ' + category + '/' + entry.name + '.');
  }
}
assert(countedProfiles === governmentRows.length, 'Generated profile total does not match government/public AISHE subset.');

const rootSitemap = await fs.readFile(path.join(OUTPUT_DIR, 'sitemap_index.xml'), 'utf8');
const publicationCoverage = publicationIndex.coverage || {};
const publicationCount = Number(publicationCoverage.publicProfileCount || 0);
const canonical = await loadCanonicalInstitutionData();
const expectedCanonicalPublic = new Set(canonical.publicInstitutions.map(record => record.id));
assert(expectedCanonicalPublic.size === publicationCount, 'Canonical government/public profile coverage is stale.');
const profileKindCount = Number(publicationCoverage.courseDetailProfileCount || 0)
  + Number(publicationCoverage.basicAisheProfileCount || 0)
  + Number(publicationCoverage.basicDynamicProfileCount || 0);
assert(publicationCount === profileKindCount, 'Institution publication coverage profile-kind counts are stale.');
for (const record of publicationIndex.records) {
  assert(expectedCanonicalPublic.has(record.id), 'Publication path override is not a canonical government/public institution: ' + record.id);
  assert(record.profileKind === 'course-detail', 'Publication path override must represent a course-detail profile: ' + (record.id || record.slug));
  assert(/^\/(?:universities|colleges)\//.test(record.pathname), 'Invalid course-detail pathname: ' + record.pathname);
  await assertFileExists(path.join(OUTPUT_DIR, record.pathname.replace(/^\/+|\/+$/g, ''), 'index.html'));
}
assert(/sitemap-institutions-001\.xml/i.test(rootSitemap), 'Institution sitemap shards are missing before Hosting optimization.');
assert(/sitemap-institution-hubs\.xml/i.test(rootSitemap), 'Institution hub sitemap is missing before Hosting optimization.');

console.log('Government/public institution validation passed for ' + format(governmentRows.length) + ' generated AISHE profiles from ' + format(EXPECTED_SOURCE_TOTAL) + ' source identities.');

// Preserve the complete source/data-quality validation above, then shrink only
// the deployable Firebase Hosting artifact. The repository source registry and
// canonical data remain untouched for future enrichment and regeneration.
await import('./optimize-free-hosting-footprint.mjs');
await import('./validate-free-hosting-footprint.mjs');

async function readJson(file) {
  return JSON.parse(await fs.readFile(file, 'utf8'));
}

async function assertFileExists(file) {
  const stat = await fs.stat(file);
  assert(stat.isFile() && stat.size > 0, 'Publication path override is missing its generated page: ' + path.relative(OUTPUT_DIR, file) + '.');
}

async function safeReadDir(directory) {
  try { return await fs.readdir(directory, { withFileTypes: true }); }
  catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

function format(value) {
  return new Intl.NumberFormat('en-IN').format(Number(value || 0));
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

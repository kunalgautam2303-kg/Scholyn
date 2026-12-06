#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const OUTPUT_DIR = path.resolve(process.env.SCHOLYN_PHASE1_OUTPUT || '_site');
const EXPECTED_SOURCE_TOTAL = Number(process.env.SCHOLYN_PHASE1_EXPECTED_TOTAL || 71841);
const PROGRAMME_PLACEHOLDER_PATTERN = /(?:programme|program|course).{0,80}(?:will be added soon|not verified from official source yet|official-source review pending|pending official review|not found|not published|not available)|no current official (?:programme|program|course)/i;

const [registryRows, publicationIndex, coverage, policy] = await Promise.all([
  readJson(path.join(ROOT, 'data/registry/aishe/search-index.json')),
  readJson(path.join(ROOT, 'data/generated/institutions/publication-index.json')),
  readJson(path.join(OUTPUT_DIR, 'data/phase1-institution-coverage.json')),
  readJson(path.join(ROOT, 'data/phase1-institution-catalog-policy.json'))
]);

assert(Array.isArray(registryRows), 'AISHE source search index must remain available for internal enrichment.');
assert(registryRows.length === EXPECTED_SOURCE_TOTAL, `Expected ${EXPECTED_SOURCE_TOTAL} source identities; found ${registryRows.length}.`);
assert(publicationIndex?.status === 'programme-verified-public-only', 'Institution publication index is not programme-verified.');
assert(Array.isArray(publicationIndex?.records), 'Institution publication index is missing records.');
assert(publicationIndex.records.length > 0, 'Programme-backed public institution catalogue must not be empty.');
assert(Number(coverage.sourceIdentityCount) === EXPECTED_SOURCE_TOTAL, 'Coverage source identity count is stale.');
assert(Number(coverage.publicProgrammeProfileCount) === publicationIndex.records.length, 'Coverage programme-profile count does not match publication index.');
assert(Number(coverage.generatedEntityPages) === publicationIndex.records.length, 'Coverage entity-page count must match the programme publication index.');
assert(coverage.publicationControls?.programmeVerifiedProfilesOnly === true, 'Production coverage must enforce programme-verified profiles.');
assert(coverage.publicationControls?.completeVerifiedProfilesOnly === false, 'Optional non-programme sections must not block programme-backed profiles.');
assert(coverage.publicationControls?.incompleteIdentityPagesGenerated === false, 'Identity-only profile pages must not be generated.');
assert(policy.publicationRules?.publicProfilesRequireVerifiedProgrammes === true, 'Publication policy does not require verified offered programmes.');
assert(policy.publicationRules?.profilesWithoutVerifiedProgrammesRemainInternal === true, 'Profiles without verified programmes must remain outside the public catalogue.');
assert(policy.publicationRules?.missingOptionalSectionsDoNotBlockProgrammeProfiles === true, 'Optional sections are incorrectly required for programme-backed profiles.');
assert(policy.deployment?.requiredEntityPageCountMode === 'programme-verified-publication-index', 'Deployment policy is not tied to the programme publication index.');

const directoryHtml = await fs.readFile(path.join(OUTPUT_DIR, 'institutions', 'index.html'), 'utf8');
assert(/url=\/universities\//i.test(directoryHtml) || /location\.replace\(['"]\/universities\//i.test(directoryHtml), 'National directory must route to the programme-backed institution library.');

for (const legacySegment of ['universities', 'colleges', 'standalone-institutions', 'state']) {
  assert(!(await exists(path.join(OUTPUT_DIR, 'institutions', legacySegment))), `Legacy public identity directory still exists: institutions/${legacySegment}`);
}

const publicFiles = [];
for (const record of publicationIndex.records) {
  const pathname = clean(record?.pathname);
  assert(pathname.startsWith('/'), `Published institution has invalid pathname: ${pathname || '(blank)'}.`);
  const filePath = path.join(OUTPUT_DIR, pathname.replace(/^\/+|\/+$/g, ''), 'index.html');
  await assertFileExists(filePath);
  publicFiles.push(filePath);
}

for (let index = 0; index < publicFiles.length; index += 96) {
  await Promise.all(publicFiles.slice(index, index + 96).map(async filePath => {
    const html = await fs.readFile(filePath, 'utf8');
    assert(!PROGRAMME_PLACEHOLDER_PATTERN.test(html), `Published institution page still contains missing programme copy: ${path.relative(OUTPUT_DIR, filePath)}.`);
    assert(/<meta\s+name=["']robots["'][^>]*index,follow/i.test(html), `Published institution page is not indexable: ${path.relative(OUTPUT_DIR, filePath)}.`);
  }));
}

const [filteredIdentityDocument, filteredProgramDocument] = await Promise.all([
  readJson(path.join(OUTPUT_DIR, 'data/institutions/institutions.json')),
  readJson(path.join(OUTPUT_DIR, 'data/institutions/programs.json'))
]);
const filteredIds = new Set((filteredIdentityDocument?.institutions || []).map(record => clean(record?.id)).filter(Boolean));
const programmeCounts = new Map();
for (const record of filteredProgramDocument?.programs || []) {
  const institutionId = clean(record?.institutionId);
  const programmeName = clean(record?.name || record?.details?.name || record?.details?.courseName);
  if (!institutionId || !programmeName || PROGRAMME_PLACEHOLDER_PATTERN.test(programmeName)) continue;
  programmeCounts.set(institutionId, (programmeCounts.get(institutionId) || 0) + 1);
}

assert(filteredIds.size <= publicationIndex.records.length, 'Public canonical institution payload contains records outside the publication index.');
for (const record of filteredIdentityDocument?.institutions || []) {
  const id = clean(record?.id);
  const allowed = publicationIndex.records.some(item => clean(item?.id) === id || (item?.aisheCode && clean(item.aisheCode).toUpperCase() === clean(record?.aisheCode).toUpperCase()));
  assert(allowed, `Public canonical payload leaked an institution outside the programme allowlist: ${id || record?.name || '(unknown)'}.`);
  assert((programmeCounts.get(id) || 0) > 0, `Published institution has no offered programmes in the public canonical payload: ${id}.`);
}

const rootSitemap = await fs.readFile(path.join(OUTPUT_DIR, 'sitemap_index.xml'), 'utf8');
assert(!/sitemap-institutions-|sitemap-institution-hubs/i.test(rootSitemap), 'Legacy 71,841-identity sitemap shards remain in the public sitemap index.');

console.log(`Programme-backed institution publication validation passed for ${format(publicationIndex.records.length)} public profiles.`);
console.log(`Internal source registry retained: ${format(EXPECTED_SOURCE_TOTAL)} identities.`);
console.log(`Source identities without publishable verified programme profiles: ${format(Math.max(0, EXPECTED_SOURCE_TOTAL - publicationIndex.records.length))}.`);

async function assertFileExists(file) {
  const stat = await fs.stat(file);
  assert(stat.isFile() && stat.size > 0, `Required published profile is empty or missing: ${path.relative(ROOT, file)}.`);
}

async function readJson(file) {
  return JSON.parse(await fs.readFile(file, 'utf8'));
}

async function exists(target) {
  try {
    await fs.access(target);
    return true;
  } catch {
    return false;
  }
}

function clean(value) {
  return String(value ?? '').trim();
}

function format(value) {
  return new Intl.NumberFormat('en-IN').format(Number(value || 0));
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

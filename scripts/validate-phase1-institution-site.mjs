#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const OUTPUT_DIR = path.resolve(process.env.SCHOLYN_PHASE1_OUTPUT || '_site');
const SITE_URL = String(process.env.SCHOLYN_SITE_URL || 'https://scholyn.in').replace(/\/+$/, '');
const EXPECTED_TOTAL = Number(process.env.SCHOLYN_PHASE1_EXPECTED_TOTAL || 71841);
const CATEGORY_SEGMENTS = {
  universities: 'universities',
  colleges: 'colleges',
  standalone: 'standalone-institutions'
};

const [registryRows, coverage, policy] = await Promise.all([
  readJson(path.join(ROOT, 'data/registry/aishe/search-index.json')),
  readJson(path.join(OUTPUT_DIR, 'data/phase1-institution-coverage.json')),
  readJson(path.join(ROOT, 'data/phase1-institution-catalog-policy.json'))
]);

assert(Array.isArray(registryRows), 'AISHE search index must be an array.');
assert(registryRows.length === EXPECTED_TOTAL, `Expected ${EXPECTED_TOTAL} AISHE source rows; found ${registryRows.length}.`);
assert(Number(coverage.sourceIdentityCount) === EXPECTED_TOTAL, 'Phase 1 coverage source count is stale.');
assert(Number(coverage.generatedEntityPages) === EXPECTED_TOTAL, 'Phase 1 generated entity-page count is incomplete.');
assert(Number(coverage.generatedIndexableEntityPages) + Number(coverage.generatedNoindexEntityPages) === EXPECTED_TOTAL, 'Phase 1 indexable and noindex entity counts must cover every generated identity page.');
assert(Number(policy.deployment?.requiredEntityPageCount) === EXPECTED_TOTAL, 'Phase 1 policy required page count is stale.');
assert(coverage.curatedMaster?.preservedAsAuthoritative === true, 'Curated institution precedence is not asserted in the coverage report.');
assert(coverage.publicationControls?.blockedOrInvalidWebsitesLinked === false, 'Blocked or invalid website values must never be linked.');
assert(coverage.publicationControls?.unsupportedProgrammesAdmissionsFeesApprovalsRankingsPlacementsOutcomesPublished === false, 'Unsupported volatile claims must remain unpublished.');
assert(Number(coverage.nationalEnrichment?.baselineEnrichedIdentities) === EXPECTED_TOTAL, 'Nationwide enrichment ledger must cover every AISHE identity.');
assert(Number(coverage.nationalEnrichment?.deepOfficialSourceEnriched) + Number(coverage.nationalEnrichment?.pendingDeepOfficialSourceReview) === EXPECTED_TOTAL, 'Deep enrichment states must cover every AISHE identity.');
assert(coverage.nationalEnrichment?.uiDesignChanged === false, 'Nationwide data enrichment must preserve the existing UI design.');

const expectedPaths = [];
const codes = new Set();
for (const row of registryRows) {
  const code = clean(row?.[0]).toUpperCase();
  const category = clean(row?.[4]);
  const segment = CATEGORY_SEGMENTS[category];
  assert(code && segment, `Invalid Phase 1 source row: ${code || '(missing code)'} / ${category || '(missing category)'}.`);
  assert(!codes.has(code), `Duplicate AISHE code in source: ${code}.`);
  codes.add(code);
  expectedPaths.push(path.join(OUTPUT_DIR, 'institutions', segment, code.toLowerCase(), 'index.html'));
}

await assertFilesExist(expectedPaths, 128);
await assertFileExists(path.join(OUTPUT_DIR, 'institutions', 'index.html'));
await assertFileExists(path.join(OUTPUT_DIR, 'sitemap.xml'));
await assertFileExists(path.join(OUTPUT_DIR, 'sitemap_index.xml'));

const sitemapFiles = Array.isArray(coverage.sitemaps?.files) ? coverage.sitemaps.files : [];
assert(sitemapFiles.length >= 4, 'Phase 1 requires entity sitemap shards and a hub sitemap.');
const expectedEntitySitemapUrls = Number(coverage.generatedIndexableEntityPages || 0);
const expectedHubSitemapUrls = Number(coverage.generatedHubPages || 0);
const expectedSitemapUrls = expectedEntitySitemapUrls + expectedHubSitemapUrls;
assert(sitemapFiles.filter(file => file.type === 'entity').reduce((sum, file) => sum + Number(file.urlCount || 0), 0) === expectedEntitySitemapUrls, 'Entity sitemaps must contain only indexable self-canonical identity pages.');
assert(sitemapFiles.filter(file => file.type === 'hub').reduce((sum, file) => sum + Number(file.urlCount || 0), 0) === expectedHubSitemapUrls, 'Hub sitemap URL totals do not match generated directory hubs.');

let sitemapUrlCount = 0;
const sitemapLocations = new Set();
const hubLocations = [];
for (const file of sitemapFiles) {
  const sitemapPath = path.join(OUTPUT_DIR, file.fileName);
  const xml = await fs.readFile(sitemapPath, 'utf8');
  const count = (xml.match(/<url>/g) || []).length;
  const locations = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  assert(count === Number(file.urlCount), `${file.fileName} URL count is ${count}; expected ${file.urlCount}.`);
  assert(locations.length === count, `${file.fileName} must contain one location for every URL entry.`);
  assert(locations.every(location => !location.includes('?')), `${file.fileName} contains query-string URL locations.`);
  for (const location of locations) {
    assert(!sitemapLocations.has(location), `Duplicate sitemap location detected: ${location}.`);
    sitemapLocations.add(location);
  }
  if (file.type === 'hub') hubLocations.push(...locations);
  sitemapUrlCount += count;
}
assert(sitemapUrlCount === expectedSitemapUrls, 'Total sitemap URL count does not match indexable entity pages and generated hubs.');

for (const location of hubLocations) {
  const url = new URL(location);
  assert(url.origin === SITE_URL, `Hub sitemap location must use the configured site origin: ${location}.`);
  const relative = decodeURIComponent(url.pathname).replace(/^\/+|\/+$/g, '');
  const hubPath = path.join(OUTPUT_DIR, relative, 'index.html');
  const html = await fs.readFile(hubPath, 'utf8');
  assert(html.includes(`<link rel="canonical" href="${location}">`), `Generated directory hub must be self-canonical: ${location}.`);
  assert(html.includes('<meta name="robots" content="index,follow'), `Generated directory hub must remain indexable: ${location}.`);
}

const sampleCodes = [registryRows[0], registryRows[Math.floor(registryRows.length / 2)], registryRows.at(-1)];
for (const row of sampleCodes) {
  const code = clean(row[0]).toUpperCase();
  const segment = CATEGORY_SEGMENTS[clean(row[4])];
  const html = await fs.readFile(path.join(OUTPUT_DIR, 'institutions', segment, code.toLowerCase(), 'index.html'), 'utf8');
  assert(html.includes(`AISHE code</dt><dd>${escapeHtml(code)}</dd>`), `Generated page for ${code} is missing its identity code.`);
  assert(html.includes('Decision safeguard:'), `Generated page for ${code} is missing the decision safeguard.`);
  assert(html.includes('<link rel="canonical"'), `Generated page for ${code} is missing a canonical URL.`);
  const selfLocation = `${SITE_URL}/institutions/${segment}/${code.toLowerCase()}/`;
  if (html.includes('<meta name="robots" content="noindex,follow">')) {
    assert(!sitemapLocations.has(selfLocation), `Noindex identity alias must remain outside sitemaps: ${selfLocation}.`);
  } else {
    assert(sitemapLocations.has(selfLocation), `Indexable identity profile is missing from sitemaps: ${selfLocation}.`);
  }
  assert(!/guaranteed admission|guaranteed placement|placement rate\s*[:=]|average salary\s*[:=]|100% placement/i.test(html), `Generated page for ${code} contains an unsupported promotional claim.`);
}

const rootSitemap = await fs.readFile(path.join(OUTPUT_DIR, 'sitemap_index.xml'), 'utf8');
for (const file of sitemapFiles) assert(rootSitemap.includes(file.fileName), `Root sitemap index does not include ${file.fileName}.`);

console.log(`Phase 1 site validation passed for ${format(EXPECTED_TOTAL)} institution identity pages.`);
console.log(`Generated directory hubs: ${format(coverage.generatedHubPages)}.`);
console.log(`Institution sitemap URLs validated: ${format(sitemapUrlCount)}.`);
console.log(`Curated matches preserved with precedence: ${format(coverage.curatedMatches?.total)}.`);

async function assertFilesExist(files, batchSize) {
  for (let index = 0; index < files.length; index += batchSize) {
    await Promise.all(files.slice(index, index + batchSize).map(assertFileExists));
  }
}

async function assertFileExists(file) {
  const stat = await fs.stat(file);
  assert(stat.isFile() && stat.size > 0, `Required generated file is empty or missing: ${path.relative(ROOT, file)}.`);
}

async function readJson(file) {
  return JSON.parse(await fs.readFile(file, 'utf8'));
}

function clean(value) {
  return String(value ?? '').trim();
}

function escapeHtml(value) {
  return clean(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

function format(value) {
  return new Intl.NumberFormat('en-IN').format(Number(value || 0));
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

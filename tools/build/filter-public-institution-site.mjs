#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const OUTPUT_DIR = path.resolve(process.env.SCHOLYN_PHASE1_OUTPUT || '_site');
const EXPECTED_SOURCE_TOTAL = Number(process.env.SCHOLYN_PHASE1_EXPECTED_TOTAL || 71841);
const PUBLICATION_INDEX = path.join(ROOT, 'data/generated/institutions/publication-index.json');
const PUBLICATION_COPY = path.join(OUTPUT_DIR, 'data/generated/institutions/publication-index.json');
const CANONICAL_DATA_DIR = path.join(OUTPUT_DIR, 'data/institutions');
const PHASE1_DIRECTORY = path.join(OUTPUT_DIR, 'institutions');

const publication = await readJson(PUBLICATION_INDEX);
const records = Array.isArray(publication?.records) ? publication.records : [];
assert(publication?.status === 'programme-verified-public-only', 'Institution publication index must use the programme-verified publication policy.');
assert(records.length > 0, 'Programme-backed institution publication index is empty.');

const allowedIds = new Set(records.map(record => clean(record.id)).filter(Boolean));
const allowedAisheCodes = new Set(records.map(record => clean(record.aisheCode).toUpperCase()).filter(Boolean));

await filterCanonicalInstitutionPayloads(allowedIds);
await fs.rm(PHASE1_DIRECTORY, { recursive: true, force: true });
await fs.mkdir(PHASE1_DIRECTORY, { recursive: true });
await fs.writeFile(path.join(PHASE1_DIRECTORY, 'index.html'), renderDirectoryRedirect(records.length), 'utf8');
await removePhase1InstitutionSitemaps();
await cleanRootSitemapIndex();
await patchHomepageCopy(records.length);
await writeCoverage(records.length, allowedAisheCodes.size);
await fs.mkdir(path.dirname(PUBLICATION_COPY), { recursive: true });
await fs.copyFile(PUBLICATION_INDEX, PUBLICATION_COPY);

console.log(`Public University Directory artifact filtered to ${format(records.length)} programme-backed profiles.`);

async function filterCanonicalInstitutionPayloads(ids) {
  const definitions = [
    ['institutions.json', ['institutions'], 'id'], ['programs.json', ['programs', 'streamMappings'], 'institutionId'], ['verification.json', ['verifications'], 'institutionId'], ['admissions.json', ['admissions'], 'institutionId'], ['fees.json', ['fees'], 'institutionId'], ['placements.json', ['placements'], 'institutionId'], ['accreditation.json', ['accreditation'], 'institutionId'], ['rankings.json', ['rankings'], 'institutionId'], ['facilities.json', ['facilities'], 'institutionId'], ['contacts.json', ['contacts'], 'institutionId'], ['scholarships.json', ['scholarships'], 'institutionId'], ['hostels.json', ['hostels'], 'institutionId'], ['social-links.json', ['socialLinks'], 'institutionId']
  ];
  for (const [fileName, collections, idField] of definitions) {
    const filePath = path.join(CANONICAL_DATA_DIR, fileName);
    const document = await readJsonIfExists(filePath, null);
    if (!document) continue;
    for (const collection of collections) {
      if (!Array.isArray(document[collection])) continue;
      document[collection] = document[collection].filter(record => ids.has(clean(record?.[idField])));
    }
    await fs.writeFile(filePath, `${JSON.stringify(document, null, 2)}\n`, 'utf8');
  }
}

async function removePhase1InstitutionSitemaps() {
  for (const name of await fs.readdir(OUTPUT_DIR)) {
    if (/^sitemap-institutions-\d+\.xml$/i.test(name) || name === 'sitemap-institution-hubs.xml') await fs.rm(path.join(OUTPUT_DIR, name), { force: true });
  }
}

async function cleanRootSitemapIndex() {
  for (const name of ['sitemap.xml', 'sitemap_index.xml']) {
    const filePath = path.join(OUTPUT_DIR, name);
    const current = await readTextIfExists(filePath, '');
    if (!current) continue;
    const updated = current.replace(/\s*<sitemap>\s*<loc>[^<]*\/sitemap-institution(?:s-[^<]*|\-hubs\.xml)<\/loc>[\s\S]*?<\/sitemap>/gi, '');
    await fs.writeFile(filePath, updated, 'utf8');
  }
}

async function patchHomepageCopy(publicCount) {
  const filePath = path.join(OUTPUT_DIR, 'index.html');
  const current = await readTextIfExists(filePath, '');
  if (!current) return;
  const count = format(publicCount);
  const updated = current
    .replace(/Browse 71,841 Institutions/g, 'Browse University Directory')
    .replace(/Browse 71,841 AISHE university, college and standalone-institution identity profiles across India\./g, `Browse ${count} universities and institutes with verified offered-programme information.`)
    .replace(/Browse Verified Institutions/g, 'Browse University Directory')
    .replace(/Browse All Institutions/g, 'Browse University Directory')
    .replace(/>Verified Institutions</g, '>University Directory<');
  await fs.writeFile(filePath, updated, 'utf8');
}

async function writeCoverage(publicCount, publishedAisheCodes) {
  const filePath = path.join(OUTPUT_DIR, 'data/phase1-institution-coverage.json');
  const previous = await readJsonIfExists(filePath, {});
  const coverage = {
    ...previous,
    status: 'programme-verified-public-only', sourceIdentityCount: EXPECTED_SOURCE_TOTAL, publicProgrammeProfileCount: publicCount, publishedAisheCodeCount: publishedAisheCodes,
    excludedWithoutVerifiedProgrammesCount: Math.max(0, EXPECTED_SOURCE_TOTAL - publishedAisheCodes), generatedEntityPages: publicCount, generatedIndexableEntityPages: publicCount, generatedNoindexEntityPages: 0, generatedHubPages: 1,
    publicDirectoryPath: '/institutions/', publicDirectoryTarget: '/universities/',
    publicationControls: { ...(previous.publicationControls || {}), programmeVerifiedProfilesOnly: true, completeVerifiedProfilesOnly: false, incompleteIdentityPagesGenerated: false, sourceRegistryRetainedForInternalEnrichment: true }
  };
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, `${JSON.stringify(coverage, null, 2)}\n`, 'utf8');
}

function renderDirectoryRedirect(publicCount) {
  return `<!doctype html>
<html lang="en-IN">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>University Directory | Scholyn</title>
  <meta name="description" content="Browse the Scholyn University Directory with universities, colleges and institutes whose offered programmes have been verified from official sources.">
  <meta name="robots" content="index,follow"><link rel="canonical" href="https://scholyn.in/universities/"><meta http-equiv="refresh" content="0;url=/universities/">
</head>
<body>
  <main><h1>University Directory</h1><p>Scholyn currently publishes ${format(publicCount)} university and institution profiles with verified offered-programme information.</p><p><a href="/universities/">Browse University Directory</a></p></main>
  <script>location.replace('/universities/');</script>
</body>
</html>\n`;
}

async function readJson(filePath) { return JSON.parse(await fs.readFile(filePath, 'utf8')); }
async function readJsonIfExists(filePath, fallback) { try { return await readJson(filePath); } catch (error) { if (error?.code === 'ENOENT') return fallback; throw error; } }
async function readTextIfExists(filePath, fallback) { try { return await fs.readFile(filePath, 'utf8'); } catch (error) { if (error?.code === 'ENOENT') return fallback; throw error; } }
function clean(value) { return String(value ?? '').trim(); }
function format(value) { return new Intl.NumberFormat('en-IN').format(Number(value || 0)); }
function assert(condition, message) { if (!condition) throw new Error(message); }

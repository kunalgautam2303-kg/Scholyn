#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const SITE_URL = String(process.env.SCHOLYN_SITE_URL || 'https://scholyn.in').replace(/\/+$/, '');
const PUBLIC_OUTPUT_DIR = path.resolve(process.env.SCHOLYN_OUTPUT_DIR || ROOT);
const DATA_DIR = path.resolve(process.env.SCHOLYN_DATA_DIR || path.join(ROOT, 'data'));
const source = JSON.parse(await fs.readFile(path.join(ROOT, 'content/study-areas/design.json'), 'utf8'));
const generated = JSON.parse(await fs.readFile(path.join(DATA_DIR, 'generated/study-areas/design-programme-associations.json'), 'utf8'));
const pages = JSON.parse(await fs.readFile(path.join(DATA_DIR, 'generated/study-areas/pages.json'), 'utf8'));

const errors = [];
const expectedIds = ['communication-design','fashion-design','ui-ux-design','product-design','interior-design','jewellery-design','animation-design','interaction-design','game-design','textile-design','transportation-design'];
const expectedFilters = ['state','city','management','category','type','level','duration','exam','mode','sort'];
const sourceIds = (source.studyAreas || []).map(area => area.id);
if (sourceIds.length !== expectedIds.length) errors.push(`Expected ${expectedIds.length} design study areas; found ${sourceIds.length}.`);
for (const id of expectedIds) if (!sourceIds.includes(id)) errors.push(`Missing required design study area: ${id}.`);
if (new Set(sourceIds).size !== sourceIds.length) errors.push('Duplicate design study-area ids are not allowed.');

const byId = new Map((source.studyAreas || []).map(area => [area.id, area]));
const associationKeys = new Set();
for (const row of generated.associations || []) {
  for (const field of ['domainId','studyAreaId','institutionId','institutionName','institutionUrl','exactProgrammeName','dataOrigin']) if (!String(row?.[field] || '').trim()) errors.push(`Association is missing ${field}: ${JSON.stringify(row).slice(0, 240)}`);
  if (row.domainId !== 'design') errors.push(`Association has unexpected domainId: ${row.domainId}.`);
  if (row.published !== true) errors.push(`Association ${row.institutionId}/${row.studyAreaId} must have published=true.`);
  const area = byId.get(row.studyAreaId);
  if (!area) errors.push(`Association references unknown study area: ${row.studyAreaId}.`);
  else if (!matchesAnyAlias(row.exactProgrammeName, area.aliases || [])) errors.push(`Association does not match a controlled alias: ${row.studyAreaId} -> ${row.exactProgrammeName}.`);
  if (/details will be added soon|not available/i.test(row.exactProgrammeName)) errors.push(`Placeholder programme cannot be published as an association: ${row.exactProgrammeName}.`);
  if (!String(row.institutionUrl || '').startsWith('/')) errors.push(`Institution URL must stay on a Scholyn public route: ${row.institutionUrl}.`);
  const key = [row.studyAreaId, row.institutionId, normalize(row.exactProgrammeName), normalize(row.campus)].join('|');
  if (associationKeys.has(key)) errors.push(`Duplicate programme association: ${key}.`);
  associationKeys.add(key);
}

const expectedPaths = ['/careers/design/', ...expectedIds.map(id => `/careers/design/${id}/`)];
const pagePaths = new Set((pages.pages || []).map(page => page.pathname));
for (const pathname of expectedPaths) {
  if (!pagePaths.has(pathname)) errors.push(`Study-area page manifest is missing ${pathname}.`);
  const file = path.join(PUBLIC_OUTPUT_DIR, pathname.replace(/^\/|\/$/g, ''), 'index.html');
  const html = await readTextIfExists(file);
  if (!html) { errors.push(`Study-area HTML page is missing: ${file}.`); continue; }
  if (!html.includes(`<link rel="canonical" href="${SITE_URL}${pathname}">`)) errors.push(`Canonical URL mismatch for ${pathname}.`);
  if (!/name="robots" content="index,follow/i.test(html)) errors.push(`Study-area page must be indexable: ${pathname}.`);
  if (/\bVerified\b/.test(html)) errors.push(`Public study-area page uses the unqualified label "Verified": ${pathname}.`);
  if (!html.includes('/assets/js/data-quality.js')) errors.push(`Data-quality workflow is missing from ${pathname}.`);
  if (pathname !== '/careers/design/') {
    if (!html.includes('Report incorrect information')) errors.push(`Study-area page lacks correction entry points: ${pathname}.`);
    for (const filter of expectedFilters) if (!html.includes(`data-filter="${filter}"`)) errors.push(`${pathname} is missing the ${filter} filter.`);
    if (!html.includes('data-report-type="missing_institution"') || !html.includes('data-report-type="missing_course"')) errors.push(`${pathname} is missing suggestion entry points.`);
  }
}

if (String(source.publicationPolicy?.programmeAssociations || '') !== 'evidence-before-association') errors.push('Programme-association policy must remain evidence-before-association.');
if (String(source.publicationPolicy?.institutionProfiles || '') !== 'publish-first-improve-continuously') errors.push('Institution profile policy must remain publish-first-improve-continuously.');

if (errors.length) {
  console.error(`Study-area directory validation failed with ${errors.length} error(s):`);
  for (const error of errors.slice(0, 100)) console.error(`- ${error}`);
  process.exit(1);
}
console.log(`Study-area directory validation passed: ${expectedIds.length} design study areas, ${(generated.associations || []).length} controlled programme associations, ${expectedPaths.length} canonical pages, full filters and correction entry points.`);

function matchesAnyAlias(title, aliases) { const normalized = ` ${normalize(title)} `; return aliases.some(alias => normalized.includes(` ${normalize(alias)} `)); }
function normalize(value) { return String(value || '').toLowerCase().replace(/&/g, ' and ').replace(/\bjewelry\b/g, 'jewellery').replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim(); }
async function readTextIfExists(file) { try { return await fs.readFile(file, 'utf8'); } catch (error) { if (error?.code === 'ENOENT') return ''; throw error; } }

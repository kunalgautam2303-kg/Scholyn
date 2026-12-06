#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const OUTPUT_DIR = path.resolve(process.env.SCHOLYN_PHASE1_OUTPUT || '_site');
const STYLESHEET = '/assets/css/institution-public-polish.css';
const DATA_QUALITY_STYLESHEET = '/assets/css/data-quality.css';
const BATCH_SIZE = Number(process.env.SCHOLYN_POLISH_BATCH_SIZE || 128);
const roots = ['institutions', 'universities'];

const [associationDocument, studyAreaDocument] = await Promise.all([
  readJsonIfExists(path.join(ROOT, 'data/generated/study-areas/design-programme-associations.json'), { associations: [] }),
  readJsonIfExists(path.join(ROOT, 'content/study-areas/design.json'), { studyAreas: [] })
]);
const areaNameById = new Map((studyAreaDocument.studyAreas || []).map(area => [area.id, area.name]));
const relatedStudyAreasByPath = buildRelatedStudyAreaIndex(associationDocument.associations || []);

let updatedFiles = 0;

for (const root of roots) {
  const directory = path.join(OUTPUT_DIR, root);
  if (!(await exists(directory))) continue;
  const files = await listHtmlFiles(directory);
  for (let index = 0; index < files.length; index += BATCH_SIZE) {
    const results = await Promise.all(files.slice(index, index + BATCH_SIZE).map(polishFile));
    updatedFiles += results.filter(Boolean).length;
  }
}

console.log(`Public institution presentation polished in ${updatedFiles} HTML files. Design backlinks available for ${relatedStudyAreasByPath.size} institution route(s).`);

function polishHtml(html, publicPath) {
  let output = html;

  output = output
    .replace(/<div class="library-source-note">[\s\S]*?<\/div>/gi, '')
    .replace(/<aside class="uni-detail-card">[\s\S]*?<\/aside>/gi, '')
    .replace(/<section class="library-section"><div class="library-safeguard">([\s\S]*?)<\/div><\/section>/gi, '<p class="library-decision-note">$1</p>')
    .replace(/<p>Registry-only profiles are clearly labelled and never create unsupported claims\.<\/p>/gi, '')
    .replace(/<span class="library-status pending">[\s\S]*?<\/span>/gi, '')
    .replace(/\s{3,}/g, match => match.includes('\n') ? '\n' : ' ');

  if (!output.includes(STYLESHEET) && output.includes('</head>')) {
    output = output.replace('</head>', `  <link rel="stylesheet" href="${STYLESHEET}">\n</head>`);
  }
  if (!output.includes(DATA_QUALITY_STYLESHEET) && output.includes('</head>')) {
    output = output.replace('</head>', `  <link rel="stylesheet" href="${DATA_QUALITY_STYLESHEET}">\n</head>`);
  }

  if (!output.includes('data-institution-quality-actions') && output.includes('</main>')) {
    output = output.replace('</main>', `${relatedStudyAreaBlock(publicPath)}${qualityActions()}\n</main>`);
  }

  if (!output.includes('/assets/js/data-quality.js') && output.includes('</body>')) {
    output = output.replace('</body>', '  <script src="/assets/js/firebase-config.js"></script>\n  <script type="module" src="/assets/js/data-quality.js"></script>\n</body>');
  }

  return output;
}

function relatedStudyAreaBlock(publicPath) {
  const areas = relatedStudyAreasByPath.get(normalizePublicPath(publicPath)) || [];
  if (!areas.length) return '';
  const links = areas.map(area => `<a class="data-quality-button" href="/careers/design/${escapeAttribute(area.id)}/">${escapeHtml(area.name)}</a>`).join('');
  return `<section class="uni-shell" data-related-design-study-areas><div class="data-quality-actions"><div><strong>Related Design study areas</strong><p>These links come from programme titles already available in Scholyn for this institution.</p></div>${links}</div></section>`;
}

function qualityActions() {
  return `<section class="uni-shell" data-institution-quality-actions><div class="data-quality-actions"><div><strong>Help improve this institution profile</strong><p>Report incorrect information or suggest a course that is missing. Submissions enter the admin review queue and do not publish automatically.</p></div><button type="button" data-quality-trigger data-report-type="incorrect_information" data-entity-type="institution">Report incorrect information</button><button type="button" data-quality-trigger data-report-type="missing_course" data-entity-type="institution">Suggest a missing course</button></div></section>`;
}

function buildRelatedStudyAreaIndex(associations) {
  const index = new Map();
  for (const association of associations) {
    const publicPath = normalizePublicPath(association?.institutionUrl);
    if (!publicPath || publicPath.includes('?')) continue;
    const areaId = String(association?.studyAreaId || '').trim();
    const name = areaNameById.get(areaId);
    if (!areaId || !name) continue;
    const existing = index.get(publicPath) || new Map();
    existing.set(areaId, { id: areaId, name });
    index.set(publicPath, existing);
  }
  return new Map([...index.entries()].map(([key, values]) => [key, [...values.values()].sort((a, b) => a.name.localeCompare(b.name, 'en'))]));
}

async function polishFile(file) {
  const original = await fs.readFile(file, 'utf8');
  const publicPath = publicPathForFile(file);
  const polished = polishHtml(original, publicPath);
  if (polished === original) return false;
  await fs.writeFile(file, polished, 'utf8');
  return true;
}

function publicPathForFile(file) {
  const relative = path.relative(OUTPUT_DIR, file).replace(/\\/g, '/');
  if (relative.endsWith('/index.html')) return normalizePublicPath(`/${relative.slice(0, -'index.html'.length)}`);
  return normalizePublicPath(`/${relative}`);
}

function normalizePublicPath(value) {
  let output = String(value || '').trim();
  if (!output.startsWith('/')) return '';
  output = output.split('#')[0];
  if (output.includes('?')) return output;
  output = output.replace(/\/+/g, '/');
  if (!/\.[a-z0-9]+$/i.test(output) && !output.endsWith('/')) output += '/';
  return output;
}

async function listHtmlFiles(directory) {
  const files = [];
  const entries = await fs.readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await listHtmlFiles(target));
    else if (entry.isFile() && entry.name.endsWith('.html')) files.push(target);
  }
  return files;
}

async function readJsonIfExists(file, fallback) {
  try { return JSON.parse(await fs.readFile(file, 'utf8')); }
  catch (error) { if (error?.code === 'ENOENT') return fallback; throw error; }
}

async function exists(target) {
  try {
    await fs.access(target);
    return true;
  } catch {
    return false;
  }
}

function escapeHtml(value) {
  return String(value || '').replace(/[&<>"']/g, character => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[character]));
}
function escapeAttribute(value) { return escapeHtml(value).replace(/`/g, '&#96;'); }

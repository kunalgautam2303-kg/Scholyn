#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { loadCanonicalInstitutionData } from './load-canonical-institutions.mjs';
import { writeTextWithRetry } from './write-file-retry.mjs';

const ROOT = process.cwd();
const SITE_URL = String(process.env.SCHOLYN_SITE_URL || 'https://scholyn.in').replace(/\/+$/, '');
const PUBLIC_OUTPUT_DIR = path.resolve(process.env.SCHOLYN_OUTPUT_DIR || ROOT);
const DATA_DIR = path.resolve(process.env.SCHOLYN_DATA_DIR || path.join(ROOT, 'data'));
const SOURCE_FILE = path.join(ROOT, 'content', 'study-areas', 'design.json');
const OUTPUT_DATA_DIR = path.join(DATA_DIR, 'generated', 'study-areas');
const OUTPUT_DATA_FILE = path.join(OUTPUT_DATA_DIR, 'design-programme-associations.json');
const PAGE_MANIFEST_FILE = path.join(OUTPUT_DATA_DIR, 'pages.json');
const SEO_MANIFEST_FILE = path.join(ROOT, '.seo', 'seo-manifest.json');

const source = JSON.parse(await fs.readFile(SOURCE_FILE, 'utf8'));
const canonical = await loadCanonicalInstitutionData();
const seoManifest = await readJsonIfExists(SEO_MANIFEST_FILE, { pages: [] });
const profilePaths = buildProfilePathIndex(seoManifest);
const studyAreas = validateSource(source);
const associations = buildAssociations(canonical.publicInstitutions, studyAreas, profilePaths);
const groupedByArea = new Map(studyAreas.map(area => [area.id, groupAssociations(associations.filter(row => row.studyAreaId === area.id))]));

await fs.mkdir(OUTPUT_DATA_DIR, { recursive: true });
await writeJson(OUTPUT_DATA_FILE, {
  schemaVersion: 1,
  domainId: source.domain.id,
  domainName: source.domain.name,
  policy: source.publicationPolicy,
  sourceLastReviewedAt: source.lastReviewedAt,
  counts: {
    studyAreas: studyAreas.length,
    programmeAssociations: associations.length,
    institutionsWithMatchedDesignProgrammes: new Set(associations.map(row => row.institutionId)).size
  },
  studyAreas: studyAreas.map(area => ({
    id: area.id,
    name: area.name,
    slug: area.id,
    institutionCount: groupedByArea.get(area.id)?.length || 0,
    programmeAssociationCount: associations.filter(row => row.studyAreaId === area.id).length
  })),
  associations
});

const pageManifest = [];
await writeDomainPage(source, studyAreas, groupedByArea, pageManifest);
for (const area of studyAreas) await writeStudyAreaPage(source, area, groupedByArea.get(area.id) || [], pageManifest);
await writeJson(PAGE_MANIFEST_FILE, { schemaVersion: 1, domainId: source.domain.id, sourceLastReviewedAt: source.lastReviewedAt, pages: pageManifest });

console.log(`Design study-area directory generated: ${studyAreas.length} study areas, ${associations.length} programme associations, ${new Set(associations.map(row => row.institutionId)).size} institutions.`);

function validateSource(document) {
  assert(document?.domain?.id === 'design', 'Study-area source must define the design domain.');
  assert(Array.isArray(document?.studyAreas) && document.studyAreas.length > 0, 'Study-area source must contain studyAreas.');
  const ids = new Set();
  for (const area of document.studyAreas) {
    assert(area?.id && /^[a-z0-9-]+$/.test(area.id), `Invalid study-area id: ${area?.id || '(blank)'}.`);
    assert(area?.name, `Study area ${area.id} is missing a name.`);
    assert(Array.isArray(area.aliases) && area.aliases.length > 0, `Study area ${area.id} needs aliases.`);
    assert(!ids.has(area.id), `Duplicate study-area id: ${area.id}.`);
    ids.add(area.id);
  }
  return document.studyAreas;
}

function buildAssociations(institutions, areas, profilePathIndex) {
  const rows = [];
  for (const institution of institutions) {
    const institutionId = clean(institution.id || institution.slug || institution.aisheCode || institution.name);
    if (!institutionId) continue;
    for (const programme of asArray(institution.programs || institution.programmes || institution.courses)) {
      const exactProgrammeName = programmeName(programme);
      if (!isUsableProgrammeName(exactProgrammeName)) continue;
      for (const area of matchStudyAreas(exactProgrammeName, areas)) {
        rows.push({
          domainId: 'design',
          studyAreaId: area.id,
          institutionId,
          institutionName: clean(institution.name || institution.title) || institutionId,
          institutionSlug: clean(institution.slug || institution.id),
          institutionUrl: institutionProfilePath(institution, profilePathIndex),
          institutionCategory: institutionCategory(institution),
          institutionType: clean(institution.institutionType || institution.type || institution.category),
          management: clean(institution.management || institution.ownership),
          exactProgrammeName,
          degreeLevel: clean(field(programme, ['level', 'degreeLevel', 'degree', 'programmeLevel'])),
          campus: clean(field(programme, ['campus', 'campusName'])),
          city: clean(institution.city || institution.location?.city),
          state: clean(institution.state || institution.location?.state),
          courseDuration: normalizeSimple(field(programme, ['duration', 'courseDuration'])),
          entranceExamination: normalizeSimple(field(programme, ['entranceExams', 'entranceExam', 'examsAccepted', 'admissionTest'])),
          studyMode: normalizeSimple(field(programme, ['mode', 'studyMode', 'deliveryMode'])),
          sourceUrl: firstUrl(programme, institution),
          dataOrigin: 'canonical-institution-programme',
          lastUpdated: clean(field(programme, ['lastUpdated', 'lastReviewedAt', 'lastVerifiedAt']) || institution.lastUpdated || institution.lastReviewedAt || institution.lastVerifiedAt),
          published: true,
          matchAlias: area._matchedAlias,
          profileCompleteness: profileCompleteness(institution, programme)
        });
      }
    }
  }
  const deduped = new Map();
  for (const row of rows) {
    const key = [row.studyAreaId, row.institutionId, normalize(row.exactProgrammeName), normalize(row.campus)].join('|');
    const existing = deduped.get(key);
    if (!existing || row.profileCompleteness > existing.profileCompleteness) deduped.set(key, row);
  }
  return [...deduped.values()].sort((a, b) => a.studyAreaId.localeCompare(b.studyAreaId) || b.profileCompleteness - a.profileCompleteness || a.institutionName.localeCompare(b.institutionName, 'en') || a.exactProgrammeName.localeCompare(b.exactProgrammeName, 'en'));
}

function matchStudyAreas(programmeTitle, areas) {
  const title = normalize(programmeTitle);
  const matched = [];
  for (const area of areas) {
    const aliases = [...area.aliases].map(normalize).filter(Boolean).sort((a, b) => b.length - a.length);
    const alias = aliases.find(value => ` ${title} `.includes(` ${value} `));
    if (alias) matched.push({ ...area, _matchedAlias: alias });
  }
  return matched;
}

function groupAssociations(rows) {
  const institutions = new Map();
  for (const row of rows) {
    const existing = institutions.get(row.institutionId) || {
      institutionId: row.institutionId,
      institutionName: row.institutionName,
      institutionUrl: row.institutionUrl,
      institutionCategory: row.institutionCategory,
      institutionType: row.institutionType,
      management: row.management,
      city: row.city,
      state: row.state,
      profileCompleteness: row.profileCompleteness,
      programmes: []
    };
    existing.profileCompleteness = Math.max(existing.profileCompleteness, row.profileCompleteness);
    existing.programmes.push({ exactProgrammeName: row.exactProgrammeName, degreeLevel: row.degreeLevel, campus: row.campus, courseDuration: row.courseDuration, entranceExamination: row.entranceExamination, studyMode: row.studyMode, sourceUrl: row.sourceUrl });
    institutions.set(row.institutionId, existing);
  }
  return [...institutions.values()].map(item => ({ ...item, programmes: uniqueProgrammes(item.programmes) })).sort((a, b) => b.profileCompleteness - a.profileCompleteness || a.institutionName.localeCompare(b.institutionName, 'en'));
}

function uniqueProgrammes(programmes) {
  const seen = new Set();
  return programmes.filter(programme => {
    const key = [normalize(programme.exactProgrammeName), normalize(programme.campus)].join('|');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function writeDomainPage(document, areas, grouped, manifest) {
  const pathname = '/careers/design/';
  const outputFile = path.join(PUBLIC_OUTPUT_DIR, 'careers', 'design', 'index.html');
  const cards = areas.map(area => {
    const count = grouped.get(area.id)?.length || 0;
    const preview = (grouped.get(area.id) || []).slice(0, 3).map(item => item.institutionName).join(' · ');
    return `<article class="study-area-card"><div class="study-area-card__top"><span>Study area</span><strong>${formatCount(count)} institution${count === 1 ? '' : 's'}</strong></div><h2><a href="/careers/design/${area.id}/">${escapeHtml(area.name)}</a></h2><p>${escapeHtml(area.description)}</p>${preview ? `<p class="study-area-card__preview"><strong>Examples in Scholyn:</strong> ${escapeHtml(preview)}</p>` : '<p class="study-area-card__preview">Programme associations will appear as matching institution data becomes available.</p>'}<a class="study-area-card__action" href="/careers/design/${area.id}/">Explore ${escapeHtml(area.name)} <span aria-hidden="true">→</span></a></article>`;
  }).join('\n');
  const totalInstitutions = new Set([...grouped.values()].flat().map(item => item.institutionId)).size;
  await writeText(outputFile, pageShell({
    title: 'Design Courses, Specialisations & Colleges in India',
    description: `Explore ${areas.length} design study areas and ${formatCount(totalInstitutions)} institutions currently connected to exact design programme titles in Scholyn.`,
    canonicalPath: pathname,
    bodyClass: 'study-area-page',
    breadcrumb: [['Home', '/'], ['Career Library', '/careers/'], ['Design', '']],
    main: `<section class="study-hero"><div class="study-shell"><span class="study-kicker">Design domain</span><h1>Explore Design by course and specialisation</h1><p>Start with the design area you want to study, then see institutions whose programme titles match that area. Scholyn keeps the institution's exact programme name visible so similar titles are not presented as identical courses.</p><div class="study-stat-row"><div><strong>${areas.length}</strong><span>study areas</span></div><div><strong>${formatCount(totalInstitutions)}</strong><span>institutions with matched programme data</span></div></div><div class="study-policy-note"><strong>Publication rule:</strong> Institution profiles can be published while incomplete. Course associations are different: Scholyn does not guess that an institution offers a study area unless an available programme title supports the match.</div></div></section><section class="study-section"><div class="study-shell"><div class="study-section__head"><div><span class="study-kicker">Choose your direction</span><h2>Design courses and study areas</h2><p>Explore communication, fashion, UI/UX, product, interior, jewellery, animation, interaction, game, textile and transportation design.</p></div></div><div class="study-area-grid">${cards}</div></div></section><section class="study-section study-section--soft"><div class="study-shell study-two-column"><div><span class="study-kicker">Design career opportunities</span><h2>Study areas connect to real design roles</h2><p>Design education can lead toward communication, product, fashion, digital experience, research, interiors, animation, games, textiles, mobility and related creative careers. Use each study-area page to compare pathways and the institutions currently associated through exact programme titles.</p></div><div class="study-action-card"><h3>Missing something?</h3><p>Suggest a missing institution or course. Suggestions enter the data-quality queue and do not publish automatically.</p><div class="study-action-row"><button type="button" data-quality-trigger data-report-type="missing_institution" data-entity-type="design-domain" data-entity-id="design" data-entity-name="Design">Suggest an institution</button><button type="button" class="secondary" data-quality-trigger data-report-type="missing_course" data-entity-type="design-domain" data-entity-id="design" data-entity-name="Design">Suggest a course</button></div></div></div></section>`
  }));
  manifest.push(pageRecord('design-domain', 'Design', pathname, outputFile, document.lastReviewedAt));
}

async function writeStudyAreaPage(document, area, institutions, manifest) {
  const pathname = `/careers/design/${area.id}/`;
  const outputFile = path.join(PUBLIC_OUTPUT_DIR, 'careers', 'design', area.id, 'index.html');
  const states = unique(institutions.map(item => item.state));
  const cities = unique(institutions.map(item => item.city));
  const managements = unique(institutions.map(item => item.management));
  const categories = unique(institutions.map(item => item.institutionCategory));
  const types = unique(institutions.map(item => item.institutionType));
  const levels = unique(institutions.flatMap(item => item.programmes.map(programme => programme.degreeLevel)));
  const durations = unique(institutions.flatMap(item => item.programmes.map(programme => programme.courseDuration)));
  const exams = unique(institutions.flatMap(item => item.programmes.flatMap(programme => splitValues(programme.entranceExamination))));
  const modes = unique(institutions.flatMap(item => item.programmes.map(programme => programme.studyMode)));
  const cards = institutions.map((item, index) => renderInstitutionCard(area, item, index)).join('\n');
  const examLinks = area.entranceExams.map(exam => `<li><a href="${escapeAttribute(exam.path)}">${escapeHtml(exam.name)}</a></li>`).join('');
  const schema = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: `${area.name} Courses and Institutions in India`, url: `${SITE_URL}${pathname}`, isPartOf: { '@type': 'CollectionPage', name: 'Design', url: `${SITE_URL}/careers/design/` }, mainEntity: { '@type': 'ItemList', numberOfItems: institutions.length, itemListElement: institutions.slice(0, 100).map((item, index) => ({ '@type': 'ListItem', position: index + 1, name: item.institutionName, url: absolute(item.institutionUrl) })) } };
  await writeText(outputFile, pageShell({
    title: `${area.name} Courses & Colleges in India`,
    description: `${area.description} Explore eligibility, pathways, entrance exams and ${formatCount(institutions.length)} institutions whose available programme titles match ${area.name}.`,
    canonicalPath: pathname,
    bodyClass: 'study-area-page',
    breadcrumb: [['Home', '/'], ['Career Library', '/careers/'], ['Design', '/careers/design/'], [area.name, '']],
    schema,
    main: `<section class="study-hero"><div class="study-shell"><span class="study-kicker">Design study area</span><h1>${escapeHtml(area.name)}</h1><p>${escapeHtml(area.overview)}</p><div class="study-stat-row"><div><strong>${formatCount(institutions.length)}</strong><span>institutions currently matched</span></div><div><strong>${formatCount(institutions.reduce((sum, item) => sum + item.programmes.length, 0))}</strong><span>exact programme associations</span></div></div></div></section><section class="study-section"><div class="study-shell study-info-grid">${infoCard('Degree pathways', area.degreePathways)}${infoCard('Eligibility', [area.eligibility])}${infoCard('Typical duration', [area.duration])}${infoCard('Skills students develop', area.skills)}${infoCard('Career opportunities', area.careers)}<article class="study-info-card"><h2>Entrance examinations</h2><ul>${examLinks}</ul><p class="study-fineprint">Requirements vary by institution and year. Confirm the current admission process on the institution's official website.</p></article></div></section><section class="study-section study-section--soft" id="institutions"><div class="study-shell"><div class="study-section__head"><div><span class="study-kicker">Where can I study this?</span><h2>Institutions offering related ${escapeHtml(area.name)} programmes</h2><p>Cards show the exact programme title stored by Scholyn. The list is not a ranking and filters never create indexable URL combinations.</p></div></div><div class="study-filters" data-study-filters><label class="study-search"><span>Search</span><input type="search" data-filter="search" placeholder="Institution, programme, city or state"></label>${selectFilter('state', 'State', states)}${selectFilter('city', 'City', cities)}${selectFilter('management', 'Government / private', managements)}${selectFilter('category', 'University / college / standalone', categories)}${selectFilter('type', 'Institution type', types)}${selectFilter('level', 'Degree level', levels)}${selectFilter('duration', 'Course duration', durations)}${selectFilter('exam', 'Entrance exam', exams)}${selectFilter('mode', 'Study mode', modes)}<label><span>Sort</span><select data-filter="sort"><option value="relevance">Relevance / completeness</option><option value="name">Institution name</option><option value="state">State</option></select></label></div><div class="study-results-head"><p><strong data-result-count>${formatCount(institutions.length)}</strong> institutions shown</p><p>Default order uses matched programme evidence and profile completeness, never a fabricated rank.</p></div><div class="study-institution-grid" data-study-results>${cards || '<div class="study-empty-static"><h3>No matched institutions yet</h3><p>Institution profiles remain public, but Scholyn will not attach them to this study area without a matching programme title.</p></div>'}</div><div class="study-empty" data-study-empty hidden><h3>No institutions match these filters</h3><p>Clear one or more filters, or suggest a missing institution.</p></div><div class="study-more-wrap"><button type="button" class="study-more" data-study-more ${institutions.length <= 24 ? 'hidden' : ''}>Show more institutions</button></div><div class="study-action-card study-action-card--wide"><h3>Help improve this list</h3><p>Report a programme that is no longer offered, an incorrect title or campus, or suggest an institution/course that is missing.</p><div class="study-action-row"><button type="button" data-quality-trigger data-report-type="incorrect_information" data-entity-type="study-area" data-entity-id="${escapeAttribute(area.id)}" data-entity-name="${escapeAttribute(area.name)}" data-entity-url="${escapeAttribute(pathname)}">Report incorrect information</button><button type="button" data-quality-trigger data-report-type="missing_institution" data-entity-type="study-area" data-entity-id="${escapeAttribute(area.id)}" data-entity-name="${escapeAttribute(area.name)}">Suggest an institution</button><button type="button" class="secondary" data-quality-trigger data-report-type="missing_course" data-entity-type="study-area" data-entity-id="${escapeAttribute(area.id)}" data-entity-name="${escapeAttribute(area.name)}">Suggest a missing course</button></div></div></div></section>`
  }));
  manifest.push(pageRecord('study-area', area.name, pathname, outputFile, document.lastReviewedAt));
}

function renderInstitutionCard(area, item, index) {
  const programmeHtml = item.programmes.map(programme => `<li><strong>${escapeHtml(programme.exactProgrammeName)}</strong>${metaLine(programme)}</li>`).join('');
  const levels = unique(item.programmes.map(programme => programme.degreeLevel)).join('|');
  const durations = unique(item.programmes.map(programme => programme.courseDuration)).join('|');
  const exams = unique(item.programmes.flatMap(programme => splitValues(programme.entranceExamination))).join('|');
  const modes = unique(item.programmes.map(programme => programme.studyMode)).join('|');
  const completenessLabel = item.profileCompleteness >= 70 ? 'More details available' : item.profileCompleteness >= 40 ? 'Some details available' : 'Basic profile';
  return `<article class="study-institution-card" data-study-card data-index="${index}" data-name="${escapeAttribute(normalize(item.institutionName))}" data-programmes="${escapeAttribute(normalize(item.programmes.map(p => p.exactProgrammeName).join(' ')))}" data-state="${escapeAttribute(item.state)}" data-city="${escapeAttribute(item.city)}" data-management="${escapeAttribute(item.management)}" data-category="${escapeAttribute(item.institutionCategory)}" data-type="${escapeAttribute(item.institutionType)}" data-level="${escapeAttribute(levels)}" data-duration="${escapeAttribute(durations)}" data-exam="${escapeAttribute(exams)}" data-mode="${escapeAttribute(modes)}" data-completeness="${item.profileCompleteness}"><div class="study-institution-card__head"><div><span>${escapeHtml([item.city, item.state].filter(Boolean).join(', ') || 'India')}</span><h3><a href="${escapeAttribute(item.institutionUrl)}">${escapeHtml(item.institutionName)}</a></h3><span>${escapeHtml([item.management, item.institutionCategory || item.institutionType].filter(Boolean).join(' · '))}</span></div><span class="study-completeness">${escapeHtml(completenessLabel)}</span></div><ul class="study-programme-list">${programmeHtml}</ul><div class="study-institution-card__footer"><a href="${escapeAttribute(item.institutionUrl)}">View institution profile <span aria-hidden="true">→</span></a><button type="button" data-quality-trigger data-report-type="incorrect_information" data-entity-type="institution-programme" data-entity-id="${escapeAttribute(item.institutionId)}" data-entity-name="${escapeAttribute(item.institutionName)}" data-entity-url="${escapeAttribute(item.institutionUrl)}" data-study-area-id="${escapeAttribute(area.id)}" data-programme-name="${escapeAttribute(item.programmes.map(p => p.exactProgrammeName).join(' | '))}">Report incorrect information</button></div></article>`;
}

function metaLine(programme) {
  const parts = [programme.degreeLevel, programme.courseDuration, programme.studyMode, programme.campus, programme.entranceExamination ? `Exam: ${programme.entranceExamination}` : ''].filter(Boolean);
  return parts.length ? `<span>${escapeHtml(parts.join(' · '))}</span>` : '';
}
function infoCard(title, items) { return `<article class="study-info-card"><h2>${escapeHtml(title)}</h2><ul>${items.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul></article>`; }
function selectFilter(key, label, values) {
  const options = values.map(value => `<option value="${escapeAttribute(value)}">${escapeHtml(value)}</option>`).join('');
  const unavailable = values.length ? '' : ' disabled aria-disabled="true"';
  return `<label><span>${escapeHtml(label)}</span><select data-filter="${key}"${unavailable}><option value="">${values.length ? `All ${escapeHtml(label.toLowerCase())}` : `${escapeHtml(label)} not available`}</option>${options}</select></label>`;
}

function pageShell({ title, description, canonicalPath, bodyClass, breadcrumb, main, schema = null }) {
  const breadcrumbSchema = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: breadcrumb.map(([name, href], index) => ({ '@type': 'ListItem', position: index + 1, name, ...(href ? { item: `${SITE_URL}${href}` } : {}) })) };
  const crumbs = breadcrumb.map(([name, href]) => href ? `<a href="${escapeAttribute(href)}">${escapeHtml(name)}</a>` : `<span>${escapeHtml(name)}</span>`).join('<span aria-hidden="true">/</span>');
  const structured = [breadcrumbSchema, schema].filter(Boolean).map(value => `<script type="application/ld+json">${safeJson(value)}</script>`).join('\n');
  return `<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)} | Scholyn</title><meta name="description" content="${escapeAttribute(description)}"><meta name="robots" content="index,follow,max-image-preview:large"><link rel="canonical" href="${SITE_URL}${canonicalPath}">${structured}<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700;800&display=swap" rel="stylesheet"><link rel="stylesheet" href="/assets/css/variables.css"><link rel="stylesheet" href="/assets/css/base.css"><link rel="stylesheet" href="/assets/css/components.css"><link rel="stylesheet" href="/assets/css/study-area-directory.css"><link rel="stylesheet" href="/assets/css/data-quality.css"></head><body class="${escapeAttribute(bodyClass)}"><header class="header"><div class="container nav-container"><a href="/" class="logo"><div class="logo-mark"><img src="/assets/images/logo.png" alt="Scholyn Logo"></div><div class="logo-info"><h2>Scholyn</h2><span>Career Discovery &amp; Education Network</span></div></a><nav class="desktop-nav"><a href="/">Home</a><a href="/careers/" class="active">Career Library</a><a href="/institutions/">College Library</a><a href="/careers/exams.html">Entrance Exams</a></nav></div></header><nav class="study-breadcrumb" aria-label="Breadcrumb"><div class="study-shell">${crumbs}</div></nav><main>${main}</main><footer class="study-footer"><div class="study-shell"><a href="/">Scholyn</a><span>Career Discovery &amp; Education Network</span></div></footer><script src="/assets/js/firebase-config.js"></script><script type="module" src="/assets/js/data-quality.js"></script><script src="/assets/js/study-area-directory.js" defer></script></body></html>`;
}

function pageRecord(kind, title, pathname, outputFile, lastmod) { return { type: 'careers', kind, title, pathname, url: `${SITE_URL}${pathname}`, outputFile: path.relative(PUBLIC_OUTPUT_DIR, outputFile).replace(/\\/g, '/'), lastmod, indexable: true }; }
function buildProfilePathIndex(manifest) {
  const map = new Map();
  for (const page of asArray(manifest?.pages)) {
    if (page?.kind !== 'entity' || !['universities', 'colleges'].includes(page?.type) || !page?.pathname) continue;
    for (const key of [page.slug, page.id, normalize(page.title)].filter(Boolean)) if (!map.has(String(key))) map.set(String(key), page.pathname);
  }
  return map;
}
function institutionProfilePath(institution, index) {
  for (const key of [institution.slug, institution.id, normalize(institution.name || institution.title)].filter(Boolean)) if (index.has(String(key))) return index.get(String(key));
  const code = clean(institution.aisheCode || institution.aisheId || institution.code).toLowerCase();
  if (/^[ucs]-\d+$/i.test(code)) return `/institutions/${code.startsWith('u-') ? 'universities' : code.startsWith('c-') ? 'colleges' : 'standalone-institutions'}/${code}/`;
  const id = clean(institution.id || institution.slug);
  return id ? `/universities/details.html?id=${encodeURIComponent(id)}` : '/institutions/';
}
function institutionCategory(institution) {
  const direct = clean(institution.category || institution.institutionCategory);
  if (direct) return direct;
  const code = clean(institution.aisheCode || institution.aisheId || institution.code).toLowerCase();
  if (code.startsWith('u-')) return 'University';
  if (code.startsWith('c-')) return 'College';
  if (code.startsWith('s-')) return 'Standalone institute';
  return '';
}
function profileCompleteness(institution, programme) {
  const checks = [institution.name || institution.title, institution.city, institution.state, institution.institutionType || institution.type, institution.management || institution.ownership, programmeName(programme), field(programme, ['level', 'degreeLevel', 'degree']), field(programme, ['duration', 'courseDuration']), field(programme, ['entranceExams', 'entranceExam', 'examsAccepted']), institution.officialWebsite || institution.website, institution.admissionProcess || institution.admissions, institution.fees, institution.placements];
  return Math.round((checks.filter(value => normalizeSimple(value)).length / checks.length) * 100);
}
function programmeName(programme) { return typeof programme === 'string' ? clean(programme) : clean(field(programme, ['name', 'title', 'programmeName', 'programName', 'courseName'])); }
function field(value, keys) { if (!value || typeof value !== 'object' || Array.isArray(value)) return ''; for (const key of keys) if (value[key] !== undefined && value[key] !== null) return value[key]; return ''; }
function isUsableProgrammeName(value) { const text = normalize(value); return text.length >= 4 && !['programme details will be added soon', 'program details will be added soon', 'course details will be added soon', 'details will be added soon', 'not available', 'na'].includes(text); }
function firstUrl(programme, institution) { return clean([field(programme, ['sourceUrl', 'officialUrl', 'url']), institution.officialWebsite, institution.website, institution.sourceUrl].find(value => /^https?:\/\//i.test(String(value || ''))) || ''); }
function splitValues(value) { const text = normalizeSimple(value); return text ? String(text).split(/\s*(?:,|;|\||\/)\s*/).map(clean).filter(Boolean) : []; }
function normalizeSimple(value) { if (Array.isArray(value)) return value.map(item => typeof item === 'object' ? clean(item.name || item.title || item.label) : clean(item)).filter(Boolean).join(', '); if (value && typeof value === 'object') return clean(value.name || value.title || value.label || value.value); return clean(value); }
function unique(values) { return [...new Set(values.map(clean).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'en')); }
function asArray(value) { return Array.isArray(value) ? value : value ? [value] : []; }
function clean(value) { return String(value ?? '').replace(/\s+/g, ' ').trim(); }
function normalize(value) { return clean(value).toLowerCase().replace(/&/g, ' and ').replace(/\bjewelry\b/g, 'jewellery').replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim(); }
function absolute(value) { const url = clean(value); return /^https?:\/\//i.test(url) ? url : `${SITE_URL}${url.startsWith('/') ? '' : '/'}${url}`; }
function formatCount(value) { return new Intl.NumberFormat('en-IN').format(Number(value || 0)); }
function escapeHtml(value) { return String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
function escapeAttribute(value) { return escapeHtml(value).replace(/`/g, '&#96;'); }
function safeJson(value) { return JSON.stringify(value).replace(/</g, '\\u003c'); }
async function readJsonIfExists(file, fallback) { try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch (error) { if (error?.code === 'ENOENT') return fallback; throw error; } }
async function writeText(file, content) { await writeTextWithRetry(file, content, { makeDirectory: true }); }
async function writeJson(file, value) { await writeText(file, `${JSON.stringify(value, null, 2)}\n`); }
function assert(condition, message) { if (!condition) throw new Error(message); }

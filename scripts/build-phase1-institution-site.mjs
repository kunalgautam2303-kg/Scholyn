#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const OUTPUT_DIR = path.resolve(process.env.SCHOLYN_PHASE1_OUTPUT || '_site');
const SITE_URL = String(process.env.SCHOLYN_SITE_URL || 'https://scholyn.in').replace(/\/+$/, '');
const PAGE_SIZE = Number(process.env.SCHOLYN_PHASE1_PAGE_SIZE || 250);
const SITEMAP_LIMIT = Number(process.env.SCHOLYN_PHASE1_SITEMAP_LIMIT || 25000);
const EXPECTED_TOTAL = Number(process.env.SCHOLYN_PHASE1_EXPECTED_TOTAL || 71841);
const DIRECTORY_URL = 'https://dashboard.aishe.gov.in/hedirectory/';
const WEBSITE_LINK_STATUSES = new Set(['candidate-single-host', 'candidate-shared-host']);
const CATEGORY_META = {
  universities: { segment: 'universities', label: 'Universities and university-level institutions', singular: 'University or university-level institution' },
  colleges: { segment: 'colleges', label: 'Colleges', singular: 'College' },
  standalone: { segment: 'standalone-institutions', label: 'Standalone institutions', singular: 'Standalone institution' }
};

const [registryRows, websiteStatus, curatedMaster, policy, seoManifest, nationalEnrichmentSummary] = await Promise.all([
  readJson('data/registry/aishe/search-index.json'),
  readJson('data/staging/institutions/official-website-status-index.json'),
  readJson('data/generated/institutions/universities.json'),
  readJson('data/phase1-institution-catalog-policy.json'),
  readJsonIfExists('.seo/seo-manifest.json', { pages: [] }),
  readJson('data/generated/institutions/national-enrichment-summary.json')
]);

assert(Array.isArray(registryRows), 'AISHE search index must be an array.');
assert(registryRows.length === EXPECTED_TOTAL, `Phase 1 requires ${EXPECTED_TOTAL} AISHE identities; found ${registryRows.length}.`);
assert(Number(policy.snapshotIdentityCount) === EXPECTED_TOTAL, 'Phase 1 policy identity count is stale.');

await prepareOutputDirectory();

const statusByCode = buildWebsiteStatusMap(websiteStatus);
const curatedIndex = buildCuratedIndex(curatedMaster, seoManifest);
const institutions = registryRows.map((row, sourceIndex) => buildInstitution(row, sourceIndex, statusByCode, curatedIndex));
institutions.sort(compareInstitutions);

assert(institutions.length === EXPECTED_TOTAL, 'Phase 1 catalogue lost AISHE identities during normalization.');
assert(new Set(institutions.map(item => item.code)).size === EXPECTED_TOTAL, 'Phase 1 catalogue contains duplicate AISHE codes.');

await writeFile('assets/css/institution-registry-profile.css', await fs.readFile(path.join(ROOT, 'assets/css/institution-registry-profile.css'), 'utf8'));
await generateEntityPages(institutions);
const hubPages = await generateDirectoryPages(institutions);
const sitemapReport = await generateInstitutionSitemaps(institutions, hubPages);
const coverage = buildCoverageReport(institutions, hubPages, sitemapReport, curatedMaster, websiteStatus, nationalEnrichmentSummary);
await writeJson('data/phase1-institution-coverage.json', coverage);

console.log(`Phase 1 production site generated in ${path.relative(ROOT, OUTPUT_DIR) || OUTPUT_DIR}.`);
console.log(`Institution identity pages: ${format(institutions.length)}.`);
console.log(`Directory and pagination hubs: ${format(hubPages.length)}.`);
console.log(`Institution sitemap URLs: ${format(sitemapReport.entityUrls + sitemapReport.hubUrls)} across ${sitemapReport.files.length} files.`);
console.log(`Curated precedence matches: ${format(coverage.curatedMatches.total)}.`);

async function prepareOutputDirectory() {
  await fs.rm(OUTPUT_DIR, { recursive: true, force: true });
  await fs.mkdir(OUTPUT_DIR, { recursive: true });

  const excludedDirectories = new Set(['.git', '.github', '.seo', '.codex-qa', '_site', 'node_modules', 'scripts', 'tests', 'docs']);
  const entries = await fs.readdir(ROOT, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.name === path.basename(OUTPUT_DIR)) continue;
    const source = path.join(ROOT, entry.name);
    const destination = path.join(OUTPUT_DIR, entry.name);

    if (entry.isDirectory()) {
      if (entry.name.startsWith('.') || excludedDirectories.has(entry.name)) continue;
      await fs.cp(source, destination, { recursive: true, force: true });
      continue;
    }

    if (!entry.isFile() || !isPublicRootFile(entry.name)) continue;
    await fs.copyFile(source, destination);
  }
}

function isPublicRootFile(name) {
  if (['CNAME', 'robots.txt', 'favicon.ico'].includes(name)) return true;
  return /\.(?:html?|css|js|mjs|json|xml|txt|webmanifest|ico|png|jpe?g|svg|webp|avif|pdf)$/i.test(name);
}

function buildWebsiteStatusMap(document) {
  const rows = Array.isArray(document?.rows) ? document.rows : [];
  assert(rows.length === EXPECTED_TOTAL, `Website-status index must contain ${EXPECTED_TOTAL} rows; found ${rows.length}.`);
  const map = new Map();
  for (const row of rows) {
    const code = clean(row?.[0]);
    assert(code, 'Website-status row is missing an AISHE code.');
    assert(!map.has(code), `Duplicate website-status row for ${code}.`);
    map.set(code, {
      status: clean(row?.[1]) || 'missing',
      url: clean(row?.[2]),
      host: clean(row?.[3]),
      reason: clean(row?.[4])
    });
  }
  return map;
}

function buildCuratedIndex(master, manifest) {
  const publicRecords = Array.isArray(master?.universities) ? master.universities : [];
  const byCode = new Map();
  const byNameStateCandidates = new Map();
  const cleanPathBySlug = new Map();

  for (const page of Array.isArray(manifest?.pages) ? manifest.pages : []) {
    if (page?.kind !== 'entity' || !page?.slug || !page?.pathname || !['universities', 'colleges'].includes(page?.type)) continue;
    cleanPathBySlug.set(clean(page.slug), clean(page.pathname));
  }

  for (const record of publicRecords) {
    const code = findAisheCode(record);
    if (code && !byCode.has(code)) byCode.set(code, record);

    const key = identityKey(record?.name || record?.title, record?.state);
    if (!key) continue;
    const records = byNameStateCandidates.get(key) || [];
    records.push(record);
    byNameStateCandidates.set(key, records);
  }

  const byNameState = new Map();
  for (const [key, records] of byNameStateCandidates) {
    if (records.length === 1) byNameState.set(key, records[0]);
  }

  return { publicRecords, byCode, byNameState, cleanPathBySlug };
}

function buildInstitution(row, sourceIndex, statusByCode, curatedIndex) {
  assert(Array.isArray(row) && row.length >= 13, `AISHE source row ${sourceIndex + 1} does not satisfy the compact schema.`);
  const code = clean(row[0]).toUpperCase();
  const name = normalizeDisplayName(row[1]);
  const state = clean(row[2]);
  const district = clean(row[3]);
  const category = clean(row[4]);
  const categoryMeta = CATEGORY_META[category];
  assert(categoryMeta, `Unsupported AISHE category ${category || '(blank)'} for ${code}.`);

  const match = curatedIndex.byCode.get(code)
    ? { record: curatedIndex.byCode.get(code), method: 'exact-aishe-code' }
    : curatedIndex.byNameState.has(identityKey(name, state))
      ? { record: curatedIndex.byNameState.get(identityKey(name, state)), method: 'exact-normalized-name-state' }
      : null;

  const curatedId = clean(match?.record?.id || match?.record?.slug);
  const curatedCleanPath = curatedId ? clean(curatedIndex.cleanPathBySlug.get(curatedId)) : '';
  const publicPath = `/institutions/${categoryMeta.segment}/${code.toLowerCase()}/`;
  const website = statusByCode.get(code) || { status: 'missing', url: '', host: '', reason: 'No website status was available.' };

  return {
    sourceIndex,
    code,
    name,
    state,
    district,
    category,
    categorySegment: categoryMeta.segment,
    categoryLabel: categoryMeta.label,
    categorySingular: categoryMeta.singular,
    institutionType: clean(row[5]),
    aisheListedWebsite: clean(row[6]),
    management: clean(row[7]),
    yearOfEstablishment: clean(row[8]),
    area: clean(row[9]),
    affiliatingUniversityCode: clean(row[10]),
    affiliatingUniversityName: clean(row[11]),
    sourceShard: clean(row[12]),
    website,
    stateSlug: slugify(state || 'state-not-listed'),
    publicPath,
    outputPath: path.join('institutions', categoryMeta.segment, code.toLowerCase(), 'index.html'),
    curatedMatch: Boolean(match),
    curatedMatchMethod: match?.method || '',
    curatedId,
    curatedName: clean(match?.record?.name || match?.record?.title),
    curatedCleanPath,
    curatedDetailsPath: curatedId ? `/universities/details.html?id=${encodeURIComponent(curatedId)}` : '',
    canonicalPath: curatedCleanPath || publicPath,
    indexable: !curatedCleanPath
  };
}

async function generateEntityPages(institutions) {
  const batchSize = 96;
  for (let index = 0; index < institutions.length; index += batchSize) {
    const batch = institutions.slice(index, index + batchSize);
    await Promise.all(batch.map((institution, offset) => {
      const absoluteIndex = index + offset;
      const previous = institutions[absoluteIndex - 1] || null;
      const next = institutions[absoluteIndex + 1] || null;
      return writeFile(institution.outputPath, renderInstitutionPage(institution, previous, next));
    }));
  }
}

async function generateDirectoryPages(institutions) {
  const hubPages = [];
  const byCategory = groupBy(institutions, item => item.category);
  const byState = groupBy(institutions, item => item.state || 'State not listed');

  const nationalPath = '/institutions/';
  await writeFile('institutions/index.html', renderNationalHub(institutions, byCategory, byState));
  hubPages.push({ title: 'India institution directory', publicPath: nationalPath, outputPath: 'institutions/index.html' });

  for (const [category, records] of [...byCategory.entries()].sort(([a], [b]) => a.localeCompare(b, 'en'))) {
    const meta = CATEGORY_META[category];
    const pages = paginate(records, PAGE_SIZE);
    for (let pageIndex = 0; pageIndex < pages.length; pageIndex += 1) {
      const publicPath = pageIndex === 0
        ? `/institutions/${meta.segment}/`
        : `/institutions/${meta.segment}/page/${pageIndex + 1}/`;
      const outputPath = pageIndex === 0
        ? path.join('institutions', meta.segment, 'index.html')
        : path.join('institutions', meta.segment, 'page', String(pageIndex + 1), 'index.html');
      await writeFile(outputPath, renderListingPage({
        canonicalPath: publicPath,
        title: meta.label,
        description: `${format(records.length)} AISHE registry identities in this category, sorted by institution name, state and AISHE code. Browse permanent identity profiles and verify current courses, recognition, admissions and fees through institution-owned and official-authority sources.`,
        records: pages[pageIndex],
        pageIndex,
        totalPages: pages.length,
        basePath: `/institutions/${meta.segment}/`,
        parentLabel: 'All institutions',
        parentPath: '/institutions/'
      }));
      hubPages.push({ title: `${meta.label} page ${pageIndex + 1}`, publicPath, outputPath });
    }
  }

  for (const [state, records] of [...byState.entries()].sort(([a], [b]) => normalize(a).localeCompare(normalize(b), 'en'))) {
    const stateSlug = slugify(state);
    const pages = paginate(records, PAGE_SIZE);
    for (let pageIndex = 0; pageIndex < pages.length; pageIndex += 1) {
      const publicPath = pageIndex === 0
        ? `/institutions/state/${stateSlug}/`
        : `/institutions/state/${stateSlug}/page/${pageIndex + 1}/`;
      const outputPath = pageIndex === 0
        ? path.join('institutions', 'state', stateSlug, 'index.html')
        : path.join('institutions', 'state', stateSlug, 'page', String(pageIndex + 1), 'index.html');
      await writeFile(outputPath, renderListingPage({
        canonicalPath: publicPath,
        title: `Institutions in ${state}`,
        description: `${format(records.length)} AISHE registry identities in ${state}, sorted by institution name, category and AISHE code. Browse permanent identity profiles and verify current courses, recognition, admissions and fees through institution-owned and official-authority sources.`,
        records: pages[pageIndex],
        pageIndex,
        totalPages: pages.length,
        basePath: `/institutions/state/${stateSlug}/`,
        parentLabel: 'All institutions',
        parentPath: '/institutions/'
      }));
      hubPages.push({ title: `Institutions in ${state} page ${pageIndex + 1}`, publicPath, outputPath });
    }
  }

  return hubPages;
}

async function generateInstitutionSitemaps(institutions, hubPages) {
  const snapshotDate = normalizeDate(websiteStatus?.source?.retrievedAt || websiteStatus?.generatedAt || '2026-07-09');
  const entityEntries = institutions
    .filter(item => item.indexable)
    .map(item => ({ loc: `${SITE_URL}${item.publicPath}`, lastmod: snapshotDate }));
  const hubEntries = hubPages.map(item => ({ loc: `${SITE_URL}${item.publicPath}`, lastmod: snapshotDate }));
  const files = [];

  const entityShards = paginate(entityEntries, SITEMAP_LIMIT);
  for (let index = 0; index < entityShards.length; index += 1) {
    const fileName = `sitemap-institutions-${String(index + 1).padStart(3, '0')}.xml`;
    await writeFile(fileName, renderUrlset(entityShards[index]));
    files.push({ fileName, urlCount: entityShards[index].length, type: 'entity' });
  }

  const hubFileName = 'sitemap-institution-hubs.xml';
  await writeFile(hubFileName, renderUrlset(hubEntries));
  files.push({ fileName: hubFileName, urlCount: hubEntries.length, type: 'hub' });

  const existingSitemaps = (await fs.readdir(OUTPUT_DIR))
    .filter(name => /^sitemap-.+\.xml$/i.test(name))
    .filter(name => !files.some(file => file.fileName === name))
    .filter(name => !['sitemap_index.xml', 'sitemap.xml'].includes(name));

  const allSitemapFiles = [
    ...existingSitemaps.map(fileName => ({ fileName, type: 'existing' })),
    ...files
  ].sort((a, b) => a.fileName.localeCompare(b.fileName, 'en'));

  const indexXml = renderSitemapIndex(allSitemapFiles.map(file => ({ loc: `${SITE_URL}/${file.fileName}`, lastmod: snapshotDate })));
  await writeFile('sitemap_index.xml', indexXml);
  await writeFile('sitemap.xml', indexXml);

  return {
    entityUrls: entityEntries.length,
    hubUrls: hubEntries.length,
    files,
    rootIndexChildren: allSitemapFiles.length,
    snapshotDate
  };
}

function buildCoverageReport(institutions, hubPages, sitemapReport, master, statusDocument, enrichmentSummary) {
  const categoryCounts = countBy(institutions, item => item.category);
  const stateCounts = countBy(institutions, item => item.state || 'State not listed');
  const websiteCounts = countBy(institutions, item => item.website.status || 'missing');
  const curatedCodeMatches = institutions.filter(item => item.curatedMatchMethod === 'exact-aishe-code').length;
  const curatedNameStateMatches = institutions.filter(item => item.curatedMatchMethod === 'exact-normalized-name-state').length;
  const canonicalizedToCleanCuratedPage = institutions.filter(item => item.curatedCleanPath).length;

  return {
    schemaVersion: 1,
    status: 'phase-1-generated',
    generatedBy: 'scripts/build-phase1-institution-site.mjs',
    sourceSnapshotRetrievedAt: statusDocument?.source?.retrievedAt || statusDocument?.generatedAt || '',
    sourceIdentityCount: institutions.length,
    generatedEntityPages: institutions.length,
    generatedIndexableEntityPages: institutions.filter(item => item.indexable).length,
    generatedNoindexEntityPages: institutions.filter(item => !item.indexable).length,
    generatedHubPages: hubPages.length,
    cleanUrlPattern: '/institutions/{category}/{aishe-code}/',
    sorting: policy.sorting,
    mergePrecedence: policy.mergePrecedence,
    categories: categoryCounts,
    statesAndUnionTerritories: Object.keys(stateCounts).length,
    websiteStatuses: websiteCounts,
    curatedMaster: {
      publicRecords: Array.isArray(master?.universities) ? master.universities.length : 0,
      internalOnlyRecords: Array.isArray(master?.internalOnlyUniversities) ? master.internalOnlyUniversities.length : 0,
      preservedAsAuthoritative: true
    },
    curatedMatches: {
      exactAisheCode: curatedCodeMatches,
      exactNormalizedNameAndState: curatedNameStateMatches,
      total: curatedCodeMatches + curatedNameStateMatches,
      canonicalizedToCleanCuratedPage
    },
    nationalEnrichment: {
      status: enrichmentSummary?.status || '',
      baselineEnrichedIdentities: Number(enrichmentSummary?.counts?.baselineEnrichedIdentities || 0),
      deepOfficialSourceEnriched: Number(enrichmentSummary?.counts?.deepOfficialSourceEnriched || 0),
      pendingDeepOfficialSourceReview: Number(enrichmentSummary?.counts?.pendingDeepOfficialSourceReview || 0),
      reviewWorkShards: Number(enrichmentSummary?.counts?.reviewWorkShards || 0),
      evidenceTierCounts: enrichmentSummary?.evidenceTierCounts || {},
      uiDesignChanged: enrichmentSummary?.completionContract?.uiDesignChanged === true
    },
    publicationControls: {
      identityOnlyForRegistryProfiles: true,
      aisheListedWebsiteCandidateOnly: true,
      blockedOrInvalidWebsitesLinked: false,
      unsupportedProgrammesAdmissionsFeesApprovalsRankingsPlacementsOutcomesPublished: false
    },
    sitemaps: sitemapReport
  };
}

function renderInstitutionPage(item, previous, next) {
  const canonicalUrl = `${SITE_URL}${item.canonicalPath}`;
  const selfUrl = `${SITE_URL}${item.publicPath}`;
  const robots = item.indexable ? 'index,follow,max-image-preview:large' : 'noindex,follow';
  const title = `${item.name} (${item.code}) | Scholyn Institution Directory`;
  const description = `${item.name} (${item.code}) is listed in the AISHE higher-education directory for ${[item.district, item.state].filter(Boolean).join(', ') || 'India'}. This registry profile does not claim current courses, recognition, admissions or fees.`;
  const websiteLinkAllowed = WEBSITE_LINK_STATUSES.has(item.website.status) && /^https?:\/\//i.test(item.website.url);
  const curatedAction = item.curatedCleanPath
    ? `<a class="registry-button registry-button--primary" href="${escapeAttribute(item.curatedCleanPath)}">View verified Scholyn profile</a>`
    : item.curatedDetailsPath
      ? `<a class="registry-button registry-button--secondary" href="${escapeAttribute(item.curatedDetailsPath)}">View additional Scholyn details</a>`
      : '';
  const curatedNotice = item.curatedMatch
    ? `<section class="registry-section"><h2>Curated Scholyn match</h2><p>Scholyn matched this AISHE identity to the existing canonical record <strong>${escapeHtml(item.curatedName || item.name)}</strong> using ${escapeHtml(formatMatchMethod(item.curatedMatchMethod))}. Existing curated and reviewed data remains authoritative and is not overwritten by this registry page.</p>${curatedAction}</section>`
    : '';
  const websiteAction = websiteLinkAllowed
    ? `<a class="registry-button registry-button--secondary" href="${escapeAttribute(item.website.url)}" target="_blank" rel="nofollow noopener">Open AISHE-listed website candidate</a>`
    : '';
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    name: item.name,
    identifier: { '@type': 'PropertyValue', propertyID: 'AISHE', value: item.code },
    url: selfUrl,
    address: {
      '@type': 'PostalAddress',
      addressLocality: item.district || undefined,
      addressRegion: item.state || undefined,
      addressCountry: 'IN'
    }
  };

  return `<!doctype html>
<html lang="en-IN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeAttribute(description)}">
  <meta name="robots" content="${robots}">
  <link rel="canonical" href="${escapeAttribute(canonicalUrl)}">
  <link rel="stylesheet" href="/assets/css/institution-registry-profile.css">
  <script type="application/ld+json">${safeJson(schema)}</script>
</head>
<body>
  ${renderHeader()}
  <main class="registry-shell">
    <nav class="registry-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/institutions/">Institutions</a> / <a href="/institutions/${item.categorySegment}/">${escapeHtml(item.categoryLabel)}</a> / ${escapeHtml(item.code)}</nav>
    <article class="registry-card">
      <div class="registry-kickers">
        <span class="registry-badge">AISHE registry identity</span>
        ${item.curatedMatch ? '<span class="registry-badge registry-badge--curated">Existing Scholyn record preserved</span>' : ''}
      </div>
      <h1>${escapeHtml(item.name)}</h1>
      <p class="registry-lead">This Phase 1 page makes the AISHE identity publicly addressable while keeping all current programme, admission, fee, recognition, accreditation, placement and outcome claims behind separate official-source review.</p>
      <dl class="registry-facts">
        ${fact('AISHE code', item.code)}
        ${fact('Category', item.categorySingular)}
        ${fact('Institution type listed by AISHE', item.institutionType || 'Not listed')}
        ${fact('State or union territory', item.state || 'Not listed')}
        ${fact('District', item.district || 'Not listed')}
        ${fact('Management listed by AISHE', item.management || 'Not listed')}
        ${fact('Area classification', item.area || 'Not listed')}
        ${fact('Year listed in AISHE', item.yearOfEstablishment || 'Not listed')}
      </dl>
      ${item.affiliatingUniversityName ? `<section class="registry-section"><h2>Affiliation listed in AISHE</h2><p>${escapeHtml(item.affiliatingUniversityName)}${item.affiliatingUniversityCode ? ` (${escapeHtml(item.affiliatingUniversityCode)})` : ''}</p></section>` : ''}
      <section class="registry-section">
        <h2>Website status</h2>
        <p class="registry-source-status"><strong>${escapeHtml(formatWebsiteStatus(item.website.status))}</strong> ${escapeHtml(item.website.reason || '')}</p>
        <div class="registry-actions">${websiteAction}<a class="registry-button registry-button--secondary" href="${DIRECTORY_URL}" target="_blank" rel="nofollow noopener">Open official AISHE directory</a></div>
      </section>
      ${curatedNotice}
      <section class="registry-section">
        <div class="registry-notice"><strong>Decision safeguard:</strong> Do not use this registry identity alone to confirm current courses, admission eligibility, counselling routes, fees, scholarships, approvals, intake, cut-offs, accreditation, rankings, placements, salaries or outcomes. Verify those facts on current institution-owned and official-authority pages.</div>
      </section>
    </article>
    <nav class="registry-pagination" aria-label="Adjacent institutions">
      ${previous ? `<a href="${previous.publicPath}">← ${escapeHtml(previous.name)}</a>` : '<span></span>'}
      ${next ? `<a href="${next.publicPath}">${escapeHtml(next.name)} →</a>` : '<span></span>'}
    </nav>
  </main>
  ${renderFooter()}
</body>
</html>
`;
}

function renderNationalHub(institutions, byCategory, byState) {
  const categoryCards = [...byCategory.entries()]
    .sort(([a], [b]) => a.localeCompare(b, 'en'))
    .map(([category, records]) => {
      const meta = CATEGORY_META[category];
      return `<a href="/institutions/${meta.segment}/">${escapeHtml(meta.label)}<small>${format(records.length)} identities</small></a>`;
    }).join('');
  const stateCards = [...byState.entries()]
    .sort(([a], [b]) => normalize(a).localeCompare(normalize(b), 'en'))
    .map(([state, records]) => `<a href="/institutions/state/${slugify(state)}/">${escapeHtml(state)}<small>${format(records.length)} identities</small></a>`)
    .join('');

  return renderDirectoryDocument({
    canonicalPath: '/institutions/',
    title: 'India College, University and Institute Directory',
    description: `${format(institutions.length)} AISHE institution identities across universities, colleges and standalone institutions. Existing Scholyn records retain precedence over registry-only data.`,
    body: `<section class="registry-directory-card"><h1>India College, University and Institute Directory</h1><p class="registry-lead">Phase 1 provides one permanent registry profile for every AISHE identity in the audited snapshot. Pages are sorted and deduplicated without replacing Scholyn's existing curated data.</p><div class="registry-directory-grid">${categoryCards}</div></section><section class="registry-directory-card" style="margin-top:20px"><h2>Browse by state or union territory</h2><div class="registry-directory-grid">${stateCards}</div></section>`
  });
}

function renderListingPage({ title, description, canonicalPath, records, pageIndex, totalPages, basePath, parentLabel, parentPath }) {
  const list = records.map(item => `<li><a href="${item.publicPath}">${escapeHtml(item.name)}<small>${escapeHtml([item.district, item.state, item.code].filter(Boolean).join(' · '))}</small></a></li>`).join('');
  const previousPath = pageIndex === 0 ? '' : pageIndex === 1 ? basePath : `${basePath}page/${pageIndex}/`;
  const nextPath = pageIndex + 1 >= totalPages ? '' : `${basePath}page/${pageIndex + 2}/`;
  const nav = totalPages > 1
    ? `<nav class="registry-page-nav" aria-label="Directory pagination">${previousPath ? `<a class="registry-button registry-button--secondary" href="${previousPath}">Previous page</a>` : '<span></span>'}<span>Page ${pageIndex + 1} of ${totalPages}</span>${nextPath ? `<a class="registry-button registry-button--secondary" href="${nextPath}">Next page</a>` : '<span></span>'}</nav>`
    : '';

  return renderDirectoryDocument({
    canonicalPath,
    title: `${title}${totalPages > 1 ? ` – Page ${pageIndex + 1}` : ''}`,
    description,
    body: `<nav class="registry-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="${parentPath}">${escapeHtml(parentLabel)}</a> / ${escapeHtml(title)}</nav><section class="registry-directory-card"><h1>${escapeHtml(title)}</h1><p class="registry-lead">${escapeHtml(description)}</p><ul class="registry-list">${list}</ul>${nav}</section>`
  });
}

function renderDirectoryDocument({ title, description, canonicalPath, body }) {
  return `<!doctype html>
<html lang="en-IN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escapeHtml(title)} | Scholyn</title>
  <meta name="description" content="${escapeAttribute(description)}">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <link rel="canonical" href="${SITE_URL}${canonicalPath}">
  <link rel="stylesheet" href="/assets/css/institution-registry-profile.css">
</head>
<body>
  ${renderHeader()}
  <main class="registry-shell">${body}</main>
  ${renderFooter()}
</body>
</html>
`;
}

function renderHeader() {
  return `<header class="registry-header"><div class="registry-header__inner"><a class="registry-brand" href="/">Scholyn</a><nav aria-label="Primary"><a href="/careers/">Careers</a><a href="/universities/">Curated institutions</a><a href="/institutions/">National directory</a></nav></div></header>`;
}

function renderFooter() {
  return `<footer class="registry-footer"><div class="registry-footer__inner">Scholyn Phase 1 national institution coverage. Registry identities remain separate from reviewed official-source enrichment.</div></footer>`;
}

function fact(label, value) {
  return `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`;
}

function renderUrlset(entries) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.map(entry => `  <url>\n    <loc>${xml(entry.loc)}</loc>${entry.lastmod ? `\n    <lastmod>${xml(entry.lastmod)}</lastmod>` : ''}\n  </url>`).join('\n')}\n</urlset>\n`;
}

function renderSitemapIndex(entries) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.map(entry => `  <sitemap>\n    <loc>${xml(entry.loc)}</loc>${entry.lastmod ? `\n    <lastmod>${xml(entry.lastmod)}</lastmod>` : ''}\n  </sitemap>`).join('\n')}\n</sitemapindex>\n`;
}

function groupBy(items, keyFn) {
  const map = new Map();
  for (const item of items) {
    const key = keyFn(item);
    const list = map.get(key) || [];
    list.push(item);
    map.set(key, list);
  }
  return map;
}

function countBy(items, keyFn) {
  return Object.fromEntries([...groupBy(items, keyFn).entries()].map(([key, records]) => [key, records.length]));
}

function paginate(items, size) {
  const pages = [];
  for (let index = 0; index < items.length; index += size) pages.push(items.slice(index, index + size));
  return pages;
}

function compareInstitutions(a, b) {
  return normalize(a.name).localeCompare(normalize(b.name), 'en')
    || normalize(a.state).localeCompare(normalize(b.state), 'en')
    || a.category.localeCompare(b.category, 'en')
    || a.code.localeCompare(b.code, 'en');
}

function findAisheCode(record) {
  const values = [record?.aisheCode, record?.aisheId, record?.aisheID, record?.aishe_code];
  return values.map(clean).find(value => /^[A-Z]-\d+$/i.test(value))?.toUpperCase() || '';
}

function identityKey(name, state) {
  const normalizedName = normalize(name);
  const normalizedState = normalize(state);
  return normalizedName ? `${normalizedName}|${normalizedState}` : '';
}

function normalizeDisplayName(value) {
  return clean(value)
    .replace(/^[:;,\s]+/, '')
    .replace(/^['"]+|['"]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalize(value) {
  return clean(value)
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/\bthe\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function slugify(value) {
  return normalize(value).replace(/\s+/g, '-') || 'not-listed';
}

function clean(value) {
  return String(value ?? '').trim();
}

function format(value) {
  return new Intl.NumberFormat('en-IN').format(Number(value || 0));
}

function normalizeDate(value) {
  return clean(value).match(/^\d{4}-\d{2}-\d{2}/)?.[0] || '';
}

function formatMatchMethod(value) {
  return value === 'exact-aishe-code' ? 'the exact AISHE code' : 'the exact normalized institution name and state';
}

function formatWebsiteStatus(status) {
  return ({
    'candidate-single-host': 'AISHE-listed single-host candidate.',
    'candidate-shared-host': 'AISHE-listed shared-host candidate.',
    'blocked-authority': 'Authority or regulator link blocked.',
    'blocked-aggregator': 'Aggregator link blocked.',
    'blocked-social': 'Social-platform link blocked.',
    'blocked-platform': 'Generic hosted-platform link blocked.',
    'invalid-url': 'Invalid AISHE website value.',
    missing: 'No usable website value listed.'
  })[status] || 'Website verification pending.';
}

function safeJson(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

function escapeHtml(value) {
  return clean(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

function escapeAttribute(value) {
  return escapeHtml(value).replace(/`/g, '&#096;');
}

function xml(value) {
  return clean(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

async function writeFile(relativePath, content) {
  const target = path.join(OUTPUT_DIR, relativePath);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, content, 'utf8');
}

async function writeJson(relativePath, value) {
  await writeFile(relativePath, `${JSON.stringify(value, null, 2)}\n`);
}

async function readJson(file) {
  return JSON.parse(await fs.readFile(path.join(ROOT, file), 'utf8'));
}

async function readJsonIfExists(file, fallback) {
  try {
    return await readJson(file);
  } catch (error) {
    if (error?.code === 'ENOENT') return fallback;
    throw error;
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

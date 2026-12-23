#!/usr/bin/env node
import fs from 'node:fs/promises';
import { retireAssessmentLinksInArtifact } from "../tools/build/retired-assessment.mjs";
import { includeHostingInput } from '../tools/build/hosting-inputs.mjs';
import path from 'node:path';
import { filterGovernmentExamLabels, isGovernmentAisheInstitution } from './public-education-policy.mjs';

const ROOT = process.cwd();
const OUTPUT_DIR = path.resolve(process.env.SCHOLYN_PHASE1_OUTPUT || '_site');
const SITE_URL = String(process.env.SCHOLYN_SITE_URL || 'https://scholyn.in').replace(/\/+$/, '');
const PAGE_SIZE = Number(process.env.SCHOLYN_PHASE1_PAGE_SIZE || 250);
const SITEMAP_LIMIT = Number(process.env.SCHOLYN_PHASE1_SITEMAP_LIMIT || 25000);
const EXPECTED_TOTAL = Number(process.env.SCHOLYN_PHASE1_EXPECTED_TOTAL || 71841);
const DIRECTORY_URL = 'https://dashboard.aishe.gov.in/hedirectory/';
const WEBSITE_LINK_STATUSES = new Set(['candidate-single-host', 'candidate-shared-host']);
const BLOCKED_EVIDENCE_HOSTS = ['shiksha.com', 'careers360.com', 'collegedunia.com', 'collegedekho.com', 'getmyuni.com', 'jagranjosh.com'];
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
const institutions = registryRows
  .map((row, sourceIndex) => buildInstitution(row, sourceIndex, statusByCode, curatedIndex))
  .filter(isGovernmentAisheInstitution);
institutions.sort(compareInstitutions);
assignInstitutionPageTitles(institutions);

assert(institutions.length > 0, 'Government/public institution filter produced an empty catalogue.');
assert(new Set(institutions.map(item => item.code)).size === institutions.length, 'Government/public catalogue contains duplicate AISHE codes.');

await writeFile('assets/css/institution-registry-profile.css', await fs.readFile(path.join(ROOT, 'assets/css/institution-registry-profile.css'), 'utf8'));
await generateEntityPages(institutions);
const hubPages = await generateDirectoryPages(institutions);
const sitemapReport = await generateInstitutionSitemaps(institutions, hubPages);
const coverage = buildCoverageReport(institutions, hubPages, sitemapReport, curatedMaster, websiteStatus, nationalEnrichmentSummary);
await writeJson('data/phase1-institution-coverage.json', coverage);
console.log(`Retired assessment links removed from ${await retireAssessmentLinksInArtifact(OUTPUT_DIR)} generated pages.`);

console.log(`Phase 1 production site generated in ${path.relative(ROOT, OUTPUT_DIR) || OUTPUT_DIR}.`);
console.log(`Institution identity pages: ${format(institutions.length)}.`);
console.log(`Directory and pagination hubs: ${format(hubPages.length)}.`);
console.log(`Institution sitemap URLs: ${format(sitemapReport.entityUrls + sitemapReport.hubUrls)} across ${sitemapReport.files.length} files.`);
console.log(`Curated precedence matches: ${format(coverage.curatedMatches.total)}.`);

async function prepareOutputDirectory() {
  await fs.rm(OUTPUT_DIR, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  await fs.mkdir(OUTPUT_DIR, { recursive: true });

  const entries = await fs.readdir(ROOT, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.name === path.basename(OUTPUT_DIR) || !includeHostingInput(entry.name)) continue;
    const source = path.join(ROOT, entry.name);
    const destination = path.join(OUTPUT_DIR, entry.name);

    if (entry.isDirectory()) {
      await fs.cp(source, destination, {
        recursive: true,
        filter: file => includeHostingInput(path.relative(ROOT, file).split(path.sep).join('/'))
      });
      continue;
    }

    if (!entry.isFile() || !isPublicRootFile(entry.name)) continue;
    await fs.copyFile(source, destination);
  }

  // Hosting excludes docs/**. Publish only the public download next to its page.
  const courseSources = path.join(OUTPUT_DIR, 'course-sources');
  const page = path.join(courseSources, 'index.html');
  const html = await fs.readFile(page, 'utf8');
  const link = 'href="../docs/course-review-queue.csv"';
  assert(html.includes(link), 'Course review download link is missing');
  await fs.copyFile(path.join(ROOT, 'docs/course-review-queue.csv'), path.join(courseSources, 'course-review-queue.csv'));
  await fs.writeFile(page, html.replace(link, 'href="./course-review-queue.csv"'));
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
    curatedRecord: match?.record || null,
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
        description: `${format(records.length)} institutions in this category, sorted by institution name and state. Browse the information currently available in Scholyn.`,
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
        description: `${format(records.length)} institutions in ${state}, sorted by institution name and category. Browse the information currently available in Scholyn.`,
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
    sourceIdentityCount: EXPECTED_TOTAL,
    governmentPublicInstitutionCount: institutions.length,
    publicationScope: 'government-public-only',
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
  const displayName = publicInstitutionName(item);
  const canonicalUrl = `${SITE_URL}${item.canonicalPath}`;
  const selfUrl = `${SITE_URL}${item.publicPath}`;
  const robots = item.indexable ? 'index,follow,max-image-preview:large' : 'noindex,follow';
  const title = item.pageTitle || `${institutionTitleCore(item, false)} | Scholyn College Library`;
  const description = truncateMetaDescriptionAscii(`${displayName} is listed in ${[item.district, item.state].filter(Boolean).join(', ') || 'India'}. Explore the institution information and courses currently available in Scholyn's dataset.`);
  const record = item.curatedRecord || {};
  const sources = collectOfficialSources(record);
  const homepage = sources.find(source => source.kind === 'institution');
  const hasCuratedDetails = Boolean(clean(record.id || record.name || record.title));
  const programmeCount = asArray(record.programs).length;
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    name: displayName,
    url: selfUrl,
    sameAs: homepage ? [homepage.url] : undefined,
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
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css">
  <link rel="stylesheet" href="/assets/css/university-directory.css">
  <link rel="stylesheet" href="/assets/css/university-directory-polish.css">
  <link rel="stylesheet" href="/assets/css/institution-registry-profile.css">
  <link rel="stylesheet" href="/assets/css/institution-library.css">
  <script type="application/ld+json">${safeJson(schema)}</script>
</head>
<body class="university-page">
  ${renderHeader('directory')}
  <main class="uni-detail-main">
    <section class="uni-detail-hero"><div class="uni-shell">
      <nav class="registry-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/institutions/">College Library</a> / <a href="/institutions/${item.categorySegment}/">${escapeHtml(item.categoryLabel)}</a> / ${escapeHtml(displayName)}</nav>
      <div class="uni-detail-grid">
        <article class="uni-detail-title">
          <span class="uni-kicker">${escapeHtml(item.categorySingular)}</span>
          <h1>${escapeHtml(displayName)}</h1>
          <p>${escapeHtml(hasCuratedDetails ? 'This profile shows the institution and course information currently available in Scholyn.' : 'This basic profile makes the institution discoverable while more information is added over time.')}</p>
          <div class="uni-location"><i class="bi bi-geo-alt"></i>${escapeHtml([item.district, item.state, 'India'].filter(Boolean).join(', '))}</div>
          <div class="library-profile-status"><span class="library-status pending">${programmeCount ? `${format(programmeCount)} course option${programmeCount === 1 ? '' : 's'} listed` : 'Basic institution profile'}</span></div>
          <div class="uni-detail-actions">${homepage ? `<a href="${escapeAttribute(homepage.url)}" target="_blank" rel="noopener">Official website <i class="bi bi-box-arrow-up-right"></i></a>` : ''}</div>
        </article>
        <aside class="uni-detail-card"><h2>About this profile</h2><div class="student-notes">
          <div><strong>Available now</strong><span>Institution identity, location and any course or profile details already present in Scholyn.</span></div>
          <div><strong>Missing information</strong><span>Optional fields remain blank until more information is added.</span></div>
          <div><strong>Student check</strong><span>Course availability, fees and admissions can change, so confirm current details with the institution.</span></div>
        </div></aside>
      </div>
    </div></section>
    <section class="uni-detail-section"><div class="uni-shell library-profile-layout">
      <div class="library-profile-content">
        ${hasCuratedDetails ? renderReviewedInstitutionSections(item, record, sources) : renderPendingInstitutionSections(item)}
        <section class="library-section"><div class="library-safeguard"><strong>Information note:</strong> This profile is published from Scholyn's current dataset and may be incomplete. Confirm current courses, eligibility, fees and admissions directly with the institution before making a decision.</div></section>
      </div>
      <aside class="library-profile-sidebar">
        ${renderOfficialSourcePanel(sources)}
      </aside>
    </div></section>
    <div class="uni-shell"><nav class="registry-pagination" aria-label="Adjacent institutions">${previous ? `<a href="${previous.publicPath}">← ${escapeHtml(publicInstitutionName(previous))}</a>` : '<span></span>'}${next ? `<a href="${next.publicPath}">${escapeHtml(publicInstitutionName(next))} →</a>` : '<span></span>'}</nav></div>
  </main>
  ${renderFooter()}
</body>
</html>
`;
}

function renderNationalHub(institutions, byCategory, byState) {
  const featured = institutions.slice(0, 24).map(renderSearchCard).join('');
  const stateOptions = [...byState.keys()]
    .sort((a, b) => normalize(a).localeCompare(normalize(b), 'en'))
    .map(state => `<option value="${escapeAttribute(state)}">${escapeHtml(state)}</option>`)
    .join('');
  const stateLinks = [...byState.entries()]
    .sort(([a], [b]) => normalize(a).localeCompare(normalize(b), 'en'))
    .map(([state, records]) => `<a href="/institutions/state/${slugify(state)}/">${escapeHtml(state)} · ${format(records.length)}</a>`)
    .join('');
  const universityCount = byCategory.get('universities')?.length || 0;
  const collegeCount = byCategory.get('colleges')?.length || 0;
  const standaloneCount = byCategory.get('standalone')?.length || 0;

  return renderLibraryDocument({
    canonicalPath: '/institutions/',
    title: 'India College, University and Institute Directory',
    description: `${format(institutions.length)} government/public Indian universities, colleges and standalone institutions with basic profiles and available course information.`,
    body: `<main>
      <section id="aisheRegistrySection" class="uni-hero" data-browse-mode="true" data-suppress-curated="false"><div class="uni-shell uni-hero-grid">
        <div class="library-directory-copy"><span class="uni-kicker"><i class="bi bi-buildings"></i> Government &amp; public institution search</span><h1>Find government and public universities, colleges and institutes across India.</h1><p>Search ${format(institutions.length)} government/public universities, colleges and standalone institutions. Private institutions are intentionally excluded from Scholyn discovery.</p><p>Profiles will be improved as new official information and corrections become available.</p></div>
        <div class="uni-search-panel"><label for="aisheRegistrySearch">Search by college, university, district or state</label><div class="uni-search-box"><i class="bi bi-search"></i><input id="aisheRegistrySearch" type="search" autocomplete="off" placeholder="Try Rajasthan University, district, state..."><button id="aisheRegistrySearchBtn" type="button">Search</button></div>
          <div class="uni-filter-row"><select id="aisheCategoryFilter"><option value="">All categories</option><option value="universities">Universities</option><option value="colleges">Colleges</option><option value="standalone">Standalone institutions</option></select><select id="aisheStateFilter"><option value="">All states</option>${stateOptions}</select><select id="aisheTypeFilter"><option value="">All types</option></select></div>
          <div class="library-source-note"><strong>Information note.</strong> Profiles reflect Scholyn's current dataset. Confirm time-sensitive course, fee and admission details directly with the institution.</div><p id="aisheSnapshotStatus" class="aishe-snapshot-note" role="status">Loading institution records...</p>
        </div>
      </div></section>
      <section class="uni-stats-band"><div class="uni-shell uni-stat-grid">
        ${statLink('/institutions/', institutions.length, 'Institutions', 'bi-bank')}
        ${statLink('/institutions/universities/', universityCount, 'Universities', 'bi-mortarboard')}
        ${statLink('/institutions/colleges/', collegeCount, 'Colleges', 'bi-buildings')}
        ${statLink('/institutions/standalone-institutions/', standaloneCount, 'Standalone institutions', 'bi-grid-3x3-gap')}
      </div></section>
      <section class="uni-directory-section"><div class="uni-shell"><div class="uni-section-head"><div><span class="uni-kicker">National directory</span><h2>Universities & Colleges</h2><p id="aisheResultsSummary">Showing the first 24 of ${format(institutions.length)} searchable institutions.</p></div><a class="uni-outline-link" href="/universities/">Profiles with additional details <i class="bi bi-arrow-right"></i></a></div><div id="aisheRegistryGrid" class="aishe-registry-grid library-grid">${featured}</div><div id="aisheRegistryEmpty" class="aishe-registry-empty" hidden><h3>No institution found</h3><p>Try another name, district, state or category.</p></div><div class="library-browse-links">${stateLinks}</div></div></section>
    </main>`,
    scripts: '<script src="/assets/js/aishe-registry-search.js" defer></script>'
  });
}

function renderListingPage({ title, description, canonicalPath, records, pageIndex, totalPages, basePath, parentLabel, parentPath }) {
  const list = records.map(item => `<li><a href="${item.publicPath}">${escapeHtml(publicInstitutionName(item))}<small>${escapeHtml([item.district, item.state].filter(Boolean).join(' - '))}</small></a></li>`).join('');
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
  <meta name="description" content="${escapeAttribute(truncateMetaDescriptionAscii(description))}">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <link rel="canonical" href="${SITE_URL}${canonicalPath}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/assets/css/university-directory.css">
  <link rel="stylesheet" href="/assets/css/institution-registry-profile.css">
  <link rel="stylesheet" href="/assets/css/institution-library.css">
</head>
<body class="university-page">
  ${renderHeader('directory')}
  <main class="registry-shell">${body}</main>
  ${renderFooter()}
</body>
</html>
`;
}

function renderLibraryDocument({ title, description, canonicalPath, body, scripts = '' }) {
  return `<!doctype html>
<html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escapeHtml(title)} | Scholyn</title>
  <meta name="description" content="${escapeAttribute(truncateMetaDescriptionAscii(description))}">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <link rel="canonical" href="${SITE_URL}${canonicalPath}">
  <link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css">
  <link rel="stylesheet" href="/assets/css/university-directory.css"><link rel="stylesheet" href="/assets/css/aishe-registry.css"><link rel="stylesheet" href="/assets/css/institution-library.css">
</head><body class="university-page">${renderHeader('directory')}${body}${renderFooter()}${scripts}</body></html>`;
}

function renderHeader(active = '') {
  return `<header class="uni-header"><div class="uni-shell uni-nav"><a class="uni-logo" href="/"><img src="/assets/images/logo.png" alt="Scholyn Logo"><span><strong>Scholyn</strong><small>Career Discovery &amp; Education Network</small></span></a><nav class="uni-links" aria-label="Primary navigation"><a href="/">Home</a><a href="/careers/">Career Library</a><a href="/universities/"${active === 'directory' ? ' class="active"' : ''}>Colleges and universities</a></nav></div></header>`;
}

function renderFooter() {
  return `<footer class="library-footer"><div class="uni-shell">Scholyn publishes available institution information first and improves profiles as new data and corrections become available.</div></footer>`;
}

function fact(label, value) {
  return `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`;
}

function statLink(href, value, label, icon) {
  return `<a class="library-stat-link" href="${href}"><article><i class="bi ${icon}"></i><span>${format(value)}</span><small>${escapeHtml(label)}</small></article></a>`;
}

function renderSearchCard(item) {
  return `<article class="aishe-registry-card"><div class="aishe-card-head"><span class="aishe-registry-badge">${escapeHtml(item.categorySingular)}</span></div><h3><a href="${item.publicPath}">${escapeHtml(publicInstitutionName(item))}</a></h3><p class="aishe-location"><i class="bi bi-geo-alt"></i> ${escapeHtml([item.district, item.state].filter(Boolean).join(', ') || 'Location not listed')}</p><div class="aishe-meta"><span>${escapeHtml(item.institutionType || 'Type not listed')}</span>${item.yearOfEstablishment ? `<span>Established: ${escapeHtml(item.yearOfEstablishment)}</span>` : ''}</div>${item.affiliatingUniversityName ? `<p class="aishe-affiliation"><strong>Affiliating university:</strong> ${escapeHtml(item.affiliatingUniversityName)}</p>` : ''}<p class="aishe-warning">This profile shows the information currently available in Scholyn and will be improved over time.</p><div class="aishe-actions"><a href="${item.publicPath}">View institution profile</a></div></article>`;
}

function assignInstitutionPageTitles(items) {
  const baseGroups = groupBy(items, item => institutionTitleCore(item, false));

  for (const [, group] of baseGroups) {
    if (group.length === 1) {
      group[0].pageTitle = `${institutionTitleCore(group[0], false)} | Scholyn College Library`;
      continue;
    }

    const extendedCounts = new Map();
    for (const item of group) {
      const extended = institutionTitleCore(item, true);
      extendedCounts.set(extended, (extendedCounts.get(extended) || 0) + 1);
    }

    for (const item of group) {
      const extended = institutionTitleCore(item, true);
      const uniqueCore = extendedCounts.get(extended) === 1 ? extended : `${extended}, Scholyn profile ${item.sourceIndex + 1}`;
      item.pageTitle = `${uniqueCore} | Scholyn College Library`;
    }
  }
}

function institutionTitleCore(item, extended) {
  const displayName = publicInstitutionName(item);
  const location = [item.district, item.state].filter(Boolean).join(', ');
  const parts = [displayName, location];

  if (extended) {
    parts.push(
      item.categorySingular,
      item.institutionType,
      item.affiliatingUniversityName ? `affiliated to ${item.affiliatingUniversityName}` : '',
      item.yearOfEstablishment ? `est. ${item.yearOfEstablishment}` : '',
      item.area
    );
  }

  return parts.map(clean).filter(Boolean).join(', ');
}

function renderPendingInstitutionSections(item) {
  const displayName = publicInstitutionName(item);
  return `<section class="library-section"><div class="library-section-head"><div><h2>About this institution</h2><p>Basic public profile</p></div><span class="library-status pending">Available</span></div><p>${escapeHtml(`${displayName} is included in Scholyn's national institution dataset. Additional course, admission, fee and campus information will be added when it becomes available.`)}</p><div class="library-fact-grid">${profileFact('Institution type', item.institutionType)}${profileFact('Management', item.management)}${profileFact('Established', item.yearOfEstablishment)}${profileFact('Affiliating university', item.affiliatingUniversityName)}${profileFact('District', item.district)}${profileFact('State', item.state)}</div></section>`;
}

function renderReviewedInstitutionSections(item, record, sources) {
  const displayName = publicInstitutionName(item);
  const programs = asArray(record.programs);
  const exams = publicList(record.entranceExams);
  const scholarships = publicList(record.scholarships);
  const accreditation = publicList(record.accreditation);
  const rankings = publicList(record.rankings);
  const facilities = publicList(record.facilities);
  const hostels = publicList(record.hostel || record.hostels);
  const feeStructure = record.admissionProfile?.feeStructure && typeof record.admissionProfile.feeStructure === 'object'
    ? record.admissionProfile.feeStructure
    : null;
  const fee = sources.find(source => source.kind === 'fees');
  const placement = sources.find(source => source.kind === 'placements');
  const approvalSources = sources.filter(source => ['approvals', 'accreditation'].includes(source.kind));
  const admissionSources = sources.filter(source => source.kind === 'admissions');
  const contact = record.contact && typeof record.contact === 'object' ? record.contact : null;
  const summary = publicText(record.summary, `${displayName} is included in Scholyn's institution dataset.`);
  const admissionProcess = publicText(record.admissionProcess);
  const placementSummary = publicText(record.placement?.summary || record.placements?.summary);
  const sections = [];

  sections.push(`<section class="library-section"><div class="library-section-head"><div><h2>About this institution</h2><p>Information currently available in Scholyn</p></div><span class="library-evidence-label">Published profile</span></div><p>${escapeHtml(summary)}</p><div class="library-fact-grid">${profileFact('Institution type', record.type || item.institutionType)}${profileFact('Location', [record.city || item.district, record.state || item.state, 'India'].filter(Boolean).join(', '))}${profileFact('Management', item.management)}${profileFact('Established', item.yearOfEstablishment)}${profileFact('Affiliating university', item.affiliatingUniversityName)}${profileFact('Last updated', record.lastVerifiedAt || record.lastReviewed)}</div></section>`);

  if (programs.length) {
    sections.push(`<section class="library-section"><h2>Courses and programmes</h2><div class="library-program-grid">${programs.map(renderProgram).join('')}</div></section>`);
  }

  if (admissionProcess || exams.length || admissionSources.length) {
    sections.push(`<section class="library-section"><h2>Admissions and entrance exams</h2>${admissionProcess ? `<p>${escapeHtml(admissionProcess)}</p>` : ''}${exams.length ? `<div class="library-chip-list">${exams.map(value => `<span>${escapeHtml(value)}</span>`).join('')}</div>` : ''}${renderSourceLinks(admissionSources)}</section>`);
  }

  if (fee || feeStructure || scholarships.length) {
    sections.push(`<section class="library-section"><h2>Fees and scholarships</h2>${fee ? renderSourceLinks([fee]) : ''}${feeStructure ? renderFeeStructure(feeStructure) : ''}${scholarships.length ? `<h3>Scholarships</h3><ul class="library-text-list">${scholarships.map(value => `<li>${escapeHtml(displayValue(value))}</li>`).join('')}</ul>` : ''}</section>`);
  }

  if (accreditation.length || approvalSources.length || rankings.length) {
    sections.push(`<section class="library-section"><h2>Accreditation, approvals and rankings</h2>${accreditation.length ? `<ul class="library-text-list">${accreditation.map(value => `<li>${escapeHtml(displayValue(value))}</li>`).join('')}</ul>` : ''}${renderSourceLinks(approvalSources)}${rankings.length ? `<h3>Rankings</h3><ul class="library-text-list">${rankings.map(value => `<li>${escapeHtml(displayValue(value))}</li>`).join('')}</ul>` : ''}</section>`);
  }

  if (placement || placementSummary) {
    sections.push(`<section class="library-section"><h2>Placement information</h2>${placementSummary ? `<p>${escapeHtml(placementSummary)}</p>` : ''}${placement ? renderSourceLinks([placement]) : ''}</section>`);
  }

  if (facilities.length || hostels.length || contact || asArray(record.socialLinks).length || (record.latitude != null && record.longitude != null)) {
    sections.push(`<section class="library-section"><h2>Campus and contact information</h2>${facilities.length ? `<div class="library-chip-list">${facilities.map(value => `<span>${escapeHtml(value)}</span>`).join('')}</div>` : ''}${hostels.length ? `<h3>Hostels</h3><ul class="library-text-list">${hostels.map(value => `<li>${escapeHtml(value)}</li>`).join('')}</ul>` : ''}${contact ? `<div class="library-fact-grid">${[['Address', contact.address], ['Phone', contact.phone], ['Admissions phone', contact.admissionsPhone], ['Email', contact.email], ['Admissions email', contact.admissionsEmail]].filter(([, value]) => value).map(([label, value]) => profileFact(label, value)).join('')}</div>` : ''}${record.latitude != null && record.longitude != null ? `<div class="library-fact-grid">${profileFact('Latitude / Longitude', `${record.latitude}, ${record.longitude}`)}</div>` : ''}${asArray(record.socialLinks).length ? renderSourceLinks(asArray(record.socialLinks).map(link => ({ url: link.url || link, label: link.name || link.platform || 'Social link', kind: 'social' }))) : ''}</section>`);
  }

  return sections.join('\n');
}

function buildFieldNotes(item, record) {
  const explicitNotes = record.fieldNotes && typeof record.fieldNotes === 'object' ? record.fieldNotes : {};
  const name = publicText(record.name, publicInstitutionName(item)) || 'this institution';
  const reviewedSourcePhrase = safeEvidenceUrl(record.sourceUrl) || safeEvidenceUrl(record.officialWebsite)
    ? 'the reviewed official source set'
    : 'an institution-owned or relevant official-authority source';

  return {
    programs: explicitNotes.programs || `No current programme/course list has been attached from ${reviewedSourcePhrase} for ${name}. Course names, eligibility and duration remain unpublished until an official page lists them.`,
    admissions: explicitNotes.admissions || `No current admission process has been attached from ${reviewedSourcePhrase} for ${name}. Deadlines, eligibility, documents and entrance routes remain unpublished until official admission material is reviewed.`,
    fees: explicitNotes.fees || `No official fee table has been attached from ${reviewedSourcePhrase} for ${name}. Fee amounts, concessions and payable cycles remain unpublished until a current official fee source is available.`,
    scholarships: explicitNotes.scholarships || `No official scholarship or financial-aid source has been attached for ${name}. Scholarship names and eligibility are not inferred from third-party listings.`,
    accreditation: explicitNotes.accreditation || `No current official recognition, approval or accreditation page has been attached for ${name} beyond identity or routing sources.`,
    rankings: explicitNotes.rankings || `No official ranking claim has been attached for ${name}. Rankings are not inferred from third-party pages.`,
    placements: explicitNotes.placements || `No official placement report, salary package, recruiter list or outcome metric has been attached for ${name}. Placement outcomes remain unpublished until an official placement source is reviewed.`,
    facilities: explicitNotes.facilities || `No official facilities, library, laboratory, campus-service, coordinate or social-link source has been attached for ${name}. Campus facilities remain unpublished until a current official source lists them.`,
    hostels: explicitNotes.hostels || `No official hostel source has been attached for ${name}. Hostel availability and charges are not inferred.`
  };
}

function hasDeepFieldGaps(record) {
  const contact = record.contact && typeof record.contact === 'object' ? record.contact : null;
  const contactValues = contact ? Object.values(contact).filter(Boolean) : [];
  const hasAdmissionLink = safeEvidenceUrl(record.admissionsWebsite) || sourceLinkMatches(record, /admission|application/i);
  const hasFeeLink = safeEvidenceUrl(record.feeSource) || safeEvidenceUrl(record.admissionProfile?.feeStructure?.sourceUrl) || sourceLinkMatches(record, /fee/i);
  const hasApprovalLink = safeEvidenceUrl(record.regulatorSourceUrl) || asArray(record.regulatorSources).length || sourceLinkMatches(record, /approval|recognition|accredit|naac|nba|nmc|bci|coa|ugc/i);
  return !asArray(record.programs).length
    || !clean(record.admissionProcess)
    || !hasAdmissionLink
    || !hasFeeLink
    || !asArray(record.scholarships).length
    || (!asArray(record.accreditation).length && !hasApprovalLink)
    || !asArray(record.facilities).length
    || (!record.placement && !record.placements)
    || !contactValues.length;
}

function sourceLinkMatches(record, pattern) {
  return asArray(record.officialLinks).some(source => safeEvidenceUrl(source?.url) && pattern.test(`${source?.name || ''} ${source?.label || ''} ${source?.sourceType || ''}`));
}

function renderFeeStructure(feeStructure) {
  const items = asArray(feeStructure.items).map(renderFeeItem).filter(Boolean);
  const source = publicSourceUrl(feeStructure.sourceUrl, 'Official fee table source');
  const title = publicText(feeStructure.title);
  const note = publicText(feeStructure.note);
  return `<div class="library-fee-profile">${title ? `<h3>${escapeHtml(title)}</h3>` : ''}${note ? `<p>${escapeHtml(note)}</p>` : ''}${items.length ? `<ul class="library-text-list">${items.join('')}</ul>` : ''}${source ? `<a class="program-source-link" href="${escapeAttribute(source)}" target="_blank" rel="noopener">Official fee table source</a>` : ''}</div>`;
}

function renderFeeItem(item) {
  const value = typeof item === 'string' ? { program: item } : item || {};
  const label = publicText([value.program, value.amount].filter(Boolean).join(' - ') || displayValue(item));
  if (!label) return '';
  const details = publicText([value.frequency, value.note].filter(Boolean).join(' | '));
  return `<li><strong>${escapeHtml(label)}</strong>${details ? `<br><span>${escapeHtml(details)}</span>` : ''}</li>`;
}

function renderProgram(program) {
  const value = typeof program === 'string' ? { name: program } : program || {};
  const name = publicText(value.name || 'Officially listed programme', 'Officially listed programme');
  const level = publicText(value.level);
  const stream = publicText(value.stream);
  const duration = publicText(value.duration);
  const eligibility = publicText(value.eligibility);
  const specializations = publicList(value.specializations);
  const entranceExams = filterGovernmentExamLabels(publicList(value.entranceExams));
  const source = publicSourceUrl(value.sourceUrl, 'Official programme source');
  return `<article class="library-program"><h3>${escapeHtml(name)}</h3>${level ? `<p><strong>Level:</strong> ${escapeHtml(level)}</p>` : ''}${stream ? `<p><strong>Stream:</strong> ${escapeHtml(stream)}</p>` : ''}${duration ? `<p><strong>Duration:</strong> ${escapeHtml(duration)}</p>` : ''}${eligibility ? `<p><strong>Eligibility:</strong> ${escapeHtml(eligibility)}</p>` : ''}${specializations.length ? `<div class="library-chip-list">${specializations.map(item => `<span>${escapeHtml(item)}</span>`).join('')}</div>` : ''}${entranceExams.length ? `<p><strong>Entrance route:</strong> ${escapeHtml(entranceExams.join(', '))}</p>` : ''}${source ? `<a class="program-source-link" href="${escapeAttribute(source)}" target="_blank" rel="noopener">Official programme source</a>` : ''}</article>`;
}

function renderOfficialSourcePanel(sources) {
  const links = sources.filter(source => !isAishePublicSource(source));
  return `<section class="library-section"><h2>Source links</h2>${links.length ? renderSourceLinks(links) : '<p>No source link is currently listed for this profile.</p>'}<p style="margin-top:12px">Information can change. Confirm important decisions directly with the institution.</p></section>`;
}

function renderAisheFacts(item) {
  return '';
}

function collectOfficialSources(record) {
  const result = [];
  const seen = new Set();
  const add = (value, label, kind) => {
    const url = safeEvidenceUrl(value);
    if (!url || seen.has(url)) return;
    if (isAishePublicSource({ url, label, kind })) return;
    seen.add(url);
    result.push({ url, label: clean(label) || 'Official source', kind });
  };
  add(record.officialWebsite, record.officialWebsiteLabel || 'Official homepage', 'institution');
  add(record.admissionsWebsite, record.admissionsWebsiteLabel || 'Official admissions page', 'admissions');
  add(record.feeSource, 'Official fee source', 'fees');
  add(record.contact?.sourceUrl, 'Official contact page', 'contact');
  for (const source of asArray(record.officialLinks)) add(source?.url, source?.name || 'Official institution page', classifySource(source?.name, source?.sourceType));
  for (const source of asArray(record.regulatorSources)) add(source?.url, source?.name || 'Official regulator source', 'regulator');
  add(record.sourceUrl, record.sourceLabel || 'Reviewed official source', /ugc|aishe|regulator/i.test(record.sourceLabel || '') ? 'regulator' : 'review');
  return result;
}

function classifySource(name, type) {
  const value = `${name || ''} ${type || ''}`.toLowerCase();
  if (/admission|application/.test(value)) return 'admissions';
  if (/fee/.test(value)) return 'fees';
  if (/program|course|academic|curricul/.test(value)) return 'programmes';
  if (/placement|career services|recruit/.test(value)) return 'placements';
  if (/accredit|naac|nba/.test(value)) return 'accreditation';
  if (/approval|recognition|statutory|mandatory|act|ordinance/.test(value)) return 'approvals';
  if (/ugc|aishe|regulator/.test(value)) return 'regulator';
  return 'official-page';
}

function renderSourceLinks(sources) {
  const valid = sources.filter(source => safeEvidenceUrl(source?.url) && !isAishePublicSource(source));
  return valid.length ? `<div class="library-source-list">${valid.map(source => `<a href="${escapeAttribute(source.url)}" target="_blank" rel="noopener"><span>${escapeHtml(source.label)}<small>${escapeHtml(source.kind === 'regulator' ? 'Verification-only regulator source' : 'Institution-owned or official source')}</small></span><i class="bi bi-box-arrow-up-right"></i></a>`).join('')}</div>` : '';
}

function isAishePublicSource(source) {
  const text = `${source?.url || ''} ${source?.label || ''} ${source?.kind || ''}`.toLowerCase();
  return text.includes('aishe') || text.includes('aishe.gov.in');
}

function isDeepOfficialReview(record) {
  const reviewedStatus = ['official-source-enriched', 'source-limited'].includes(clean(record?.reviewStatus));
  const datedReview = /^\d{4}-\d{2}-\d{2}/.test(clean(record?.lastVerifiedAt));
  const verifiedWebsite = clean(record?.officialWebsiteVerificationStatus) === 'verified';
  const explicitBoundary = asArray(record?.sourceLimitations).length > 0
    || Boolean(record?.fieldNotes && Object.keys(record.fieldNotes).length);
  return reviewedStatus && datedReview && (verifiedWebsite || explicitBoundary);
}

function safeEvidenceUrl(value) {
  const text = clean(value);
  if (!/^https?:\/\//i.test(text)) return '';
  try {
    const parsed = new URL(text);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    return BLOCKED_EVIDENCE_HOSTS.some(blocked => host === blocked || host.endsWith(`.${blocked}`)) ? '' : parsed.href;
  } catch {
    return '';
  }
}

function asArray(value) {
  return Array.isArray(value) ? value.filter(Boolean) : value ? [value] : [];
}

function displayValue(value) {
  return typeof value === 'string' || typeof value === 'number' ? clean(value) : clean(value?.name || value?.title || value?.label);
}

function publicInstitutionName(item) {
  const value = typeof item === 'string' ? clean(item) : clean(item?.name);
  if (!value) return 'Institution profile';
  if (/\bAISHE\b/i.test(value)) {
    const category = typeof item === 'object' && item?.categorySingular ? item.categorySingular : 'Institution';
    return `${category} profile`;
  }
  return value;
}

function publicList(value) {
  return asArray(value).map(item => publicText(item)).filter(Boolean);
}

function publicText(value, fallback = '') {
  const text = displayValue(value);
  if (!text) return clean(fallback);
  if (!containsPublicRegistryTerm(text)) return text;

  const cleaned = text
    .split(/(?<=[.!?])\s+/)
    .map(clean)
    .filter(sentence => sentence && !containsPublicRegistryTerm(sentence))
    .join(' ');

  if (cleaned.length >= 40) return cleaned;
  return clean(fallback);
}

function publicSourceUrl(value, label = '') {
  const url = safeEvidenceUrl(value);
  return url && !isAishePublicSource({ url, label }) ? url : '';
}

function containsPublicRegistryTerm(value) {
  return /\bAISHE\b|\bEISH\b|AISHE-listed|aishe\.gov\.in|identity metadata|website candidate|registry-only identity/i.test(clean(value));
}

function profileFact(label, value) {
  const publicValue = publicText(value);
  return publicValue ? `<div class="library-fact"><strong>${escapeHtml(label)}</strong><span>${escapeHtml(publicValue)}</span></div>` : '';
}

function pendingPanel(message) {
  return `<div class="library-pending"><i class="bi bi-shield-exclamation"></i> ${escapeHtml(message)}</div>`;
}

function fieldNotePanel(note, fallback) {
  const values = publicList(note);
  if (values.length) {
    return `<div class="library-pending"><i class="bi bi-shield-exclamation"></i><ul>${values.map(value => `<li>${escapeHtml(value)}</li>`).join('')}</ul></div>`;
  }
  return fallback ? pendingPanel(fallback) : '';
}

function truncateMetaDescriptionAscii(value) {
  const maxLength = 180;
  const suffix = '...';
  const text = clean(value);
  if (escapeAttribute(text).length <= maxLength) return text;

  let candidate = text;
  while (candidate.length > 40 && escapeAttribute(`${candidate}${suffix}`).length > maxLength) {
    candidate = candidate.slice(0, -1);
  }

  const wordSafe = candidate.replace(/\s+\S*$/, '').trim();
  const result = `${wordSafe.length >= 40 ? wordSafe : candidate.trim()}${suffix}`;
  if (escapeAttribute(result).length <= maxLength) return result;

  let fallback = candidate.trimEnd();
  while (fallback.length > 0 && escapeAttribute(`${fallback}${suffix}`).length > maxLength) {
    fallback = fallback.slice(0, -1).trimEnd();
  }
  return `${fallback}${suffix}`;
}

function truncateMetaDescription(value) {
  const text = clean(value);
  if (escapeAttribute(text).length <= 178) return text;
  let candidate = text;
  while (candidate.length > 40 && escapeAttribute(`${candidate}…`).length > 178) candidate = candidate.slice(0, -1);
  const wordSafe = candidate.replace(/\s+\S*$/, '').trim();
  return `${wordSafe.length >= 40 ? wordSafe : candidate.trim()}…`;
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
  return value === 'exact-aishe-code' ? 'the registry identifier' : 'the exact normalized institution name and state';
}

function formatWebsiteStatus(status) {
  return ({
    'candidate-single-host': 'Official website verification pending.',
    'candidate-shared-host': 'Shared-host review required.',
    'blocked-authority': 'Authority or regulator link blocked.',
    'blocked-aggregator': 'Aggregator link blocked.',
    'blocked-social': 'Social-platform link blocked.',
    'blocked-platform': 'Generic hosted-platform link blocked.',
    'invalid-url': 'Invalid website value.',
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

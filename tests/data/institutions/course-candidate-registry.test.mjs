import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('approved Course Library catalogue remains separate from internal candidates', async () => {
  const [publicCatalogue, candidateCatalogue] = await Promise.all([
    readJson('data/courses.json'),
    readJson('data/course-candidates.json')
  ]);
  const publicCourses = publicCatalogue.courses || [];
  const candidates = candidateCatalogue.candidates || [];

  assert.equal(publicCatalogue.meta?.status, 'approved-public-catalogue');
  assert.equal(candidateCatalogue.meta?.status, 'internal-review-candidates');
  assert.equal(publicCourses.length, 0);
  assert.ok(candidates.length > 0);
  assert.ok(candidates.every(candidate => candidate.indexable === false));
  assert.ok(candidates.every(candidate => candidate.reviewStatus === 'draft'));
  assert.ok(candidates.every(candidate => candidate.eligibleForPublication === false));
});

test('course candidates use unique IDs, normalized keys and evidence-backed labels', async () => {
  const candidates = (await readJson('data/course-candidates.json')).candidates || [];
  const ids = candidates.map(candidate => candidate.id);
  const keys = candidates.map(candidate => candidate.normalizedKey);

  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(keys).size, keys.length);
  for (const candidate of candidates) {
    assert.match(candidate.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.ok(candidate.name);
    assert.ok(['named-course', 'degree-family', 'combined-degree-family'].includes(candidate.specificity));
    assert.ok(candidate.institutionCount >= 1);
    assert.ok(candidate.evidenceCount >= candidate.institutionCount);
    assert.ok(Array.isArray(candidate.institutions) && candidate.institutions.length >= 1);
    assert.ok(candidate.institutions.every(institution => institution.id && institution.name));
    assert.ok(candidate.sourceUrls.every(url => /^https?:\/\//.test(url)));
  }
});

test('generic streams and unsupported labels do not become course candidates', async () => {
  const [candidateCatalogue, summary] = await Promise.all([
    readJson('data/course-candidates.json'),
    readJson('data/course-candidate-summary.json')
  ]);
  const candidateNames = new Set((candidateCatalogue.candidates || []).map(candidate => normalize(candidate.name)));
  const prohibited = [
    'architecture',
    'planning',
    'design',
    'medicine',
    'health sciences',
    'engineering',
    'management',
    'law',
    'nursing',
    'allied health',
    'official admission process'
  ];

  for (const label of prohibited) assert.equal(candidateNames.has(label), false, `${label} must not be a course candidate`);
  assert.ok(summary.counts?.rejectedLabels > 0);
  assert.ok(summary.rejectedPreview.some(item => /generic|no-recognised/.test(item.reason)));
});

test('every candidate carries the complete publication verification checklist', async () => {
  const candidates = (await readJson('data/course-candidates.json')).candidates || [];
  const required = new Set([
    'courseOverview',
    'eligibility',
    'duration',
    'curriculumOrSubjects',
    'admissionProcess',
    'entranceExams',
    'officialFeeSource',
    'institutionsOffering',
    'careerOutcomes',
    'salaryContext',
    'futureScope',
    'faqs',
    'primarySources',
    'lastVerifiedAt',
    'nextReviewAt'
  ]);

  for (const candidate of candidates) {
    assert.deepEqual(new Set(candidate.requiredVerificationFields), required);
    for (const volatile of ['annualFee', 'fees', 'salary', 'cutoff', 'ranking', 'placementRate', 'approvedIntake', 'seatCount']) {
      assert.equal(Object.hasOwn(candidate, volatile), false);
    }
  }
});

test('candidate summary covers every priority tier and is deterministically ordered', async () => {
  const [candidateCatalogue, summary] = await Promise.all([
    readJson('data/course-candidates.json'),
    readJson('data/course-candidate-summary.json')
  ]);
  const candidates = candidateCatalogue.candidates || [];
  const tierTotal = ['P0', 'P1', 'P2', 'P3'].reduce((sum, tier) => sum + Number(summary.counts?.[`priority${tier}`] || 0), 0);
  const scores = candidates.map(candidate => candidate.priorityScore);

  assert.equal(summary.status, 'operations-summary-only');
  assert.equal(summary.counts.candidates, candidates.length);
  assert.equal(tierTotal, candidates.length);
  assert.deepEqual(scores, [...scores].sort((first, second) => second - first));
  assert.equal(summary.publicationBoundary.candidateEntityPages, 0);
  assert.equal(summary.publicationBoundary.candidateSitemapEntries, 0);
  assert.ok(summary.topPriority.length <= 50);
});

test('internal course candidates never enter SEO pages or sitemaps', async () => {
  const [candidateCatalogue, seoManifest, sitemapIndex] = await Promise.all([
    readJson('data/course-candidates.json'),
    readJson('.seo/seo-manifest.json'),
    fs.readFile('sitemap.xml', 'utf8')
  ]);
  const candidateSlugs = new Set((candidateCatalogue.candidates || []).map(candidate => candidate.id));
  const publicCoursePages = (seoManifest.pages || []).filter(page => page.type === 'courses' && page.kind === 'entity');

  assert.equal(publicCoursePages.some(page => candidateSlugs.has(page.slug)), false);
  for (const slug of [...candidateSlugs].slice(0, 50)) {
    assert.equal(sitemapIndex.includes(`/courses/${slug}/`), false, `${slug} leaked into sitemap.xml`);
  }
});

test('course candidate generation and staging are part of the canonical production pipeline', async () => {
  const [packageJson, runner, staging, workflow] = await Promise.all([
    readJson('package.json'),
    fs.readFile('scripts/run-course-candidate-registry.mjs', 'utf8'),
    fs.readFile('scripts/stage-generated-output.sh', 'utf8'),
    fs.readFile('.github/workflows/sync-generated-output-pr.yml', 'utf8')
  ]);

  assert.match(packageJson.scripts['data:courses:candidates'], /run-course-candidate-registry\.mjs/);
  assert.match(runner, /build-course-candidate-registry\.mjs/);
  assert.match(packageJson.scripts['data:courses:candidates'], /validate-course-candidate-registry\.mjs/);
  assert.match(packageJson.scripts.generate, /data:courses:candidates/);
  assert.equal(packageJson.scripts['seo:build'], 'npm run generate');
  assert.match(packageJson.scripts.build, /npm run generate/);
  assert.match(packageJson.scripts.build, /npm run validate/);
  assert.match(staging, /data\/course-candidates\.json/);
  assert.match(staging, /data\/course-candidate-summary\.json/);
  assert.match(workflow, /npm run build/);
  assert.match(workflow, /scripts\/stage-generated-output\.sh/);
});

function normalize(value) {
  return String(value || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

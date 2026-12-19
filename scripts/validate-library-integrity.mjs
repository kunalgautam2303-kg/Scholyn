#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { SEO_CONFIG } from './scholyn-seo/config.mjs';
import { buildPublicationReports } from './scholyn-seo/publication-quality.mjs';

const root = process.cwd();
const errors = [];
const report = {
  generatedAt: null,
  courseLibrary: {},
  careerLibrary: {},
  examLibrary: {}
};

function readJson(relativePath) {
  const absolutePath = path.join(root, relativePath);
  if (!fs.existsSync(absolutePath)) {
    errors.push(`Missing required JSON: ${relativePath}`);
    return {};
  }
  try {
    return JSON.parse(fs.readFileSync(absolutePath, 'utf8'));
  } catch (error) {
    errors.push(`Invalid JSON in ${relativePath}: ${error.message}`);
    return {};
  }
}

function exists(relativePath) {
  return fs.existsSync(path.join(root, relativePath));
}

function sitemapUrls(relativePath) {
  if (!exists(relativePath)) {
    errors.push(`Missing sitemap: ${relativePath}`);
    return [];
  }
  const xml = fs.readFileSync(path.join(root, relativePath), 'utf8');
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1].trim());
}

function assert(condition, message) {
  if (!condition) errors.push(message);
}

function unique(values) {
  return [...new Set(values)];
}

const courseDoc = readJson('data/courses.json');
report.generatedAt = courseDoc.meta?.lastReviewed || null;
const courses = Array.isArray(courseDoc.courses) ? courseDoc.courses : [];
const approvedCourses = courses.filter((course) =>
  course?.reviewStatus === 'approved' &&
  course?.indexable === true &&
  course?.profileComplete === true
);
const courseTarget = Number(courseDoc.meta?.productionTarget || 0);
const courseIds = approvedCourses.map((course) => String(course.id || '').trim()).filter(Boolean);
const coursePageIds = courseIds.filter((id) => exists(path.join('courses', id, 'index.html')));
const courseSitemapUrls = sitemapUrls('sitemap-courses.xml');
const courseSitemapIds = courseSitemapUrls
  .map((url) => url.match(/\/courses\/([^/]+)\/?$/)?.[1] || '')
  .filter(Boolean);

assert(courseTarget > 0, 'Course Library production target must be a positive integer.');
assert(courses.length === courseTarget, `Course catalogue drift: target=${courseTarget}, records=${courses.length}.`);
assert(approvedCourses.length === courseTarget, `Course approval drift: target=${courseTarget}, approved/indexable/complete=${approvedCourses.length}.`);
assert(unique(courseIds).length === courseIds.length, 'Course Library contains duplicate approved IDs.');
assert(coursePageIds.length === courseIds.length, `Course page drift: approved=${courseIds.length}, generated pages found=${coursePageIds.length}.`);
for (const id of courseIds) {
  assert(exists(path.join('courses', id, 'index.html')), `Missing generated course page: courses/${id}/index.html`);
}
assert(unique(courseSitemapIds).length === courseSitemapIds.length, 'Course sitemap contains duplicate course URLs.');
// Source approval is distinct from eligibility for the current sitemap.
// Only a dated freshness hold is allowed, and then only with all three
// safeguards: editorial queue, noindex page and exclusion from the sitemap.
const decisions = buildPublicationReports('courses', approvedCourses, SEO_CONFIG.collections.courses);
const held = new Map();
const published = new Set();
for (const { slug, publishable, errors: reasons } of decisions) {
  assert(courseIds.includes(slug), 'Unknown course slug: ' + slug);
  const file = path.join('courses', slug, 'index.html');
  const noindex = exists(file) && /<meta\s+name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(fs.readFileSync(file, 'utf8'));
  if (publishable) {
    published.add(slug);
    assert(!noindex, 'Publishable course incorrectly deindexed: ' + slug);
    assert(courseSitemapIds.includes(slug), 'Publishable course missing from sitemap: ' + slug);
  } else {
    const overdue = reasons.length === 1 && /^Freshness review is overdue since (\d{4}-\d{2}-\d{2})$/.exec(reasons[0]);
    assert(overdue, 'Course publication error: ' + slug + ' ' + reasons.join(', '));
    if (overdue) held.set(slug, overdue[1]);
    assert(noindex, 'Held course must be marked noindex: ' + slug);
  }
}
const queuePath = 'docs/course-review-queue.csv';
const queue = exists(queuePath) ? fs.readFileSync(queuePath,'utf8').trim().split(/\r?\n/).slice(1) : [];
assert(queue.length === held.size, 'Course review queue is out of sync. Regenerate it with node scripts/build-discovery.mjs.');
const queued = new Set();
for (const row of queue) {
  const [slug,due,owner,action] = row.split(',');
  assert(!queued.has(slug) && held.get(slug) === due && owner && action, 'Invalid or duplicate course review entry: ' + slug);
  queued.add(slug);
}
assert(published.size + held.size === courseIds.length, 'Every approved course must be accounted for.');
assert(courseSitemapIds.length === published.size, 'Course sitemap and publication count differ.');
for (const id of courseSitemapIds) {
  assert(published.has(id), 'Unapproved or stale course present in sitemap: ' + id);
}

report.courseLibrary = {
  targetProfiles: courseTarget,
  catalogueRecords: courses.length,
  approvedProfiles: approvedCourses.length,
  generatedPages: coursePageIds.length,
  pendingFreshnessReview: held.size,
  sitemapProfiles: courseSitemapIds.length
};

const careerIndex = readJson('data/careers.json');
const domains = Array.isArray(careerIndex.domains) ? careerIndex.domains : [];
let indexedCareerPlacements = 0;
const canonicalCareerNames = new Map();

for (const domain of domains) {
  const domainId = String(domain?.id || '').trim();
  const file = String(domain?.file || '').trim();
  assert(Boolean(domainId), 'Career domain is missing id.');
  assert(Boolean(file), `Career domain ${domainId || '(unknown)'} is missing source file.`);
  if (!domainId || !file) continue;

  const domainDoc = readJson(path.join('data', file));
  const careers = Array.isArray(domainDoc.careers) ? domainDoc.careers : [];
  indexedCareerPlacements += careers.length;

  for (const career of careers) {
    const careerId = String(career?.id || '').trim();
    const careerName = String(career?.name || '').trim();
    assert(Boolean(careerId), `Career in domain ${domainId} is missing id.`);
    if (!careerId) continue;

    const existingName = canonicalCareerNames.get(careerId);
    if (existingName && careerName && existingName !== careerName) {
      errors.push(`Career slug collision with different names: ${careerId} (${existingName} vs ${careerName}).`);
    } else if (!existingName) {
      canonicalCareerNames.set(careerId, careerName);
    }
  }
}

const careerIds = [...canonicalCareerNames.keys()].sort();
const generatedCareerIds = careerIds.filter((id) => exists(path.join('careers', id, 'index.html')));
const careerSitemapUrls = sitemapUrls('sitemap-careers.xml');
const studyAreaManifest = readJson('data/generated/study-areas/pages.json');
const flatStudyAreaCareerIds = new Set(
  (Array.isArray(studyAreaManifest.pages) ? studyAreaManifest.pages : [])
    .map((page) => String(page?.pathname || '').match(/^\/careers\/([^/]+)\/$/)?.[1] || '')
    .filter(Boolean)
);
const careerSitemapIds = careerSitemapUrls
  .map((url) => url.match(/\/careers\/([^/]+)\/?$/)?.[1] || '')
  .filter((id) => id && id !== 'careers' && !flatStudyAreaCareerIds.has(id));

assert(generatedCareerIds.length === careerIds.length, `Career page drift: canonical profiles=${careerIds.length}, generated=${generatedCareerIds.length}.`);
for (const id of careerIds) {
  assert(exists(path.join('careers', id, 'index.html')), `Missing generated career page: careers/${id}/index.html`);
}
assert(unique(careerSitemapIds).length === careerSitemapIds.length, 'Career sitemap contains duplicate canonical career URLs.');
assert(careerSitemapIds.length === careerIds.length, `Career sitemap drift: canonical profiles=${careerIds.length}, sitemap entities=${careerSitemapIds.length}.`);
for (const id of careerIds) {
  assert(careerSitemapIds.includes(id), `Canonical career missing from sitemap: ${id}`);
}
for (const id of careerSitemapIds) {
  assert(careerIds.includes(id), `Stale or non-canonical flat career URL present in sitemap: ${id}`);
}

report.careerLibrary = {
  activeDomains: domains.length,
  indexedPlacements: indexedCareerPlacements,
  canonicalProfiles: careerIds.length,
  generatedPages: generatedCareerIds.length,
  sitemapProfiles: careerSitemapIds.length,
  studyAreaFlatRoutesExcluded: flatStudyAreaCareerIds.size
};

const examDoc = readJson('data/exams.json');
const exams = Array.isArray(examDoc.exams) ? examDoc.exams : [];
const examTarget = Number(examDoc.productionTarget || examDoc.meta?.productionTarget || 0);
if (examTarget > 0) {
  assert(exams.length === examTarget, `Exam catalogue drift: target=${examTarget}, records=${exams.length}.`);
}
report.examLibrary = {
  targetProfiles: examTarget || null,
  catalogueRecords: exams.length
};

const outputDir = path.join(root, 'data', 'generated');
fs.mkdirSync(outputDir, { recursive: true });
fs.writeFileSync(path.join(outputDir, 'library-integrity.json'), JSON.stringify(report, null, 2) + '\n');

if (errors.length) {
  console.error(`Library integrity validation failed with ${errors.length} issue(s):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log('Library integrity validation passed.');
console.log(JSON.stringify(report, null, 2));

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import { readCandidateStore } from '../scripts/course-candidate-store.mjs';

test('homepage keeps student-first design while restoring core discovery tools', async () => {
  const html = await fs.readFile('index.html', 'utf8');
  for (const value of [
    'assessment/index.html',
    '/study-abroad/',
    'careers/guides.html',
    'href="./career-guidance/"',
    'Career Counselor Workspace',
    'counselor-academy/index.html'
  ]) {
    assert.ok(html.includes(value), `homepage missing ${value}`);
  }
  assert.match(html, /What are you trying to decide\?/i);
  const guidance = await fs.readFile('career-guidance/index.html', 'utf8');
  assert.doesNotMatch(html, /id="student-stage"|Make your next decision with confidence/i);
  const title = guidance.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || '';
  assert.equal(title.replace(/<[^>]*>/g, '').trim(), 'Make your next decision with confidence.');
  for (const path of ['assessment', 'pathways', 'faq']) {
    assert.ok(guidance.includes(`href="../${path}/"`), path);
  }
  for (const stage of ['secondary', 'senior', 'graduate', 'college']) {
    assert.ok(guidance.includes(`data-stage="${stage}"`), stage);
  }
  assert.match(html, /Your future has no borders/i);
  assert.doesNotMatch(html, /Common starting points|starting-points|pathway-section|home-library-preview|home-resources/i);
  assert.doesNotMatch(html, /Scholyn Access Model|DISCOVERY READY|persistent login on this device/i);
});

test('assessment and counselor workspace use the compact shared product shell', async () => {
  const [assessment, counselor] = await Promise.all([
    fs.readFile('assessment/index.html', 'utf8'),
    fs.readFile('counselor-academy/index.html', 'utf8')
  ]);

  for (const html of [assessment, counselor]) {
    assert.match(html, /scholyn-public-header/);
    assert.match(html, /public-editorial\.css/);
    assert.match(html, /scholyn-public-brand/);
    assert.doesNotMatch(html, /<header class="header">/);
  }
});

test('broader Course Library discovery remains separate from reviewed entity publication', async () => {
  const [discovery, publicCatalogue, candidateCatalogue] = await Promise.all([
    readJson('data/generated/courses/discovery-index.json'),
    readJson('data/courses.json'),
    readCandidateStore('data/course-candidates.json')
  ]);

  const reviewed = publicCatalogue.courses || [];
  const candidates = candidateCatalogue.candidates || [];

  assert.equal(discovery.meta.status, 'discovery-only');
  assert.equal(discovery.meta.reviewedGuideCount, reviewed.length);
  assert.equal(reviewed.length, 229);
  assert.ok(discovery.courses.length > 100, 'expected a substantial verified institution-observed course directory');
  // Safety is enforced by public fields and publication behavior; row counts may match after alias promotion.
  assert.ok(discovery.courses.length <= candidates.length, 'public discovery cannot exceed the internal candidate queue');

  for (const item of discovery.courses.slice(0, 250)) {
    assert.ok(item.name);
    assert.ok(item.institutionCount >= 1);
    assert.ok(item.verifiedWebsiteCount >= 1);
    assert.equal(Object.hasOwn(item, 'sourceUrls'), false);
    assert.equal(Object.hasOwn(item, 'institutions'), false);
    assert.equal(Object.hasOwn(item, 'indexable'), false);
    assert.equal(Object.hasOwn(item, 'eligibleForPublication'), false);
  }
});

test('Course Library generator adds reviewed-guide and broader-discovery UI', async () => {
  const polish = await fs.readFile('scripts/polish-public-seo-ui.mjs', 'utf8');
  const courseDiscovery = await fs.readFile('assets/js/course-discovery.js', 'utf8');
  assert.match(polish, /polishCourseHub/);
  assert.match(polish, /Counselor-style course guides/);
  assert.match(polish, /Government Colleges &amp; Public Institutions/);
  assert.match(courseDiscovery, /verified institution website/);
});

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

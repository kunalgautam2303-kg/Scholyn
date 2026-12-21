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
    'Explore career guidance',
    'Career Counselor Workspace',
    'counselor-academy/index.html'
  ]) {
    assert.ok(html.includes(value), `homepage missing ${value}`);
  }
  assert.match(html, /What are you trying to decide\?/i);
  assert.match(html, /<a class="hm-feature hm-direction" href="\.\/career-guidance\/"/);
  assert.match(html, /Your future has no borders/i);
  assert.doesNotMatch(html, /Common starting points|starting-points|pathway-section|home-library-preview|home-resources/i);
  assert.doesNotMatch(html, /Scholyn Access Model|DISCOVERY READY|persistent login on this device/i);
});

test('the redesigned guidance tools live on the guidance page, not the homepage', async () => {
  const [home, guidance] = await Promise.all([
    fs.readFile('index.html', 'utf8'),
    fs.readFile('career-guidance/index.html', 'utf8')
  ]);
  assert.doesNotMatch(home, /id="next-steps"|href="#next-steps"|class="hm-next"/);
  assert.doesNotMatch(home, /Make your next decision with confidence|id="student-stage"|Not sure where to start\?|Career Planning Tools|Student FAQ Hub/);
  assert.doesNotMatch(home, /data-stage=|id="decision-helper"|id="compare-options"|id="faq-search"/);
  const stages = [...guidance.matchAll(/<button\b[^>]*\bdata-stage="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(stages, ['secondary', 'senior', 'graduate', 'college']);

  for (const id of ['decision-helper', 'compare-options', 'faq-search']) {
    assert.equal(guidance.split(`id="${id}"`).length - 1, 1, `expected one guidance control: ${id}`);
  }
  assert.match(guidance, /Copy Family Brief/);
  const links = [...guidance.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map(match => match[1]);
  for (const href of ['../assessment/', '../pathways/', '../faq/', '../careers/stream-guide.html']) {
    assert.ok(links.includes(href), `guidance page missing ${href}`);
  }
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

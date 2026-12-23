import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = file => readFileSync(file, 'utf8');
const json = file => JSON.parse(read(file));

test('public search covers each published library and resolves to local pages', () => {
  const { records } = json('data/generated/public-search-index.json');
  for (const kind of ['Career', 'Course', 'Exam']) {
    assert.ok(records.some(row => row.kind === kind), kind);
  }
  for (const { href, directory, kind } of records) {
    if (kind === "Guide") {
      assert.match(href, /^\/(pathways\/|counselor-library\/#module-[IVX]+)$/);
      assert.ok(existsSync('.'+href.split('#')[0]+'index.html'));
      continue;
    }
    if (directory) {
      const [,folder,slug]=href.match(/^\/discover\/\?read=(courses|exams)\/([a-z0-9-]+)\/$/);
      assert.ok(json('assets/directory-'+folder+'.json').some(r=>r.supplement && r.id===slug));
      continue;
    }
    assert.match(href, /^\/(careers|courses|exams)\/[a-z0-9-]+\/$/);
    assert.ok(existsSync('.' + href + 'index.html'), href);
  }
});

test('admin queue uses a bounded projection and keeps staging off the network', () => {
  const script = read('assets/js/admin-phase4.js');
  const file = 'data/generated/institutions/review-cards.json';
  assert.ok(script.includes('../' + file));
  assert.ok(!script.includes('/data/staging/'));
  const cards = json(file).topOfficialFieldGaps;
  assert.ok(cards.length <= 75);
  for (const card of cards) {
    assert.ok(card.name && Array.isArray(card.missingFields) && card.missingFields.length <= 6);
    assert.deepEqual(Object.keys(card).sort(),
      ['aisheCode', 'curatedId', 'missingFields', 'name', 'officialWebsite', 'priorityTier']);
  }
});

test('only verified profiles may appear in the public counselor directory', () => {
  for (const profile of json('data/counselors.json').counselors) {
    assert.ok(profile.id && profile.name && profile.verified === true);
  }
});

test('static sitemap lists canonical hubs and excludes retired and protected tools', () => {
  const xml = read('sitemap-static.xml');
  for (const hub of ['schools','pathways','faq','skills','about','counselor-library','discover','planning','career-guidance',
   'courses-after-12th', 'for-parents', 'science-stream', 'commerce-stream', 'humanities-stream']) {
    const url = 'https://scholyn.in/' + hub + '/';
    assert.equal(xml.split('<loc>' + url + '</loc>').length, 2, hub);
    const html = read(hub + '/index.html');
    assert.ok(html.includes('rel="canonical" href="' + url + '"'), hub);
    assert.doesNotMatch(html, /name="robots"[^>]+noindex/i, hub);
  }
  assert.doesNotMatch(xml, /\/(assessment|career-assessment|counselor-academy|university-connect|campus)\//);
});

test('public planning and assessment guides lead to the appropriate tools', () => {
  assert.ok(read('planning/index.html').includes('href="../pathways/"'));
  assert.ok(read('career-assessment/index.html').includes('url=../career-guidance/'));
  assert.ok(read('assessment/index.html').includes('url=../career-guidance/'));
  const guidance = read('career-guidance/index.html');
  for (const guide of ['courses-after-12th', 'for-parents', 'science-stream', 'commerce-stream', 'humanities-stream']) {
    assert.ok(guidance.includes(`href="../${guide}/"`), guide);
    assert.ok(read(guide + '/index.html').includes('href="../career-guidance/"'), guide);
  }
});

test('school pilot links share one external form and the local proposal remains available', () => {
  const schools = read('schools/index.html');
  const form = /data-school-pilot-link href="(https:\/\/docs\.google\.com\/forms\/d\/e\/[\w-]+\/viewform)" referrerpolicy="no-referrer"/;
  const url = schools.match(form)?.[1];
  assert.ok(url);
  assert.equal(read('about/index.html').match(form)?.[1], url);
  assert.match(schools, /id="request"/);
});

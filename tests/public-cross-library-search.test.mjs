import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { buildPublicSearchIndex } from '../scripts/scholyn-seo/public-search-index.mjs';

const read = name => fs.readFileSync(new URL('../' + name, import.meta.url), 'utf8');

test('only published Career, Course and Exam pages enter the compact search index', () => {
  const index = buildPublicSearchIndex({
    careers: [{ title: 'Graphic Designer', slug: 'graphic-designer', domain: { name: 'Design' } }],
    courses: [{ title: 'B.Des Fashion Design', slug: 'b-des-fashion-design', aliases: ['Fashion Design'] }],
    exams: [{ title: 'UCEED', slug: 'uceed' }],
    universities: [{ title: 'Private Draft', slug: 'private-draft' }],
    draft: [{ title: 'Unreviewed Course', slug: 'not-reviewed' }]
  });
  assert.equal(index.source, 'published-seo-collections');
  assert.deepEqual(index.records.map(item => item.href).sort(), [
    '/careers/graphic-designer/', '/courses/b-des-fashion-design/', '/exams/uceed/'
  ]);
  assert.deepEqual(index.records.find(item => item.kind === 'Course').aliases, ['Fashion Design']);
  assert.ok(index.records.every(item => /^(Career|Course|Exam)$/.test(item.kind)));
});

test('generated search inventory is exactly the canonical published Career/Course/Exam manifest', () => {
  // A standalone npm test can run before SEO generation. The production
  // build generates both files, at which point exact URL parity is enforced.
  const indexFile = new URL('../data/generated/public-search-index.json', import.meta.url);
  const manifestFile = new URL('../.seo/seo-manifest.json', import.meta.url);
  if (!fs.existsSync(indexFile) || !fs.existsSync(manifestFile)) {
    const generator = read('scripts/scholyn-seo/generate-pages.mjs');
    assert.match(generator, /buildPublicSearchIndex\(linkedCollections\)/);
    assert.match(generator, /public-search-index\.json/);
    return;
  }
  const index = JSON.parse(read('data/generated/public-search-index.json'));
  const manifest = JSON.parse(read('.seo/seo-manifest.json'));
  const expected = (manifest.pages || []).filter(page => page.kind === 'entity' &&
    ['careers', 'courses', 'exams'].includes(page.type)).map(page => page.pathname).sort();
  const actual = (index.records || []).map(item => item.href).sort();
  assert.ok(actual.length >= 700, 'Expected the large verified public catalogue');
  assert.deepEqual(actual, expected, 'Search must not contain private, draft or missing entity pages');
  assert.equal(new Set(actual).size, actual.length, 'No duplicate paths');
  assert.ok(actual.some(url => url === '/careers/graphic-designer/'));
  assert.ok(actual.some(url => url === '/courses/b-des-fashion-design/'));
  assert.ok(actual.some(url => url === '/exams/uceed/'));
});

test('exact homepage career, course and exam searches open the selected detail URL', async () => {
  const source = read('assets/js/app-home.js');
  assert.equal(source, read('src/pages/public/app-home.js'));
  const from = source.indexOf('async function performSearch(keyword) {');
  const to = source.indexOf('function isStudyAbroadQuery(query)', from);
  assert.ok(from >= 0 && to > from);
  const implementation = source.slice(from, to);
  const items = [
    { kind: 'Career', name: 'Graphic Designer', href: '/careers/graphic-designer/', aliases: [] },
    { kind: 'Course', name: 'B.Des Fashion Design', href: '/courses/b-des-fashion-design/', aliases: ['Fashion Design'] },
    { kind: 'Exam', name: 'UCEED', href: '/exams/uceed/', aliases: [] }
  ];
  const destination = { location: { href: '' } };
  const search = new Function('homeSearchIndex', 'loadHomeSearchIndex',
    'isStudyAbroadQuery', 'findInstitutionSearchMatch', 'window',
    implementation + '\nreturn performSearch;')(
    items, async () => items, () => false, () => null, destination);
  await search('Graphic Designer');
  assert.equal(destination.location.href, '/careers/graphic-designer/');
  await search('Fashion Design');
  assert.equal(destination.location.href, '/courses/b-des-fashion-design/');
  await search('UCEED');
  assert.equal(destination.location.href, '/exams/uceed/');
  await search('B.Sc');
  assert.match(destination.location.href, /^\/courses\/\?q=/);
  await search('NEET');
  assert.match(destination.location.href, /^\/exams\/\?search=/);
});

test('the generated Exam hub accepts and filters homepage query parameters', () => {
  const html = read('exams/index.html');
  const client = read('assets/js/exam-guide-hub.js');
  assert.match(html, /id="examGuideSearch"/);
  assert.match(html, /id="examGuideCount"/);
  assert.match(html, /src="\/assets\/js\/exam-guide-hub\.js"/);
  assert.match(html, /\.seo-list-card\[hidden\],\.course-domain-section\[hidden\]\{display:none!important\}/);
  assert.match(client, /URLSearchParams\(location\.search\)\.get\('search'\)/);
  assert.match(client, /card\.hidden = Boolean\(query\)/);
});


test('production release cache-busts the homepage client, search index, and Exam filter', () => {
  const optimizer = read('scripts/optimize-free-hosting-footprint.mjs');
  const validator = read('scripts/validate-free-hosting-footprint.mjs');
  const homepage = read('assets/js/app-home.js');
  assert.match(homepage, /document\.currentScript\?\.dataset\?\.publicIndexVersion/);
  assert.match(homepage, /homeSearchIndexVersion \? "\?v="/);
  assert.match(optimizer, /optimizePublicDiscoveryCaching\(\)/);
  assert.match(optimizer, /data-public-index-version=/);
  assert.match(optimizer, /app-home\.js\?v=/);
  assert.match(optimizer, /exam-guide-hub\.js\?v=/);
  assert.match(validator, /publicIndexHash/);
  assert.match(validator, /examScriptHash/);
});


test('public skill previews remain separate from approved entity search and route correctly', async () => {
 const source=read('assets/js/app-home.js');
 assert.equal(source,read('src/pages/public/app-home.js'));
 const raw=source.slice(source.indexOf('const skillPreviewItems = ')+'const skillPreviewItems = '.length,source.indexOf('.map(item => ({...item, searchableText:')));
 const records=JSON.parse(raw.trim());
 const page=read('skills/index.html');
 assert.equal(records.length,25);
 assert.ok(records.every(x=>x.kind==='Skill preview'&&/^\/skills\/(?:#[a-z0-9-]+)?$/.test(x.href)));
 for(const x of records.filter(x=>x.href.includes('#')))assert.ok(page.includes('id="'+x.href.split('#')[1]+'"'));
 const from=source.indexOf('async function performSearch(keyword) {');
 const to=source.indexOf('function isStudyAbroadQuery(query)',from);
 const destination={location:{href:''}};
 const search=new Function('homeSearchIndex','loadHomeSearchIndex','isStudyAbroadQuery','findInstitutionSearchMatch','window',source.slice(from,to)+'\nreturn performSearch;')(records,async()=>records,()=>false,()=>null,destination);
 await search('Python basics');assert.equal(destination.location.href,'/skills/#python-basics');
 await search('skills');assert.equal(destination.location.href,'/skills/');
 await search('Python');assert.equal(destination.location.href,'/skills/?q=Python');
 assert.match(read('assets/js/skills-explorer.js'),/URLSearchParams\(location.search\).get\('q'\)/);
});

import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const read = file => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const scriptFiles = [...read('careers/index.html').matchAll(/<script src="\.\.\/(assets\/js\/career-library(?:-quality)?\.js)"><\/script>/g)]
  .map(match => match[1]);
const domain = { id: 'design', name: 'Design', description: 'Design careers', file: 'design.json' };
const identity = { id: 'ux-designer', name: 'UX Designer' };
const reviewedProfile = {
  ...identity,
  profileComplete: true,
  reviewStatus: 'verified',
  overview: 'A UX designer studies how people use products, tests prototypes with participants and uses research evidence to improve the usability of digital services.',
  educationPath: 'Study design and develop a portfolio of user research and usability projects.',
  eligibility: 'A design qualification and a research portfolio',
  futureScope: 'Work on accessible digital services',
  dailyWork: ['Interview participants', 'Test prototypes', 'Analyse research'],
  skills: ['Research', 'Prototyping', 'Accessibility', 'Usability testing'],
  sources: [{ url: 'https://www.bls.gov/ooh/' }]
};

function fixture(profile = reviewedProfile) {
  return {
    'careers.json': { domains: [domain] },
    'design.json': { careers: [identity] },
    'design-details.json': { careers: [profile] }
  };
}

function createLibrary(data = fixture(), search = '') {
  const listeners = new Map();
  const errors = [];
  function element() {
    let html = '';
    return {
      children: [], dataset: {}, textContent: '', value: '',
      listeners: new Map(),
      get innerHTML() { return html; },
      set innerHTML(value) { html = value; this.children.length = 0; },
      appendChild(child) { this.children.push(child); },
      addEventListener(event, handler) { this.listeners.set(event, handler); }
    };
  }
  const elements = new Map([
    'categoryGrid', 'careerGrid', 'careerSearch', 'careerSearchBtn',
    '.career-categories', '.career-hero h1', '.career-hero p', '.breadcrumb span',
    '.featured-careers .section-title h2', '.featured-careers .section-title p'
  ].map(key => [key, element()]));
  const window = {
    location: new URL(`https://scholyn.in/careers/${search}`),
    history: { replaceState(_state, _title, url) { window.location = new URL(url); } }
  };
  // A contextified global permits undeclared function assignments that browsers reject.
  const context = vm.createContext(vm.constants.DONT_CONTEXTIFY);
  Object.assign(context, {
    window, URL, URLSearchParams,
    console: { error(error) { errors.push(error); } },
    document: {
      body: { classList: { toggle() {} } },
      addEventListener(event, handler) { listeners.set(event, handler); },
      getElementById(id) { return elements.get(id); },
      querySelector(selector) { return elements.get(selector); },
      createElement: element
    },
    async fetch(url) {
      const file = url.replace('../data/', '');
      const record = data ? data[file] : JSON.parse(read(`data/${file}`));
      return { ok: Boolean(record), async text() { return JSON.stringify(record); } };
    }
  });
  for (const file of scriptFiles) vm.runInContext(read(file), context, { filename: file });
  return {
    context, elements, errors, window,
    async initialize() { await listeners.get('DOMContentLoaded')(); },
    records() { return vm.runInContext('careerLibraryState.careers', context); },
    cards() { return elements.get('careerGrid').children; }
  };
}

test('Career Library quality initializes in the real page script order without obsolete globals', () => {
  assert.deepEqual(scriptFiles, ['assets/js/career-library.js', 'assets/js/career-library-quality.js']);
  const { context } = createLibrary();
  assert.equal(Object.isFrozen(context.window.ScholynCareerQuality), true);
  assert.equal(context.window.ScholynCareerQuality.isVetted(reviewedProfile), true);
  for (const name of ['getCareerSummary', 'getShortEligibility', 'getShortFutureScope']) {
    assert.equal(vm.runInContext(`typeof ${name}`, context), 'undefined');
  }
});

test('Career Library quality runtime and source mirror stay identical', () => {
  assert.equal(read('assets/js/career-library-quality.js'), read('src/pages/careers/career-library-quality.js'));
});

test('reviewed profiles render, search and retain their career and domain links', async () => {
  const library = createLibrary();
  await library.initialize();
  assert.deepEqual(library.errors, []);
  const [record] = library.records();
  assert.equal(record.profileVerified, true);
  assert.equal(record.profileComplete, true);
  assert.equal(record.overview, reviewedProfile.overview);
  assert.equal(record.eligibility, reviewedProfile.eligibility);
  assert.equal(library.cards().length, 1);
  assert.match(library.cards()[0].innerHTML, /Source-reviewed profile/);
  assert.match(library.cards()[0].innerHTML, /href="\/careers\/ux-designer\/"/);
  const [category] = library.elements.get('categoryGrid').children;
  assert.match(category.innerHTML, /1 Careers/);
  assert.match(category.innerHTML, /index\.html\?domain=design/);

  const input = library.elements.get('careerSearch');
  input.value = 'UX Designer';
  input.listeners.get('input')();
  assert.equal(library.cards().length, 1);
  assert.equal(library.window.location.searchParams.get('search'), 'UX Designer');
  assert.equal(library.elements.get('.featured-careers .section-title h2').textContent, 'Search Results');
  input.value = 'no matching career';
  input.listeners.get('input')();
  assert.equal(library.cards().length, 0);
  assert.match(library.elements.get('careerGrid').innerHTML, /No careers available/);
});

test('unreviewed, incomplete and non-authoritative records withhold facts and searchable claims', async () => {
  const invalidProfiles = [
    { ...reviewedProfile, profileComplete: false },
    { ...reviewedProfile, reviewStatus: 'draft' },
    { ...reviewedProfile, overview: 'Too short' },
    { ...reviewedProfile, educationPath: '' },
    { ...reviewedProfile, dailyWork: [] },
    { ...reviewedProfile, skills: [] },
    { ...reviewedProfile, sources: [] },
    { ...reviewedProfile, sources: [{ url: 'https://example.com/unreviewed' }] },
    { ...reviewedProfile, sources: [{ url: 'not a URL' }] }
  ];
  for (const profile of invalidProfiles) {
    const library = createLibrary(fixture(profile));
    await library.initialize();
    assert.deepEqual(library.errors, []);
    const [record] = library.records();
    assert.equal(record.id, identity.id);
    assert.equal(record.domainId, domain.id);
    assert.equal(record.profileComplete, false);
    assert.equal(record.profileVerified, false);
    for (const field of ['overview', 'eligibility', 'futureScope', 'skills', 'sources']) {
      assert.equal(Object.hasOwn(record, field), false, `${field} must be withheld`);
    }
    assert.equal(library.cards().length, 1);
    assert.match(library.cards()[0].innerHTML, /Profile under verification/);
    assert.match(library.cards()[0].innerHTML, /href="\/careers\/ux-designer\/"/);
    assert.doesNotMatch(library.cards()[0].innerHTML, /Source-reviewed profile|research portfolio/);
    assert.doesNotMatch(library.cards()[0].dataset.searchText, /usability|research portfolio/);
  }
});

test('domain navigation tolerates missing optional details and keeps identity-only profiles', async () => {
  const data = fixture();
  delete data['design-details.json'];
  const library = createLibrary(data, '?domain=design');
  await library.initialize();
  assert.deepEqual(library.errors, []);
  assert.equal(library.cards().length, 1);
  assert.equal(library.records()[0].profileVerified, false);
  assert.equal(library.elements.get('.career-hero h1').textContent, 'Design Careers');
  assert.equal(library.elements.get('.career-categories').hidden, true);
});

test('the current Career Library inventory hydrates and renders reviewed profiles without runtime errors', async () => {
  const library = createLibrary(null);
  await library.initialize();
  assert.deepEqual(library.errors, []);
  const domains = JSON.parse(read('data/careers.json')).domains;
  const expectedCount = domains.reduce((count, item) => count + JSON.parse(read(`data/${item.file}`)).careers.length, 0);
  assert.equal(library.records().length, expectedCount);
  assert.equal(library.elements.get('categoryGrid').children.length, domains.length);
  const reviewed = library.records().filter(record => record.profileComplete);
  assert.ok(reviewed.length > 0, 'current inventory must include reviewed profiles');
  // Source data can list the same role in multiple reviewed domains.
  // The product publishes one canonical card/URL per career ID.
  const canonicalCareerIds = new Set(reviewed.map(record => record.id));
  assert.equal(library.cards().length, canonicalCareerIds.size,
    'Career discovery must show one card per canonical reviewed career, not source-domain duplicates');
  assert.ok(reviewed.every(record => record.profileVerified));
  assert.ok(library.cards().every(card => /Source-reviewed profile/.test(card.innerHTML)));
  const cardUrls = library.cards().map(card =>
    /href="(\/careers\/[a-z0-9-]+\/)"/.exec(card.innerHTML)?.[1]);
  assert.ok(cardUrls.every(Boolean), 'Every career card needs a direct canonical detail-page URL');
  assert.equal(new Set(cardUrls).size, cardUrls.length, 'Career cards must not repeat a canonical URL');
});

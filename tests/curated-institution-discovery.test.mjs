import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const client = await fs.readFile('assets/js/curated-institution-search.js', 'utf8');
const index = JSON.parse(await fs.readFile('data/generated/institutions/search-index.json', 'utf8'));
const pairs = [
  ['central-sanskrit-university', 'aishe-u-0115'],
  ['shri-lal-bahadur-shastri-national-sanskrit-university', 'aishe-u-0117'],
  ['university-of-delhi', 'aishe-u-0120'],
  ['jawaharlal-nehru-university', 'aishe-u-0109'],
  ['jamia-millia-islamia', 'aishe-u-0108'],
  ['south-asian-university', 'aishe-u-0118']
];

// Execute the complete client used by the optimized production artifact. Keep
// every source row; observe the cards and summary produced by real UI handlers.
async function directory(records = index.records, { indexVersion, cached = new Map() } = {}) {
  const requests = [];
  const elements = new Map();
  const get = id => {
    if (!elements.has(id)) elements.set(id, {
      value: '', innerHTML: '', textContent: '', hidden: false,
      handlers: new Map(),
      addEventListener(type, handler) { this.handlers.set(type, handler); }
    });
    return elements.get(id);
  };
  const location = { search: '', href: 'https://scholyn.in/universities/' };
  vm.runInNewContext(client, {
    document: { getElementById: get, currentScript: { dataset: { indexVersion } } }, window: { location },
    history: { replaceState() {} }, URL, URLSearchParams, Intl,
    setTimeout, clearTimeout,
    console: { error(...args) { throw new Error(args.join(' ')); } },
    fetch: async (url, options) => {
      requests.push({ url, cache: options?.cache });
      const rows = options?.cache === 'force-cache' && cached.has(url) ? cached.get(url) : records;
      return { ok: true, json: async () => ({ records: structuredClone(rows) }) };
    }
  });
  await new Promise(resolve => setImmediate(resolve));
  const ids = () => [...get('universityGrid').innerHTML.matchAll(/<h3><a href="details\.html\?id=([^"]+)"/g)].map(([, id]) => decodeURIComponent(id));
  return {
    elements, ids, requests,
    filter({ query = '', state = '', type = '', stream = '' } = {}) {
      get('universitySearch').value = query;
      get('stateFilter').value = state;
      get('typeFilter').value = type;
      get('streamFilter').value = stream;
      get('universitySearch').handlers.get('keydown')({ key: 'Enter', preventDefault() {} });
      return ids();
    },
    more() { get('loadMoreUniversities').handlers.get('click')(); return ids(); }
  };
}

test('compact generation retains every source row and marks only the six proven aliases', () => {
  assert.equal(index.records.length, index.meta.records);
  assert.equal(index.records.length, 15683);
  assert.deepEqual(index.records.filter(row => row.discoveryCanonicalId)
    .map(row => [row.id, row.discoveryCanonicalId]).sort(), [...pairs].sort());
  for (const [alias, canonical] of pairs) {
    assert.equal(index.records.filter(row => row.id === alias).length, 1);
    assert.equal(index.records.filter(row => row.id === canonical).length, 1);
  }
});

test('production compact client renders each Delhi central university once', async () => {
  const ui = await directory();
  const ids = ui.filter({ state: 'Delhi', type: 'Central University' });
  assert.deepEqual(ids.sort(), pairs.map(([, id]) => id).sort());
  assert.match(ui.elements.get('resultsSummary').textContent, /^6 government\/public institutions found\. Showing 6\./);
});

test('alias-only searches retain matching cards and open the published canonical detail', async () => {
  const ui = await directory();
  assert.deepEqual(ui.filter({ query: 'JMI', state: 'Delhi' }), ['aishe-u-0108']);
  assert.match(ui.elements.get('universityGrid').innerHTML, /Jamia Millia Islamia/);
  assert.deepEqual(ui.filter({ query: 'JNU', state: 'Delhi' }), ['aishe-u-0109']);
  assert.match(ui.elements.get('universityGrid').innerHTML, /Jawaharlal Nehru University/);
  for (const [alias, canonical] of pairs) {
    assert.equal(index.records.find(row => row.id === alias).discoveryCanonicalId, canonical);
  }
  // Location participates in all-word search: this query also matches other
  // Delhi universities. Both DU rows match, so prefer its canonical card.
  const overlapping = ui.filter({ query: 'Delhi University', state: 'Delhi', type: 'Central University' });
  assert.ok(overlapping.includes('aishe-u-0120'));
  assert.ok(!overlapping.includes('university-of-delhi'));
});

test('filters that match only a legacy type do not discard that institution', async () => {
  const ui = await directory();
  const legacy = index.records.find(row => row.id === 'south-asian-university');
  assert.deepEqual(ui.filter({ state: 'Delhi', type: legacy.type }), [legacy.discoveryCanonicalId]);
});

test('unmapped same-name campuses stay separate and pagination uses unique matches', async () => {
  const fixture = [
    { id: 'canonical', name: 'University', state: 'Delhi', type: 'Public University' },
    { id: 'legacy', discoveryCanonicalId: 'canonical', name: 'University', state: 'Delhi', type: 'Public University', aliases: ['Historic title'] },
    ...Array.from({ length: 61 }, (_, i) => ({ id: `campus-${i}`, name: 'Distinct Campus', state: 'Delhi', type: 'Public University' }))
  ];
  const snapshot = JSON.stringify(fixture);
  const ui = await directory(fixture);
  assert.equal(ui.ids().length, 60);
  assert.match(ui.elements.get('resultsSummary').textContent, /^62 government\/public institutions found\. Showing 60\./);
  assert.equal(ui.elements.get('loadMoreUniversities').hidden, false);
  const ids = ui.more();
  assert.equal(ids.length, 62);
  assert.equal(new Set(ids).size, 62);
  assert.ok(ids.includes('canonical'));
  assert.ok(!ids.includes('legacy'));
  assert.equal(ui.elements.get('loadMoreUniversities').hidden, true);
  assert.deepEqual(ui.filter({ query: 'Historic title' }), ['canonical']);
  assert.equal(JSON.stringify(fixture), snapshot);
});

test('unmatched compact searches retain the empty state and accurate zero count', async () => {
  const ui = await directory();
  assert.deepEqual(ui.filter({ query: 'release-unmatched-institution-221' }), []);
  assert.equal(ui.elements.get('universityEmpty').hidden, false);
  assert.match(ui.elements.get('resultsSummary').textContent, /^0 government\/public institutions found\. Showing 0\./);
});

test('a new directory revision bypasses a returning visitor\'s stale unversioned index', async () => {
  const stale = index.records.map(({ discoveryCanonicalId, ...row }) => row);
  const cached = new Map([['/data/generated/institutions/search-index.json', stale]]);
  const version = 'a'.repeat(64);
  const ui = await directory(index.records, { indexVersion: version, cached });
  assert.deepEqual(ui.requests, [{ url: `/data/generated/institutions/search-index.json?v=${version}`, cache: 'force-cache' }]);
  assert.deepEqual(ui.filter({ state: 'Delhi', type: 'Central University' }).sort(), pairs.map(([, id]) => id).sort());
  assert.deepEqual(ui.filter({ query: 'JMI', state: 'Delhi' }), ['aishe-u-0108']);
  assert.equal(cached.get('/data/generated/institutions/search-index.json'), stale);
});

test('an unversioned directory revalidates instead of forcing an obsolete cached index', async () => {
  const stale = index.records.map(({ discoveryCanonicalId, ...row }) => row);
  const cached = new Map([['/data/generated/institutions/search-index.json', stale]]);
  for (const indexVersion of [undefined, 'not-a-content-hash']) {
    const ui = await directory(index.records, { indexVersion, cached });
    assert.deepEqual(ui.requests, [{ url: '/data/generated/institutions/search-index.json', cache: 'no-cache' }]);
    assert.deepEqual(ui.filter({ state: 'Delhi', type: 'Central University' }).sort(), pairs.map(([, id]) => id).sort());
  }
});

test('the production optimizer binds both directory cache keys to the exact artifact bytes', async t => {
  const parent = path.resolve(os.tmpdir());
  const fixture = await fs.mkdtemp(path.join(parent, 'scholyn-directory-cache-'));
  t.after(async () => {
    if (path.dirname(path.resolve(fixture)) !== parent || !path.basename(fixture).startsWith('scholyn-directory-cache-')) {
      throw new Error('Refusing to remove a fixture outside its temporary parent.');
    }
    await fs.rm(fixture, { recursive: true, force: true, maxRetries: 5 });
  });
  await Promise.all(['universities', 'exams', 'assets/js', 'data/generated/institutions'].map(dir => fs.mkdir(path.join(fixture, dir), { recursive: true })));
  const clientPath = path.join(fixture, 'assets/js/curated-institution-search.js');
  const indexPath = path.join(fixture, 'data/generated/institutions/search-index.json');
  await Promise.all([
    fs.writeFile(path.join(fixture, 'index.html'), '<html><body>Home<script src="assets/js/app-home.js"></script></body></html>'),
    fs.writeFile(path.join(fixture, 'universities/index.html'), '<html><body>Directory</body></html>'),
    fs.writeFile(path.join(fixture, 'exams/index.html'), '<html><body>Exam guides<script src="/assets/js/exam-guide-hub.js" defer></script></body></html>'),
    fs.writeFile(path.join(fixture, 'assets/js/app-home.js'), 'console.log("public home search");\n'),
    fs.writeFile(path.join(fixture, 'assets/js/exam-guide-hub.js'), 'console.log("exam search");\n'),
    fs.writeFile(path.join(fixture, 'data/generated/public-search-index.json'), JSON.stringify({ schemaVersion: 1, source: 'published-seo-collections', records: [{ kind: 'Career', name: 'Graphic Designer', href: '/careers/graphic-designer/' }] })),
    fs.writeFile(clientPath, client),
    fs.writeFile(indexPath, JSON.stringify({ records: [{ id: 'first' }] }))
  ]);
  const digest = file => fs.readFile(file).then(bytes => createHash('sha256').update(bytes).digest('hex'));
  async function optimize() {
    const result = spawnSync(process.execPath, ['scripts/optimize-free-hosting-footprint.mjs'], {
      env: { ...process.env, SCHOLYN_PHASE1_OUTPUT: fixture }, encoding: 'utf8', windowsHide: true
    });
    assert.equal(result.status, 0, result.stderr || result.stdout);
    const html = await fs.readFile(path.join(fixture, 'universities/index.html'), 'utf8');
    const tags = html.match(/<script\b[^>]*curated-institution-search\.js[^>]*><\/script>/g) || [];
    assert.equal(tags.length, 1);
    const scriptVersion = tags[0].match(/curated-institution-search\.js\?v=([a-f0-9]{64})/)?.[1];
    const indexVersion = tags[0].match(/data-index-version="([a-f0-9]{64})"/)?.[1];
    assert.equal(scriptVersion, await digest(clientPath));
    assert.equal(indexVersion, await digest(indexPath));
    // The optimizer also versions the homepage, its canonical search index
    // and the Exam hub. The fixture must supply all three dependencies.
    const homepage = await fs.readFile(path.join(fixture, 'index.html'), 'utf8');
    const examHub = await fs.readFile(path.join(fixture, 'exams/index.html'), 'utf8');
    const homeVersion = homepage.match(/app-home\.js\?v=([a-f0-9]{64})/)?.[1];
    const publicIndexVersion = homepage.match(/data-public-index-version="([a-f0-9]{64})"/)?.[1];
    const examVersion = examHub.match(/exam-guide-hub\.js\?v=([a-f0-9]{64})/)?.[1];
    assert.equal(homeVersion, await digest(path.join(fixture, 'assets/js/app-home.js')));
    assert.equal(publicIndexVersion, await digest(path.join(fixture, 'data/generated/public-search-index.json')));
    assert.equal(examVersion, await digest(path.join(fixture, 'assets/js/exam-guide-hub.js')));
    return { html, scriptVersion, indexVersion, homepage, examHub, homeVersion, publicIndexVersion, examVersion };
  }
  const first = await optimize();
  assert.deepEqual(await optimize(), first, 'unchanged inputs must keep exactly the same HTML and cache keys');
  await fs.writeFile(indexPath, JSON.stringify({ records: [{ id: 'updated' }] }));
  const dataChange = await optimize();
  assert.equal(dataChange.scriptVersion, first.scriptVersion);
  assert.notEqual(dataChange.indexVersion, first.indexVersion);
  await fs.appendFile(clientPath, '\n// changed client fixture\n');
  const clientChange = await optimize();
  assert.notEqual(clientChange.scriptVersion, dataChange.scriptVersion);
  assert.equal(clientChange.indexVersion, dataChange.indexVersion);
  const publicIndexPath = path.join(fixture, 'data/generated/public-search-index.json');
  await fs.writeFile(publicIndexPath, JSON.stringify({ schemaVersion: 1, source: 'published-seo-collections', records: [{ kind: 'Exam', name: 'UCEED', href: '/exams/uceed/' }] }));
  const publicChange = await optimize();
  assert.notEqual(publicChange.publicIndexVersion, clientChange.publicIndexVersion);
  assert.equal(publicChange.homeVersion, clientChange.homeVersion);
  assert.equal(publicChange.examVersion, clientChange.examVersion);
  await fs.appendFile(path.join(fixture, 'assets/js/app-home.js'), '// updated public client\n');
  const homeChange = await optimize();
  assert.notEqual(homeChange.homeVersion, publicChange.homeVersion);
  assert.equal(homeChange.publicIndexVersion, publicChange.publicIndexVersion);
  await fs.appendFile(path.join(fixture, 'assets/js/exam-guide-hub.js'), '// updated exam client\n');
  const examChange = await optimize();
  assert.notEqual(examChange.examVersion, homeChange.examVersion);
  assert.equal(examChange.homeVersion, homeChange.homeVersion);
  assert.deepEqual(await optimize(), examChange, 'running the complete optimizer twice must be deterministic');
});

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

const manifestPath = 'data/registry/aishe/search-manifest.json';
const indexPath = 'data/registry/aishe/search-index.json';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('AISHE compact snapshot preserves official registry-only semantics and counts', async () => {
  const manifest = await readJson(manifestPath);
  assert.equal(manifest.mode, 'compact-registry-search');
  assert.equal(manifest.source.url, 'https://dashboard.aishe.gov.in/hedirectory/');
  assert.match(manifest.source.semantics, /Live AISHE-registered directory entries/);
  assert.equal(manifest.counts.total, 71841);
  assert.equal(manifest.counts.universities, 1420);
  assert.equal(manifest.counts.colleges, 53615);
  assert.equal(manifest.counts.standalone, 16806);
  assert.equal(manifest.counts.degreeLinked, 55035);
  assert.equal(manifest.publicationControls.registryOnly, true);
  assert.equal(manifest.publicationControls.generateEntityPages, false);
  assert.equal(manifest.publicationControls.includeInSitemaps, false);
  assert.ok(manifest.discrepancies.length > 0);
});

test('AISHE compact index contains unique valid identities and exact category counts', async () => {
  const [manifest, rows] = await Promise.all([readJson(manifestPath), readJson(indexPath)]);
  const fields = Object.fromEntries(manifest.searchIndex.schema.map((name, position) => [name, position]));
  const codes = new Set();
  const counts = { universities: 0, colleges: 0, standalone: 0 };

  assert.equal(rows.length, manifest.searchIndex.records);
  for (const row of rows) {
    const code = String(row[fields.aisheCode] || '').toUpperCase();
    const category = String(row[fields.categoryKey] || '');
    assert.match(code, /^[UCS]-\d+$/);
    assert.equal(codes.has(code), false, `Duplicate AISHE code ${code}`);
    codes.add(code);
    assert.ok(row[fields.name], `${code} is missing a name`);
    assert.ok(Object.hasOwn(counts, category), `${code} has invalid category ${category}`);
    counts[category] += 1;
    const website = String(row[fields.website] || '');
    if (website) assert.match(website, /^https?:\/\//i);
  }

  assert.deepEqual(counts, {
    universities: manifest.counts.universities,
    colleges: manifest.counts.colleges,
    standalone: manifest.counts.standalone
  });
});

test('AISHE search runs in a worker with query and result caps', async () => {
  const [worker, client] = await Promise.all([
    fs.readFile('assets/js/aishe-search-worker.js', 'utf8'),
    fs.readFile('assets/js/aishe-registry-search.js', 'utf8')
  ]);

  assert.match(worker, /const MAX_RESULTS = 100/);
  assert.match(worker, /const MIN_QUERY_LENGTH = 2/);
  assert.match(worker, /if \(query\.length < MIN_QUERY_LENGTH\)/);
  assert.match(worker, /if \(matches\.length > MAX_RESULTS\) matches\.length = MAX_RESULTS/);
  assert.match(client, /new Worker\("\.\.\/assets\/js\/aishe-search-worker\.js"\)/);
  assert.doesNotMatch(client, /fetch\([^)]*search-index\.json/);
  assert.doesNotMatch(client, /details\.html\?id=/);
});

test('compact AISHE source stays separate from curated SEO while Phase 1 profiles use a dedicated generator', async () => {
  const [html, manifest, policy, generator] = await Promise.all([
    fs.readFile('universities/index.html', 'utf8'),
    readJson('.seo/seo-manifest.json'),
    readJson('data/phase1-institution-catalog-policy.json'),
    fs.readFile('scripts/build-phase1-institution-site.mjs', 'utf8')
  ]);
  const pagePaths = (manifest.pages || []).map(page => String(page.pathname || ''));

  assert.match(html, /id="aisheRegistrySection"/);
  assert.match(html, /registry-only/i);
  assert.match(html, /Phase 1 gives every AISHE code a permanent clean identity profile/);
  assert.match(html, /Browse the complete national institution directory/);
  assert.match(html, /aishe-registry-search\.js/);
  assert.equal(pagePaths.some(path => /\/universities\/aishe-[^/]+\//.test(path)), false);
  assert.equal(policy.deployment.requiredEntityPageCount, 71841);
  assert.match(generator, /\/institutions\/\$\{categoryMeta\.segment\}/);
});

test('AISHE client suppresses exact curated duplicates, links clean registry profiles and does not enumerate blank searches', async () => {
  const client = await fs.readFile('assets/js/aishe-registry-search.js', 'utf8');
  assert.match(client, /curatedKeys\.has\(identityKey\(item\.name, item\.state\)\)/);
  assert.match(client, /if \(query\.length < 2\)/);
  assert.match(client, /Registry-only/iu);
  assert.match(client, /View registry profile/);
  assert.match(client, /\/institutions\/\$\{categorySegment\}\/\$\{String\(item\.aisheCode/);
  assert.match(client, /Verify current courses, recognition, admissions, fees and approvals/);
});

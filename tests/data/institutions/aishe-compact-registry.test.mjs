import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

const manifestPath = 'data/registry/aishe/search-manifest.json';
const indexPath = 'data/registry/aishe/search-index.json';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('AISHE compact snapshot preserves national identity counts', async () => {
  const manifest = await readJson(manifestPath);
  assert.equal(manifest.mode, 'compact-registry-search');
  assert.equal(manifest.source.url, 'https://dashboard.aishe.gov.in/hedirectory/');
  assert.equal(manifest.counts.total, 71841);
  assert.equal(manifest.counts.universities, 1420);
  assert.equal(manifest.counts.colleges, 53615);
  assert.equal(manifest.counts.standalone, 16806);
  assert.equal(manifest.publicationControls.registryOnly, true);
  assert.equal(manifest.publicationControls.generateEntityPages, true);
  assert.equal(manifest.publicationControls.includeInSitemaps, true);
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
  }

  assert.deepEqual(counts, {
    universities: manifest.counts.universities,
    colleges: manifest.counts.colleges,
    standalone: manifest.counts.standalone
  });
});

test('AISHE search runs in a worker without a verification allowlist', async () => {
  const [worker, client] = await Promise.all([
    fs.readFile('assets/js/aishe-search-worker.js', 'utf8'),
    fs.readFile('assets/js/aishe-registry-search.js', 'utf8')
  ]);

  assert.match(worker, /const MAX_RESULTS = 100/);
  assert.match(worker, /const MIN_QUERY_LENGTH = 2/);
  assert.match(worker, /rows = allRows/);
  assert.doesNotMatch(worker, /publicationIndexUrl|allowedCodes|rows = allRows\.filter/);
  assert.match(worker, /if \(matches\.length > MAX_RESULTS\) matches\.length = MAX_RESULTS/);
  assert.match(client, /new Worker\("\.\.\/assets\/js\/aishe-search-worker\.js"\)/);
  assert.match(client, /information currently available in Scholyn/i);
});

test('Phase 1 uses publish-first institution policy', async () => {
  const [policy, publicationIndex] = await Promise.all([
    readJson('data/phase1-institution-catalog-policy.json'),
    readJson('data/generated/institutions/publication-index.json')
  ]);
  assert.equal(policy.publicationRules.publicProfilesRequireVerifiedProgrammes, false);
  assert.equal(policy.publicationRules.profilesWithoutVerifiedProgrammesRemainInternal, false);
  assert.equal(policy.publicationRules.allAvailableInstitutionIdentitiesReceiveBasicProfiles, true);
  assert.equal(policy.publicationRules.manualVerificationDoesNotBlockPublication, true);
  assert.equal(policy.deployment.requiredEntityPageCountMode, 'all-source-identities');
  assert.equal(publicationIndex.status, 'all-available-public');
  assert.ok(Array.isArray(publicationIndex.records));
  assert.ok(publicationIndex.records.length > 0);
});

test('college library client keeps blank searches bounded and links public profiles', async () => {
  const client = await fs.readFile('assets/js/aishe-registry-search.js', 'utf8');
  assert.match(client, /if \(query\.length < 2\)/);
  assert.match(client, /View institution profile/);
  assert.match(client, /Available information is published first and improved over time/);
  assert.doesNotMatch(client, /shown only after official-source review/);
});

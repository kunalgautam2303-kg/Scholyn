import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

const manifestPath = 'data/registry/aishe/search-manifest.json';
const sourceIndexPath = 'data/registry/aishe/search-index.json';
const statusIndexPath = 'data/staging/institutions/official-website-status-index.json';
const summaryPath = 'data/staging/institutions/official-website-verification-summary.json';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

test('AISHE website status pipeline covers every registry identity', async () => {
  const [manifest, sourceRows, statusIndex, summary] = await Promise.all([
    readJson(manifestPath),
    readJson(sourceIndexPath),
    readJson(statusIndexPath),
    readJson(summaryPath)
  ]);

  assert.equal(sourceRows.length, 71841);
  assert.equal(sourceRows.length, manifest.searchIndex.records);
  assert.equal(statusIndex.rows.length, sourceRows.length);
  assert.equal(summary.counts.totalRegistryIdentities, sourceRows.length);
  assert.equal(summary.sourceIndexRecords, sourceRows.length);
  assert.equal(statusIndex.publicationControls.registryOnly, true);
  assert.equal(statusIndex.publicationControls.independentVerificationRequired, true);
  assert.equal(statusIndex.publicationControls.generateEntityPages, true);
  assert.equal(statusIndex.publicationControls.includeInSitemaps, true);
});

test('AISHE website status rows preserve source order and unique identity codes', async () => {
  const [manifest, sourceRows, statusIndex] = await Promise.all([
    readJson(manifestPath),
    readJson(sourceIndexPath),
    readJson(statusIndexPath)
  ]);
  const field = Object.fromEntries(manifest.searchIndex.schema.map((name, index) => [name, index]));
  const sourceCodes = sourceRows.map(row => String(row[field.aisheCode] || '').trim());
  const statusCodes = statusIndex.rows.map(row => row[0]);

  assert.deepEqual(statusCodes, sourceCodes);
  assert.equal(new Set(statusCodes).size, statusCodes.length);
  assert.ok(statusCodes.every(code => /^[UCS]-\d+$/.test(code)));
});

test('usable website candidates exclude authority, aggregator, social and hosted-platform links', async () => {
  const statusIndex = await readJson(statusIndexPath);
  const blockedHosts = [
    'dashboard.aishe.gov.in', 'aishe.gov.in', 'ugc.gov.in', 'aicte-india.org', 'nmc.org.in', 'nmc.gov.in',
    'coa.gov.in', 'ecoa.in', 'barcouncilofindia.org', 'pci.nic.in', 'pci.gov.in',
    'indiannursingcouncil.org', 'ncismindia.org', 'nch.org.in', 'education.gov.in',
    'shiksha.com', 'collegedunia.com', 'careers360.com', 'getmyuni.com', 'collegepravesh.com',
    'collegesearch.in', 'targetadmission.com', 'universitydunia.com', 'wikipedia.org',
    'facebook.com', 'instagram.com', 'linkedin.com', 'youtube.com', 'youtu.be', 'twitter.com', 'x.com', 't.me',
    'gmail.com', 'google.com', 'forms.gle', 'blogspot.com', 'wordpress.com', 'wixsite.com',
    'weebly.com', 'webs.com', 'github.io', 'notion.site', 'canva.site', 'linktr.ee'
  ];

  for (const [aisheCode, status, url, host] of statusIndex.rows) {
    if (!status.startsWith('candidate-')) continue;
    assert.ok(url, `${aisheCode} candidate must include a URL`);
    assert.ok(host, `${aisheCode} candidate must include a host`);
    assert.equal(blockedHosts.some(blocked => host === blocked || host.endsWith(`.${blocked}`)), false, `${aisheCode} exposes blocked host ${host}`);
  }
});

test('known generic platform values are quarantined', async () => {
  const statusIndex = await readJson(statusIndexPath);
  const records = statusIndex.rows.filter(row => ['gmail.com', 'google.com', 'sites.google.com'].includes(row[3]));

  assert.ok(records.length > 0, 'expected generic platform rows are missing from the AISHE snapshot');
  assert.ok(records.every(row => row[1] === 'blocked-platform'));
});

test('website status totals are internally consistent', async () => {
  const summary = await readJson(summaryPath);
  const counts = summary.statusCounts;
  const total = Object.values(counts).reduce((sum, value) => sum + value, 0);
  const usable = counts['candidate-single-host'] + counts['candidate-shared-host'];

  assert.equal(total, 71841);
  assert.equal(summary.counts.usableWebsiteCandidates, usable);
  assert.equal(summary.counts.singleHostCandidates, counts['candidate-single-host']);
  assert.equal(summary.counts.sharedHostCandidates, counts['candidate-shared-host']);
  assert.equal(summary.counts.missingWebsite, counts.missing);
  assert.equal(summary.counts.blockedPlatform, counts['blocked-platform']);
  assert.equal(
    summary.counts.blockedOrInvalid,
    counts['blocked-authority'] + counts['blocked-aggregator'] + counts['blocked-social'] + counts['blocked-platform'] + counts['invalid-url']
  );
});

test('college library UI does not expose AISHE-listed website candidates as student-facing links', async () => {
  const [worker, registryUi, packageJson] = await Promise.all([
    fs.readFile('assets/js/aishe-search-worker.js', 'utf8'),
    fs.readFile('assets/js/aishe-registry-search.js', 'utf8'),
    readJson('package.json')
  ]);

  assert.match(worker, /official-website-status-index\.json/);
  assert.match(worker, /websiteStatus\.status\.startsWith\("candidate-"\)/);
  assert.doesNotMatch(registryUi, /AISHE-listed website/);
  assert.doesNotMatch(registryUi, /Open AISHE directory/);
  assert.match(registryUi, /generic hosted platform/);
  assert.doesNotMatch(registryUi, />Institution website</);
  assert.match(packageJson.scripts['data:aishe:websites'], /build-aishe-official-website-status/);
  assert.match(packageJson.scripts['data:aishe:websites'], /validate-aishe-official-website-status/);
  assert.match(packageJson.scripts['data:aishe:queue'], /data:aishe:websites/);
});

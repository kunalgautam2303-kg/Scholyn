#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const manifestPath = 'data/registry/aishe/search-manifest.json';
const indexPath = 'data/registry/aishe/search-index.json';
const statusPath = 'data/staging/institutions/official-website-status-index.json';
const summaryPath = 'data/staging/institutions/official-website-verification-summary.json';
const allowedStatuses = new Set([
  'candidate-single-host',
  'candidate-shared-host',
  'missing',
  'invalid-url',
  'blocked-authority',
  'blocked-aggregator',
  'blocked-social',
  'blocked-platform'
]);
const blockedHostFragments = [
  'dashboard.aishe.gov.in', 'aishe.gov.in', 'ugc.gov.in', 'aicte-india.org', 'nmc.org.in', 'nmc.gov.in',
  'coa.gov.in', 'ecoa.in', 'barcouncilofindia.org', 'pci.nic.in', 'pci.gov.in',
  'indiannursingcouncil.org', 'ncismindia.org', 'nch.org.in', 'education.gov.in',
  'shiksha.com', 'collegedunia.com', 'careers360.com', 'getmyuni.com', 'collegepravesh.com',
  'collegesearch.in', 'targetadmission.com', 'universitydunia.com', 'wikipedia.org',
  'facebook.com', 'instagram.com', 'linkedin.com', 'youtube.com', 'youtu.be', 'twitter.com', 'x.com', 't.me',
  'gmail.com', 'google.com', 'forms.gle', 'blogspot.com', 'wordpress.com', 'wixsite.com',
  'weebly.com', 'webs.com', 'github.io', 'notion.site', 'canva.site', 'linktr.ee'
];

const [manifest, sourceRows, statusIndex, summary] = await Promise.all([
  readJson(manifestPath),
  readJson(indexPath),
  readJson(statusPath),
  readJson(summaryPath)
]);

assert.equal(statusIndex.status, 'official-website-verification-index');
assert.deepEqual(statusIndex.schema, ['aisheCode', 'status', 'url', 'host', 'reason']);
assert.equal(statusIndex.publicationControls?.registryOnly, true);
assert.equal(statusIndex.publicationControls?.independentVerificationRequired, true);
assert.equal(statusIndex.publicationControls?.generateEntityPages, false);
assert.equal(statusIndex.publicationControls?.includeInSitemaps, false);
assert.ok(Array.isArray(statusIndex.rows));
assert.equal(statusIndex.rows.length, sourceRows.length);
assert.equal(statusIndex.rows.length, Number(manifest.searchIndex?.records || 0));

const sourceSchema = manifest.searchIndex?.schema || [];
const sourceField = Object.fromEntries(sourceSchema.map((name, position) => [name, position]));
const sourceCodes = sourceRows.map(row => String(row[sourceField.aisheCode] || '').trim());
const statusCodes = statusIndex.rows.map(row => String(row[0] || '').trim());
assert.deepEqual(statusCodes, sourceCodes, 'Website status rows must preserve AISHE index order and identity codes.');
assert.equal(new Set(statusCodes).size, statusCodes.length, 'AISHE website status codes must be unique.');

const computedCounts = Object.fromEntries([...allowedStatuses].map(status => [status, 0]));
for (const row of statusIndex.rows) {
  assert.equal(row.length, 5, 'Each website status row must follow the compact five-field schema.');
  const [aisheCode, status, url, host, reason] = row;
  assert.match(String(aisheCode), /^[UCS]-\d+$/);
  assert.ok(allowedStatuses.has(status), `Unsupported website status: ${status}`);
  assert.equal(typeof reason, 'string');
  computedCounts[status] += 1;

  if (status.startsWith('candidate-')) {
    assert.ok(url, `${aisheCode} candidate must include a URL.`);
    assert.ok(host, `${aisheCode} candidate must include a host.`);
    const parsed = new URL(url);
    assert.ok(['http:', 'https:'].includes(parsed.protocol));
    assert.equal(parsed.hostname.toLowerCase().replace(/^www\./, ''), host);
    assert.equal(blockedHostFragments.some(blocked => host === blocked || host.endsWith(`.${blocked}`)), false, `${aisheCode} candidate uses a blocked host.`);
  }

  if (status === 'missing' || status === 'invalid-url') {
    assert.equal(url, '');
    assert.equal(host, '');
  }
}

assert.equal(summary.status, 'official-website-verification-summary');
assert.equal(summary.sourceIndexRecords, sourceRows.length);
assert.equal(summary.counts?.totalRegistryIdentities, sourceRows.length);
assert.deepEqual(summary.statusCounts, computedCounts);
const usable = computedCounts['candidate-single-host'] + computedCounts['candidate-shared-host'];
assert.equal(summary.counts?.usableWebsiteCandidates, usable);
assert.equal(summary.counts?.singleHostCandidates, computedCounts['candidate-single-host']);
assert.equal(summary.counts?.sharedHostCandidates, computedCounts['candidate-shared-host']);
assert.equal(summary.counts?.missingWebsite, computedCounts.missing);
assert.equal(summary.counts?.blockedAuthority, computedCounts['blocked-authority']);
assert.equal(summary.counts?.blockedAggregator, computedCounts['blocked-aggregator']);
assert.equal(summary.counts?.blockedSocial, computedCounts['blocked-social']);
assert.equal(summary.counts?.blockedPlatform, computedCounts['blocked-platform']);
assert.equal(summary.counts?.invalidUrl, computedCounts['invalid-url']);
assert.equal(
  Object.values(computedCounts).reduce((total, value) => total + value, 0),
  sourceRows.length,
  'Website status counts must cover every AISHE identity exactly once.'
);

console.log(`AISHE official website status validation passed for ${sourceRows.length} identities.`);
console.log(`Usable candidates: ${usable}; missing: ${computedCounts.missing}.`);

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

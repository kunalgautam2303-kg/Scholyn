#!/usr/bin/env node
import fs from 'node:fs/promises';

const manifestPath = 'data/registry/aishe/search-manifest.json';
const indexPath = 'data/registry/aishe/search-index.json';
const outputPath = 'data/staging/institutions/official-website-status-index.json';
const summaryPath = 'data/staging/institutions/official-website-verification-summary.json';

const AUTHORITY_HOSTS = [
  'dashboard.aishe.gov.in',
  'aishe.gov.in',
  'ugc.gov.in',
  'aicte-india.org',
  'nmc.org.in',
  'nmc.gov.in',
  'coa.gov.in',
  'ecoa.in',
  'barcouncilofindia.org',
  'pci.nic.in',
  'pci.gov.in',
  'indiannursingcouncil.org',
  'ncismindia.org',
  'nch.org.in',
  'education.gov.in'
];

const AGGREGATOR_HOSTS = [
  'shiksha.com',
  'collegedunia.com',
  'careers360.com',
  'getmyuni.com',
  'collegepravesh.com',
  'collegesearch.in',
  'targetadmission.com',
  'universitydunia.com',
  'wikipedia.org'
];

const SOCIAL_HOSTS = [
  'facebook.com',
  'instagram.com',
  'linkedin.com',
  'youtube.com',
  'youtu.be',
  'twitter.com',
  'x.com',
  't.me'
];

const PLATFORM_HOSTS = [
  'gmail.com',
  'google.com',
  'forms.gle',
  'blogspot.com',
  'wordpress.com',
  'wixsite.com',
  'weebly.com',
  'webs.com',
  'github.io',
  'notion.site',
  'canva.site',
  'linktr.ee'
];

const ALLOWED_STATUSES = [
  'candidate-single-host',
  'candidate-shared-host',
  'missing',
  'invalid-url',
  'blocked-authority',
  'blocked-aggregator',
  'blocked-social',
  'blocked-platform'
];

const [manifest, rows] = await Promise.all([
  readJson(manifestPath),
  readJson(indexPath)
]);

const schema = manifest.searchIndex?.schema || [];
const field = Object.fromEntries(schema.map((name, position) => [name, position]));
if (!Array.isArray(rows)) throw new Error('AISHE search index must be an array.');
if (rows.length !== Number(manifest.searchIndex?.records || 0)) throw new Error('AISHE row count does not match the manifest.');

const preliminary = rows.map(row => {
  const aisheCode = read(row, 'aisheCode');
  const website = read(row, 'website');
  const classification = classifyWebsite(website);
  return {
    aisheCode,
    name: read(row, 'name'),
    state: read(row, 'state'),
    categoryKey: read(row, 'categoryKey'),
    ...classification
  };
});

const hostCounts = new Map();
for (const record of preliminary) {
  if (record.status !== 'candidate') continue;
  hostCounts.set(record.host, (hostCounts.get(record.host) || 0) + 1);
}

const statusRows = preliminary.map(record => {
  let status = record.status;
  let reason = record.reason;
  if (status === 'candidate') {
    const sharedCount = hostCounts.get(record.host) || 0;
    status = sharedCount > 1 ? 'candidate-shared-host' : 'candidate-single-host';
    reason = sharedCount > 1
      ? `AISHE lists this host for ${sharedCount} identities; institution or campus ownership requires manual verification.`
      : 'AISHE-listed website candidate; institution ownership and current operation require manual verification.';
  }
  return [record.aisheCode, status, record.url, record.host, reason];
});

const counts = Object.fromEntries(ALLOWED_STATUSES.map(status => [status, 0]));
for (const row of statusRows) counts[row[1]] += 1;
const usableCandidates = counts['candidate-single-host'] + counts['candidate-shared-host'];
const blockedOrInvalid = rows.length - usableCandidates - counts.missing;

const duplicateHosts = [...hostCounts.entries()]
  .filter(([, count]) => count > 1)
  .sort((first, second) => second[1] - first[1] || first[0].localeCompare(second[0]));

const previewByStatus = Object.fromEntries(ALLOWED_STATUSES.map(status => [
  status,
  preliminary
    .map((record, index) => ({ record, statusRow: statusRows[index] }))
    .filter(item => item.statusRow[1] === status)
    .slice(0, 20)
    .map(item => ({
      aisheCode: item.record.aisheCode,
      name: item.record.name,
      state: item.record.state,
      categoryKey: item.record.categoryKey,
      url: item.statusRow[2],
      host: item.statusRow[3],
      reason: item.statusRow[4]
    }))
]));

const generatedAt = manifest.source?.retrievedAt || new Date(0).toISOString();
const output = {
  status: 'official-website-verification-index',
  generatedAt,
  generatedBy: 'scripts/build-aishe-official-website-status.mjs',
  source: {
    manifest: manifestPath,
    index: indexPath,
    owner: manifest.source?.owner || '',
    retrievedAt: manifest.source?.retrievedAt || ''
  },
  schema: ['aisheCode', 'status', 'url', 'host', 'reason'],
  publicationControls: {
    registryOnly: true,
    independentVerificationRequired: true,
    generateEntityPages: false,
    includeInSitemaps: false,
    rule: 'An AISHE-listed website is a verification candidate, not a Scholyn-confirmed institution-owned official website.'
  },
  rows: statusRows
};

const summary = {
  status: 'official-website-verification-summary',
  generatedAt,
  generatedBy: 'scripts/build-aishe-official-website-status.mjs',
  sourceIndexRecords: rows.length,
  counts: {
    totalRegistryIdentities: rows.length,
    usableWebsiteCandidates: usableCandidates,
    singleHostCandidates: counts['candidate-single-host'],
    sharedHostCandidates: counts['candidate-shared-host'],
    missingWebsite: counts.missing,
    blockedOrInvalid,
    blockedAuthority: counts['blocked-authority'],
    blockedAggregator: counts['blocked-aggregator'],
    blockedSocial: counts['blocked-social'],
    blockedPlatform: counts['blocked-platform'],
    invalidUrl: counts['invalid-url'],
    uniqueCandidateHosts: hostCounts.size,
    sharedCandidateHosts: duplicateHosts.length
  },
  statusCounts: counts,
  duplicateHostPreview: duplicateHosts.slice(0, 50).map(([host, count]) => ({ host, identityCount: count })),
  previewByStatus,
  workflow: {
    nextAction: 'Verify candidate hosts against institution-owned pages in reviewed batches, then enrich programmes, admissions, fees, scholarships, accreditation, facilities, contacts and outcomes from current primary sources.',
    prohibited: 'Do not treat an AISHE-listed link, regulator page, aggregator page, social profile or generic hosted platform as verified institution-owned evidence.'
  }
};

await Promise.all([
  writeTextWithRetry(outputPath, `${JSON.stringify(output, null, 2)}\n`),
  writeTextWithRetry(summaryPath, `${JSON.stringify(summary, null, 2)}\n`)
]);

console.log(`AISHE website status generated for ${rows.length} identities.`);
console.log(`Usable website candidates: ${usableCandidates}; missing: ${counts.missing}; blocked or invalid: ${blockedOrInvalid}.`);

function read(row, name) {
  const position = field[name];
  return position === undefined ? '' : String(row[position] || '').trim();
}

function classifyWebsite(value) {
  const raw = String(value || '').trim();
  if (!raw) return { status: 'missing', url: '', host: '', reason: 'No website is listed in the current AISHE registry snapshot.' };

  let normalized = raw;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(normalized)) normalized = `https://${normalized.replace(/^\/+/, '')}`;

  let url;
  try {
    url = new URL(normalized);
  } catch {
    return { status: 'invalid-url', url: '', host: '', reason: 'The AISHE website value is not a valid URL.' };
  }

  if (!['http:', 'https:'].includes(url.protocol)) {
    return { status: 'invalid-url', url: '', host: '', reason: 'Only HTTP or HTTPS website candidates are accepted.' };
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  if (!host || !host.includes('.')) return { status: 'invalid-url', url: '', host: '', reason: 'The AISHE website value does not contain a valid public host.' };

  url.hash = '';
  const href = url.href;
  if (hostMatches(host, AUTHORITY_HOSTS)) return { status: 'blocked-authority', url: href, host, reason: 'The link points to a regulator, government directory or authority rather than an institution-owned website.' };
  if (hostMatches(host, AGGREGATOR_HOSTS)) return { status: 'blocked-aggregator', url: href, host, reason: 'The link points to an aggregator or encyclopedia and cannot be used as institution evidence.' };
  if (hostMatches(host, SOCIAL_HOSTS)) return { status: 'blocked-social', url: href, host, reason: 'The link points to a social or media platform and cannot establish institution ownership.' };
  if (hostMatches(host, PLATFORM_HOSTS)) return { status: 'blocked-platform', url: href, host, reason: 'The link points to a generic email, search or hosted-page platform and cannot establish institution ownership.' };

  return { status: 'candidate', url: href, host, reason: '' };
}

function hostMatches(host, blockedHosts) {
  return blockedHosts.some(blocked => host === blocked || host.endsWith(`.${blocked}`));
}

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

async function writeTextWithRetry(filePath, content, attempts = 6) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const tempPath = `${filePath}.${process.pid}.${Date.now()}.${attempt}.tmp`;
    try {
      await fs.writeFile(tempPath, content, 'utf8');
      await fs.rm(filePath, { force: true });
      await fs.rename(tempPath, filePath);
      return;
    } catch (error) {
      lastError = error;
      await fs.rm(tempPath, { force: true }).catch(() => {});
      if (attempt === attempts) break;
      await new Promise(resolve => setTimeout(resolve, 250 * attempt));
    }
  }
  throw lastError;
}

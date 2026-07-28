#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import tls from 'node:tls';
import { ensureDir, slugify, writeFileSafe } from './scholyn-seo/utils.mjs';

const OUTPUT_ROOT = path.resolve(process.env.AISHE_OUTPUT_DIR || 'data/registry/aishe');
const DIRECTORY_URL = 'https://dashboard.aishe.gov.in/hedirectory/';
const API_ROOT = 'https://pdf.aishe.nic.in/aisheinstitutemanagement/institutionDirectory%20';
const SURVEY_API = 'https://pdf.aishe.nic.in/usermanagement/max-closed-survey-public';
const CATEGORY_CONFIG = {
  universities: { endpoint: 'getUniversityList', category: 'University / university-level institution' },
  colleges: { endpoint: 'getCollegeList', category: 'College' },
  standalone: { endpoint: 'getStandaloneList', category: 'Standalone institution' }
};
const REQUESTED_CATEGORIES = parseCategories();
const USER_SNAPSHOT = {
  label: 'User-supplied AISHE 2023-24 registration snapshot',
  universities: 1289,
  colleges: 48246,
  standalone: 15221,
  total: 64756,
  degreeLinked: 49535
};

useSystemCertificateStore();

const latestClosedSurvey = await fetchLatestClosedSurvey();
const retrievedAt = new Date().toISOString();
const results = {};

for (const category of REQUESTED_CATEGORIES) {
  console.log(`Fetching AISHE ${category}...`);
  results[category] = await fetchCategory(category, latestClosedSurvey);
  console.log(`Fetched ${results[category].length.toLocaleString('en-IN')} ${category}.`);
}

const allRecords = Object.values(results).flat().sort(compareRecords);
const duplicateCodes = findDuplicates(allRecords.map((record) => record.aisheCode));
if (duplicateCodes.length) throw new Error(`Duplicate AISHE codes returned: ${duplicateCodes.slice(0, 20).join(', ')}`);

await ensureDir(OUTPUT_ROOT);
const shards = await writeShards(results);
const searchIndex = allRecords.map((record) => [
  record.aisheCode,
  record.name,
  record.state,
  record.district,
  record.categoryKey,
  record.institutionType,
  record.website,
  record.management,
  record.yearOfEstablishment,
  record.location,
  record.affiliatingUniversityCode,
  record.affiliatingUniversityName,
  record.shard
]);

const counts = Object.fromEntries(Object.keys(CATEGORY_CONFIG).map((category) => [category, results[category]?.length || 0]));
counts.degreeLinked = counts.universities + counts.colleges;
counts.total = counts.universities + counts.colleges + counts.standalone;

const liveCountSummary = await fetchLiveCountSummary(latestClosedSurvey).catch((error) => ({
  error: error.message
}));
const manifest = {
  schemaVersion: 1,
  source: {
    name: 'AISHE Higher Education Institution Directory',
    owner: 'Department of Higher Education, Ministry of Education, Government of India',
    url: DIRECTORY_URL,
    latestClosedSurvey,
    retrievedAt,
    semantics: 'Live AISHE-registered directory entries; not a claim that every field was submitted or verified in a final survey report.'
  },
  searchIndex: {
    path: '/data/registry/aishe/search-index.json',
    schema: [
      'aisheCode',
      'name',
      'state',
      'district',
      'categoryKey',
      'institutionType',
      'website',
      'management',
      'yearOfEstablishment',
      'location',
      'affiliatingUniversityCode',
      'affiliatingUniversityName',
      'shard'
    ],
    records: searchIndex.length
  },
  counts,
  liveCountSummary,
  userSuppliedSnapshot: USER_SNAPSHOT,
  discrepancies: compareCounts(counts, USER_SNAPSHOT),
  shards
};

await writeFileSafe(path.join(OUTPUT_ROOT, 'search-index.json'), JSON.stringify(searchIndex));
await writeFileSafe(path.join(OUTPUT_ROOT, 'manifest.json'), JSON.stringify(manifest, null, 2));
await writeFileSafe(path.join(OUTPUT_ROOT, 'coverage-report.json'), JSON.stringify({
  generatedAt: retrievedAt,
  source: manifest.source,
  imported: counts,
  userSuppliedSnapshot: USER_SNAPSHOT,
  discrepancies: manifest.discrepancies,
  note: 'Directory totals are expected to change. A mismatch is reported rather than silently forcing the live directory to an older snapshot count.'
}, null, 2));

console.log(`AISHE import complete: ${counts.total.toLocaleString('en-IN')} records.`);
console.log(`Degree-linked university + college entries: ${counts.degreeLinked.toLocaleString('en-IN')}.`);
for (const discrepancy of manifest.discrepancies) console.log(`- ${discrepancy}`);

async function fetchCategory(categoryKey, surveyYear) {
  const config = CATEGORY_CONFIG[categoryKey];
  const params = commonParams(categoryKey, surveyYear);
  const url = `${API_ROOT}/${config.endpoint}?${new URLSearchParams(params)}`;
  const payload = await fetchJson(url);
  if (payload.statusCode !== 'AISH001' || !Array.isArray(payload.institutionDirectoryDto)) {
    throw new Error(`AISHE ${categoryKey} request failed: ${payload.statusDesc || payload.message || 'unknown response'}`);
  }

  return payload.institutionDirectoryDto
    .filter((record) => record?.aisheCode && record?.name)
    .map((record) => normalizeRecord(record, categoryKey, config.category, surveyYear));
}

function commonParams(categoryKey, surveyYear) {
  const common = {
    stateCode: encryptParameter('ALL'),
    districtcode: '',
    typeid: '',
    surveyYear: encryptParameter(String(surveyYear))
  };
  if (categoryKey === 'colleges') {
    common.universityId = '';
    common.universityType = '';
  }
  return common;
}

function normalizeRecord(record, categoryKey, category, surveyYear) {
  const stateSlug = slugify(record.stateName || 'unknown');
  const website = normalizeWebsite(record.webSite);
  return {
    aisheCode: clean(record.aisheCode).toUpperCase(),
    id: clean(record.aisheCode).toLowerCase(),
    name: clean(record.name),
    categoryKey,
    category,
    institutionType: clean(record.institutionType) || category,
    management: clean(record.manegement),
    state: clean(record.stateName),
    district: clean(record.districtName),
    address: clean(record.address1),
    website,
    yearOfEstablishment: clean(record.yearOfEstablishment),
    location: clean(record.location),
    affiliatingUniversityCode: clean(record.universityId),
    affiliatingUniversityName: clean(record.universityName),
    affiliatingUniversityType: clean(record.universityType),
    surveyYear,
    sourceUrl: DIRECTORY_URL,
    sourceType: 'regulator',
    reviewStatus: 'registry-only',
    indexable: false,
    shard: `/data/registry/aishe/${categoryKey}/${stateSlug}.json`
  };
}

async function writeShards(resultsByCategory) {
  const descriptors = [];
  for (const [category, records] of Object.entries(resultsByCategory)) {
    const byState = groupBy(records, (record) => slugify(record.state || 'unknown'));
    for (const [stateSlug, stateRecords] of [...byState.entries()].sort(([a], [b]) => a.localeCompare(b))) {
      const directory = path.join(OUTPUT_ROOT, category);
      const outputFile = path.join(directory, `${stateSlug}.json`);
      await ensureDir(directory);
      await writeFileSafe(outputFile, JSON.stringify({
        category,
        state: stateRecords[0]?.state || 'Unknown',
        sourceUrl: DIRECTORY_URL,
        records: stateRecords
      }));
      descriptors.push({
        category,
        state: stateRecords[0]?.state || 'Unknown',
        path: `/data/registry/aishe/${category}/${stateSlug}.json`,
        records: stateRecords.length
      });
    }
  }
  return descriptors;
}

async function fetchLatestClosedSurvey() {
  const payload = await fetchJson(SURVEY_API);
  if (!payload?.data) throw new Error('AISHE latest closed survey endpoint did not return a survey year.');
  return payload.data;
}

async function fetchLiveCountSummary(surveyYear) {
  const payload = await fetchJson(`${API_ROOT}/getInstitutionCount?surveyYear=${encodeURIComponent(encryptParameter(String(surveyYear)))}`);
  return {
    universities: Number(payload.universityTypeCount?.totalUniversity || 0),
    colleges: Number(payload.collegeTypeCount?.totalColleges || 0),
    standalone: Number(payload.standaloneTypeCount?.totalStandalone || 0),
    note: 'AISHE count-summary and list endpoints can differ; both values are retained for audit.'
  };
}

async function fetchJson(url) {
  const response = await fetch(url, {
    headers: {
      accept: 'application/json',
      'user-agent': 'Scholyn-AISHE-Importer/1.0 (+https://scholyn.in)'
    },
    signal: AbortSignal.timeout(120000)
  });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText} from ${new URL(url).origin}`);
  return response.json();
}

function encryptParameter(value) {
  const iv = crypto.randomBytes(16);
  const salt = crypto.randomBytes(32);
  const key = crypto.pbkdf2Sync('0123456789123456', salt, 1000, 16, 'sha1');
  const cipher = crypto.createCipheriv('aes-128-cbc', key, iv);
  const ciphertext = Buffer.concat([cipher.update(String(value), 'utf8'), cipher.final()]).toString('base64');
  return Buffer.from(`${iv.toString('hex')}::${salt.toString('hex')}::${ciphertext}`).toString('base64');
}

function normalizeWebsite(value) {
  const raw = clean(value);
  if (!raw || /^(na|n\/a|null|nil|-|--)$/i.test(raw)) return '';
  const candidate = /^https?:\/\//i.test(raw) ? raw : `https://${raw.replace(/^\/+/, '')}`;
  try {
    const url = new URL(candidate);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

function compareCounts(observed, expected) {
  const messages = [];
  for (const category of ['universities', 'colleges', 'standalone', 'total', 'degreeLinked']) {
    if (observed[category] === expected[category]) continue;
    messages.push(`${category}: live directory returned ${observed[category].toLocaleString('en-IN')}; supplied snapshot says ${expected[category].toLocaleString('en-IN')}`);
  }
  return messages;
}

function parseCategories() {
  const argument = process.argv.find((value) => value.startsWith('--categories='));
  const categories = (argument?.split('=')[1] || 'universities,colleges,standalone')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  const invalid = categories.filter((category) => !CATEGORY_CONFIG[category]);
  if (invalid.length) throw new Error(`Unknown AISHE categories: ${invalid.join(', ')}`);
  return [...new Set(categories)];
}

function useSystemCertificateStore() {
  if (typeof tls.getCACertificates !== 'function' || typeof tls.setDefaultCACertificates !== 'function') return;
  const certificates = [...new Set([
    ...tls.getCACertificates('default'),
    ...tls.getCACertificates('system')
  ])];
  tls.setDefaultCACertificates(certificates);
}

function groupBy(records, selector) {
  const groups = new Map();
  for (const record of records) {
    const key = selector(record);
    groups.set(key, [...(groups.get(key) || []), record]);
  }
  return groups;
}

function findDuplicates(values) {
  const seen = new Set();
  const duplicates = new Set();
  for (const value of values) {
    if (seen.has(value)) duplicates.add(value);
    seen.add(value);
  }
  return [...duplicates];
}

function compareRecords(a, b) {
  return a.name.localeCompare(b.name) || a.aisheCode.localeCompare(b.aisheCode);
}

function clean(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

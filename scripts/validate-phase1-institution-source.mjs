#!/usr/bin/env node
import fs from 'node:fs/promises';

const EXPECTED_TOTAL = Number(process.env.SCHOLYN_PHASE1_EXPECTED_TOTAL || 71841);
const EXPECTED_CATEGORIES = {
  universities: 1420,
  colleges: 53615,
  standalone: 16806
};

const [registryRows, websiteStatus, curatedMaster, policy] = await Promise.all([
  readJson('data/registry/aishe/search-index.json'),
  readJson('data/staging/institutions/official-website-status-index.json'),
  readJson('data/generated/institutions/universities.json'),
  readJson('data/phase1-institution-catalog-policy.json')
]);

assert(Array.isArray(registryRows), 'AISHE search index must be an array.');
assert(registryRows.length === EXPECTED_TOTAL, `AISHE search index must contain ${EXPECTED_TOTAL} identities; found ${registryRows.length}.`);
assert(Number(policy.snapshotIdentityCount) === EXPECTED_TOTAL, 'Phase 1 policy count does not match the expected AISHE identity count.');

const categoryCounts = { universities: 0, colleges: 0, standalone: 0 };
const codes = new Set();
const sortable = [];

for (const [index, row] of registryRows.entries()) {
  assert(Array.isArray(row) && row.length >= 13, `AISHE row ${index + 1} does not satisfy the compact schema.`);
  const code = clean(row[0]);
  const name = clean(row[1]);
  const state = clean(row[2]);
  const category = clean(row[4]);

  assert(code, `AISHE row ${index + 1} is missing its code.`);
  assert(name, `AISHE ${code} is missing its institution name.`);
  assert(!codes.has(code), `Duplicate AISHE code detected: ${code}.`);
  assert(Object.hasOwn(categoryCounts, category), `AISHE ${code} has unsupported category: ${category || '(blank)'}.`);

  codes.add(code);
  categoryCounts[category] += 1;
  sortable.push({ code, name, state, category });
}

for (const [category, expected] of Object.entries(EXPECTED_CATEGORIES)) {
  assert(categoryCounts[category] === expected, `${category} count must be ${expected}; found ${categoryCounts[category]}.`);
  assert(Number(policy.categories?.[category]) === expected, `Phase 1 policy ${category} count is stale.`);
}

const statusRows = websiteStatus?.rows;
assert(Array.isArray(statusRows), 'AISHE website-status rows are missing.');
assert(statusRows.length === EXPECTED_TOTAL, `Website status must cover ${EXPECTED_TOTAL} identities; found ${statusRows.length}.`);

const statusCodes = new Set();
for (const [index, row] of statusRows.entries()) {
  assert(Array.isArray(row) && row.length >= 5, `Website-status row ${index + 1} does not satisfy the compact schema.`);
  const code = clean(row[0]);
  assert(codes.has(code), `Website-status row references unknown AISHE code ${code}.`);
  assert(!statusCodes.has(code), `Duplicate website-status row detected for ${code}.`);
  statusCodes.add(code);
}
assert(statusCodes.size === codes.size, 'Every AISHE identity must have exactly one website status.');

const curated = Array.isArray(curatedMaster?.universities) ? curatedMaster.universities : [];
const internalOnly = Array.isArray(curatedMaster?.internalOnlyUniversities) ? curatedMaster.internalOnlyUniversities : [];
const curatedIds = new Set();
for (const record of [...curated, ...internalOnly]) {
  const id = clean(record?.id || record?.slug);
  assert(id, 'Every curated institution must have a canonical id.');
  assert(!curatedIds.has(id), `Duplicate canonical institution id detected: ${id}.`);
  curatedIds.add(id);
}

const curatedByCode = new Map();
const exactNameStateCandidates = new Map();
for (const record of curated) {
  const code = findAisheCode(record);
  if (code) {
    assert(!curatedByCode.has(code), `More than one public curated record claims AISHE code ${code}.`);
    curatedByCode.set(code, record);
  }

  const key = identityKey(record?.name || record?.title, record?.state);
  if (!key) continue;
  const list = exactNameStateCandidates.get(key) || [];
  list.push(record);
  exactNameStateCandidates.set(key, list);
}

let exactCodeMatches = 0;
let exactNameStateMatches = 0;
for (const row of registryRows) {
  const code = clean(row[0]);
  if (curatedByCode.has(code)) {
    exactCodeMatches += 1;
    continue;
  }
  const candidates = exactNameStateCandidates.get(identityKey(row[1], row[2])) || [];
  if (candidates.length === 1) exactNameStateMatches += 1;
}

const sorted = [...sortable].sort(compareRegistryRows);
assert(sorted.length === EXPECTED_TOTAL, 'Sorted catalogue lost AISHE identities.');
assert(new Set(sorted.map(item => item.code)).size === EXPECTED_TOTAL, 'Sorted catalogue contains duplicate or missing AISHE identities.');

console.log(`Phase 1 source validation passed for ${format(EXPECTED_TOTAL)} AISHE identities.`);
console.log(`Categories: ${format(categoryCounts.universities)} universities, ${format(categoryCounts.colleges)} colleges, ${format(categoryCounts.standalone)} standalone institutions.`);
console.log(`Curated canonical records preserved: ${format(curated.length)} public and ${format(internalOnly.length)} internal-only.`);
console.log(`Exact curated matches available for precedence: ${format(exactCodeMatches)} by AISHE code and ${format(exactNameStateMatches)} by unique normalized name and state.`);
console.log('Deterministic catalogue sort: normalized name, state, category, AISHE code.');

function compareRegistryRows(a, b) {
  return normalize(a.name).localeCompare(normalize(b.name), 'en')
    || normalize(a.state).localeCompare(normalize(b.state), 'en')
    || a.category.localeCompare(b.category, 'en')
    || a.code.localeCompare(b.code, 'en');
}

function findAisheCode(record) {
  const values = [record?.aisheCode, record?.aisheId, record?.aisheID, record?.aishe_code];
  return values.map(clean).find(value => /^[A-Z]-\d+$/i.test(value))?.toUpperCase() || '';
}

function identityKey(name, state) {
  const normalizedName = normalize(name);
  const normalizedState = normalize(state);
  return normalizedName ? `${normalizedName}|${normalizedState}` : '';
}

function normalize(value) {
  return clean(value)
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/\bthe\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function clean(value) {
  return String(value ?? '').trim();
}

function format(value) {
  return new Intl.NumberFormat('en-IN').format(Number(value || 0));
}

async function readJson(file) {
  return JSON.parse(await fs.readFile(file, 'utf8'));
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

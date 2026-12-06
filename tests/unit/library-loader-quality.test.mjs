import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import { loadCollections } from '../../scripts/scholyn-seo/data-loader.mjs';

let collections;

async function getCollections() {
  collections ||= await loadCollections();
  return collections;
}

test('career inventory excludes domain labels and non-career source families', async () => {
  const loaded = await getCollections();
  const careerIndex = JSON.parse(await fs.readFile('data/careers.json', 'utf8'));
  const domainLabels = new Set((careerIndex.domains || []).map((domain) => normalize(domain.name || domain.title)).filter(Boolean));

  const pollutedFiles = (loaded.careers || [])
    .filter((record) => /college|universit|institution|exam|question|course|compare|guide/i.test(String(record._sourceFile || '')))
    .map((record) => `${record.title} <- ${record._sourceFile}`);
  const domainRecords = (loaded.careers || [])
    .filter((record) => domainLabels.has(normalize(record.title)))
    .map((record) => record.title);

  assert.deepEqual(pollutedFiles, []);
  assert.deepEqual(domainRecords, []);
});

test('institution collection preserves one loaded record per stable institution identity', async () => {
  const loaded = await getCollections();
  const records = loaded.universities || [];
  const seenIds = new Map();
  const duplicateIds = [];

  for (const record of records) {
    const id = String(record.id || '').trim();
    assert.ok(id, `Institution ${record.title || record.slug || 'unknown'} is missing a stable id`);
    if (seenIds.has(id)) duplicateIds.push(`${id}: ${seenIds.get(id)} / ${record.slug}`);
    else seenIds.set(id, record.slug);
  }

  assert.deepEqual(duplicateIds, []);
});

test('same-name institutions remain distinct when their stable institution IDs differ', async () => {
  const loaded = await getCollections();
  const titleGroups = new Map();

  for (const record of loaded.universities || []) {
    const key = normalize(record.title);
    if (!key) continue;
    const group = titleGroups.get(key) || [];
    group.push(record);
    titleGroups.set(key, group);
  }

  const sameNameGroups = Array.from(titleGroups.values()).filter((group) => group.length > 1);
  assert.ok(sameNameGroups.length > 0, 'Expected the canonical inventory to retain legitimate same-name institutions');

  for (const group of sameNameGroups) {
    const ids = group.map((record) => String(record.id || '').trim());
    const slugs = group.map((record) => String(record.slug || '').trim());
    assert.equal(new Set(ids).size, group.length, `Same-name institutions must have distinct stable IDs: ${group[0]?.title}`);
    assert.equal(new Set(slugs).size, group.length, `Same-name institutions must keep distinct public slugs: ${group[0]?.title}`);
  }
});

test('regulator source URLs are retained as transparent official links', async () => {
  const loaded = await getCollections();
  const record = (loaded.universities || []).find((item) => item.regulatorSourceUrl || (Array.isArray(item.regulatorSources) && item.regulatorSources.length > 0));

  assert.ok(record, 'Expected at least one institution with regulator source evidence in the generated master');
  const expectedUrls = [
    record.regulatorSourceUrl,
    ...(Array.isArray(record.regulatorSources) ? record.regulatorSources.map((source) => typeof source === 'string' ? source : source?.url) : [])
  ].filter(Boolean);
  const officialLinks = Array.isArray(record.officialLinks) ? record.officialLinks : [];

  assert.ok(expectedUrls.length > 0);
  for (const url of expectedUrls) {
    assert.ok(officialLinks.some((link) => (typeof link === 'string' ? link : link?.url) === url), `${record.title} is missing regulator source ${url} in officialLinks`);
  }
});

function normalize(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
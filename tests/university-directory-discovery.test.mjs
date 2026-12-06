import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { loadCanonicalInstitutionData } from '../scripts/load-canonical-institutions.mjs';
import { getEntitySlug, getEntityTitle } from '../scripts/scholyn-seo/content-quality.mjs';
import { SEO_CONFIG } from '../scripts/scholyn-seo/config.mjs';
import { absoluteUrl, lastmod, publicPathFor, slugify } from '../scripts/scholyn-seo/utils.mjs';
import { selectUniversityDiscoveryRecords } from '../scripts/scholyn-seo/university-discovery.mjs';

const read = relative => fs.readFile(new URL(`../${relative}`, import.meta.url), 'utf8');
const pairs = [
  ['aishe-u-0115', 'central-sanskrit-university', 'U-0115'],
  ['aishe-u-0117', 'shri-lal-bahadur-shastri-national-sanskrit-university', 'U-0117'],
  ['aishe-u-0120', 'university-of-delhi', 'U-0120'],
  ['aishe-u-0109', 'jawaharlal-nehru-university', 'U-0109'],
  ['aishe-u-0108', 'jamia-millia-islamia', 'U-0108'],
  ['aishe-u-0118', 'south-asian-university', 'U-0118']
];
const canonical = await loadCanonicalInstitutionData();
const records = canonical.publicInstitutions
  .filter(record => {
    const courses = record.coursesOffered || record.programs || record.programmes || record.courses;
    return Array.isArray(courses) ? courses.length > 0 : Boolean(courses);
  })
  .map(record => Object.freeze({
    ...record,
    title: getEntityTitle(record),
    slug: slugify(getEntitySlug(record))
  }));
Object.freeze(records);
const generator = await read('scripts/scholyn-seo/generate-pages.mjs');

function sourceBetween(start, end) {
  const startIndex = generator.indexOf(start);
  const endIndex = generator.indexOf(end, startIndex);
  assert.ok(startIndex >= 0 && endIndex > startIndex, `generator section exists: ${start}`);
  return generator.slice(startIndex, endIndex);
}

// Evaluate only the existing block renderer, without importing the executable
// generator or allowing filesystem writes.
const blockContext = vm.createContext({
  SEO_CONFIG,
  INSTITUTION_TYPES: new Set(['universities', 'colleges']),
  publicPathFor,
  selectUniversityDiscoveryRecords
});
vm.runInContext(
  sourceBetween('function approvedLinksBlock(', 'function careerCardsBlock(')
    + generator.slice(generator.indexOf('function escapeText(')),
  blockContext
);
const renderBlock = (type, rows) => blockContext.approvedLinksBlock(type, rows);
const hrefs = html => [...html.matchAll(/<li><a href="([^"]+)">/g)].map(([, href]) => href);
const pairRecords = (primaryId, aliasId) => records.filter(record => [primaryId, aliasId].includes(record.id));

for (const [primaryId, aliasId, aisheCode] of pairs) {
  test(`${primaryId}: documented canonical pair has one discovery entry`, () => {
    const input = pairRecords(primaryId, aliasId);
    assert.equal(input.length, 2, 'both existing detail identities must remain in publication input');
    assert.equal(input.find(record => record.id === primaryId).aisheCode, aisheCode);
    assert.deepEqual(selectUniversityDiscoveryRecords(input).map(record => record.id), [primaryId]);
    assert.deepEqual(selectUniversityDiscoveryRecords([...input].reverse()).map(record => record.id), [primaryId]);
  });

  test(`${primaryId}: actual approved-links renderer emits only the AISHE entry`, () => {
    const input = pairRecords(primaryId, aliasId);
    const primary = input.find(record => record.id === primaryId);
    assert.deepEqual(hrefs(renderBlock('universities', input)), [publicPathFor('/universities', primary.slug)]);
  });
}

test('the current catalogue loses only the six documented discovery aliases', () => {
  const selection = selectUniversityDiscoveryRecords(records);
  const hiddenIds = records.filter(record => !selection.includes(record)).map(record => record.id).sort();
  assert.deepEqual(hiddenIds, pairs.map(([, aliasId]) => aliasId).sort());
  assert.equal(selection.length, records.length - pairs.length);
  assert.deepEqual(selectUniversityDiscoveryRecords(selection), selection, 'selection is idempotent');
  assert.deepEqual(hrefs(renderBlock('universities', records)), selection.map(record => publicPathFor('/universities', record.slug)));
});

test('distinct campuses, distinct AISHE codes and unmapped names sharing a website stay separate', () => {
  const input = pairRecords('aishe-u-0120', 'university-of-delhi');
  const primary = input.find(record => record.id === 'aishe-u-0120');
  const campuses = [
    { ...primary, id: 'university-of-delhi-south-campus', slug: 'university-of-delhi-south-campus' },
    { ...primary, id: 'university-of-delhi-north-campus', slug: 'university-of-delhi-north-campus' },
    { ...primary, id: 'aishe-u-9999', slug: 'aishe-u-9999', aisheCode: 'U-9999' },
    { ...primary, id: 'unmapped-university', slug: 'unmapped-university', name: 'University of Delhi Extension' }
  ];
  const selected = selectUniversityDiscoveryRecords([...input, ...campuses]);
  assert.deepEqual(selected.map(record => record.id), [primary.id, ...campuses.map(record => record.id)]);
  assert.deepEqual(hrefs(renderBlock('universities', selected)), selected.map(record => publicPathFor('/universities', record.slug)));
});

test('missing, conflicting or ambiguous identity evidence preserves both entries', () => {
  for (const [primaryId, aliasId] of pairs) {
    const input = pairRecords(primaryId, aliasId);
    for (const targetId of [primaryId, aliasId]) {
      for (const [field, value] of [
        ['name', 'Different Campus'],
        ['officialWebsite', 'https://different.example/'],
        ['state', 'Different State'],
        ['country', 'Different Country'],
        ['aisheCode', 'U-9999'],
        ['id', 'different-stable-id']
      ]) {
        const conflicting = input.map(record => record.id === targetId ? { ...record, [field]: value } : record);
        assert.deepEqual(selectUniversityDiscoveryRecords(conflicting), conflicting, `${targetId}: conflicting ${field}`);
      }
    }
    for (const record of input) {
      assert.deepEqual(selectUniversityDiscoveryRecords([record]), [record], 'no alias is hidden without its published counterpart');
      const ambiguous = [...input, { ...record }];
      assert.deepEqual(selectUniversityDiscoveryRecords(ambiguous), ambiguous, 'duplicate stable IDs need review');
    }
  }
});

test('discovery selection leaves canonical inputs and every existing detail URL intact', async () => {
  const inputSnapshot = JSON.stringify(records);
  selectUniversityDiscoveryRecords(records);
  assert.equal(JSON.stringify(records), inputSnapshot, 'records, fields and ordering must not be mutated');

  // Exercise just the real entity-writing loop against the current catalogue.
  // All output is captured in memory; no build or filesystem write is run.
  const writes = new Map();
  const manifest = [];
  const context = vm.createContext({
    linkedCollections: { universities: records },
    SEO_CONFIG,
    path,
    publicPathFor,
    absoluteUrl,
    lastmod,
    manifest,
    selectUniversityDiscoveryRecords,
    renderEntityPage: (_type, entity) => entity.id,
    writeFileSafe: async (file, html) => { writes.set(file, html); },
    createOrUpdateCollectionHub: async () => ({ type: 'universities', kind: 'hub' })
  });
  const entityLoop = sourceBetween(
    'for (const [type, records] of Object.entries(linkedCollections)) {',
    'const institutionPublicationRecords ='
  );
  await vm.runInContext(`(async () => { ${entityLoop} })()`, context);
  const expectedUrls = records.map(record => publicPathFor('/universities', record.slug)).sort();
  assert.deepEqual(manifest.filter(page => page.kind === 'entity').map(page => page.pathname).sort(), expectedUrls);
  assert.equal(writes.size, records.length, 'all original detail pages remain scheduled for rendering');
  for (const record of records) {
    const file = path.join(SEO_CONFIG.outputDir, publicPathFor('/universities', record.slug), 'index.html');
    assert.equal(writes.get(file), record.id);
  }
  assert.equal(JSON.stringify(records), inputSnapshot);
});

test('approved links for other collections retain their full input', () => {
  const input = pairRecords('aishe-u-0120', 'university-of-delhi');
  assert.deepEqual(hrefs(renderBlock('colleges', input)), input.map(record => publicPathFor('/colleges', record.slug)));
});

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

const read = relative => fs.readFile(new URL(`../${relative}`, import.meta.url), 'utf8');

test('site validator uses bounded concurrency and cache limits for large generated sites', async () => {
  const source = await read('tools/validation/site/validate-site.mjs');

  assert.match(source, /SCHOLYN_SITE_VALIDATE_FILE_CONCURRENCY, 12/);
  assert.match(source, /SCHOLYN_SITE_VALIDATE_EXISTENCE_CACHE_MAX/);
  assert.match(source, /50_000/);
  assert.match(source, /forEachLimit/);
  assert.doesNotMatch(source, /const htmlResults\s*=\s*await mapLimit/);
  assert.doesNotMatch(source, /const parsedJsonResults\s*=\s*await mapLimit/);
});

test('site validator aggregates metadata instead of retaining every page result', async () => {
  const source = await read('tools/validation/site/validate-site.mjs');

  assert.match(source, /seenIndexableTitles/);
  assert.match(source, /duplicateTitleFiles/);
  assert.match(source, /indexablePageCount/);
  assert.match(source, /noindexPageCount/);
  assert.doesNotMatch(source, /const pageMetadata\s*=\s*\[\]/);
});

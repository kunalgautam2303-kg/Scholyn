import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.map(String).join(', ')} is gitignored and not present in this checkout` : false; };

const batchUrl = new URL('../data/archive/institution-batches/institution-overrides-institutes-batch-47.json', import.meta.url);
const auditUrl = new URL('../data/national-official-page-enrichment-pack-26-audit.json', import.meta.url);

test('national official-page enrichment pack 26 is evidence-safe', async () => {
  const batch = JSON.parse(await fs.readFile(batchUrl, 'utf8'));
  const university = batch.universities?.[0];

  assert.equal(batch.meta.category, 'national-official-page-enrichment-pack-26');
  assert.equal(batch.meta.recordCount, 1);
  assert.equal(university.id, 'iim-kozhikode');
  assert.equal(university.aisheCode, 'U-1013');
  assert.equal(university.reviewStatus, 'official-source-enriched');
  assert.match(university.officialWebsite, /^https:\/\/(www\.)?iimk\.ac\.in\//);
  assert.ok(university.programs.length >= 8);
  assert.ok(university.officialLinks.every(link => new URL(link.url).hostname.endsWith('iimk.ac.in')));
});

test('national official-page enrichment pack 26 is evidence-safe (historical audit)', { skip: __skipIfMissing(auditUrl) }, async () => {
  const audit = JSON.parse(await fs.readFile(auditUrl, 'utf8'));
  assert.equal(audit.pack, 26);
  assert.equal(audit.institutionCount, 1);
  assert.ok(audit.institutions[0].publicationBoundaries.some(item => item.includes('No aggregator')));
});

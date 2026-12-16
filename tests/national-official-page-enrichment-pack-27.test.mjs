import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.map(String).join(', ')} is gitignored and not present in this checkout` : false; };

const batchUrl = new URL('../data/archive/institution-batches/institution-overrides-institutes-batch-48.json', import.meta.url);
const auditUrl = new URL('../data/national-official-page-enrichment-pack-27-audit.json', import.meta.url);

test('national official-page enrichment pack 27 is evidence-safe', async () => {
  const batch = JSON.parse(await fs.readFile(batchUrl, 'utf8'));

  assert.equal(batch.meta.category, 'national-official-page-enrichment-pack-27');
  assert.equal(batch.meta.recordCount, 3);
  assert.equal(batch.universities.length, 3);

  const expected = new Map([
    ['cooch-behar-panchanan-barma-university', { aisheCode: 'U-0787', host: 'cbpbu.ac.in' }],
    ['delhi-pharmaceutical-sciences-and-research-university', { aisheCode: 'U-0853', host: 'dpsru.edu.in' }],
    ['dhanamanjuri-university', { aisheCode: 'U-1058', host: 'dmu.ac.in' }]
  ]);

  for (const university of batch.universities) {
    const identity = expected.get(university.id);
    assert.ok(identity, `unexpected university ${university.id}`);
    assert.equal(university.aisheCode, identity.aisheCode);
    assert.equal(university.reviewStatus, 'official-source-enriched');
    assert.ok(new URL(university.officialWebsite).hostname.endsWith(identity.host));
    assert.ok(university.programs.length >= 8);
    assert.ok(university.officialLinks.length >= 5);
    assert.ok(university.officialLinks.every(link => {
      const host = new URL(link.url).hostname;
      return host.endsWith(identity.host);
    }));
  }
});

test('national official-page enrichment pack 27 is evidence-safe (historical audit)', { skip: __skipIfMissing(auditUrl) }, async () => {
  const audit = JSON.parse(await fs.readFile(auditUrl, 'utf8'));
  assert.equal(audit.pack, 27);
  assert.equal(audit.institutionCount, 3);
  for (const item of audit.institutions) {
    assert.ok(item.publicationBoundaries.some(boundary => boundary.includes('No aggregator')));
    assert.ok(item.identityMatch.canonicalIdentityPreserved);
  }
});

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);

async function readJson(relativePath) {
  return JSON.parse(await fs.readFile(new URL(relativePath, root), 'utf8'));
}

test('Career Profile V2 requires career-specific student decision sections', async () => {
  const schema = await readJson('schemas/career-profile-v2.schema.json');
  const required = new Set(schema.required || []);
  for (const field of ['identity', 'summary', 'fit', 'schoolPathway', 'education', 'work', 'skills', 'skillProfile', 'progression', 'employment', 'future', 'reality', 'comparisons', 'faqs', 'sources']) {
    assert.ok(required.has(field), `Career Profile V2 must require ${field}`);
  }
  assert.equal(schema.properties.schemaVersion.const, 2);
  assert.equal(schema.properties.skills.type, 'array');
  assert.ok(schema.properties.skillProfile.properties.technical.minItems >= 3);
  assert.ok(schema.properties.faqs.minItems >= 12);
  assert.ok(schema.properties.work.properties.responsibilities.minItems >= 5);
  assert.ok(schema.properties.summary.properties.distinctFromSimilarCareers.minItems >= 1);
});

test('Exam content separates stable profile from annual cycle data', async () => {
  const profile = await readJson('schemas/exam-profile-v2.schema.json');
  const cycle = await readJson('schemas/exam-cycle-v1.schema.json');
  assert.equal(profile.properties.schemaVersion.const, 2);
  assert.equal(cycle.properties.schemaVersion.const, 1);
  assert.ok(profile.required.includes('eligibilityFramework'));
  assert.ok(profile.required.includes('patternFramework'));
  assert.ok(cycle.required.includes('dates'));
  assert.ok(cycle.required.includes('application'));
  assert.ok(cycle.required.includes('resultAndCounselling'));
});

test('FAQ and evidence contracts require entity specificity and claim support', async () => {
  const faq = await readJson('schemas/faq-v2.schema.json');
  const evidence = await readJson('schemas/content-evidence-v1.schema.json');
  assert.ok(faq.required.includes('entityType'));
  assert.ok(faq.required.includes('entityId'));
  assert.ok(faq.required.includes('sourceRefs'));
  assert.ok(evidence.required.includes('authorityScope'));
  assert.ok(evidence.required.includes('claimsSupported'));
});

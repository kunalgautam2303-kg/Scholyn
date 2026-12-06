import assert from 'node:assert/strict';

function queueEntry(queue, generated, identifier) {
  const matches = record => record.id === identifier || record.aisheCode === identifier;
  const publicRecord = (generated.universities || []).find(matches);
  const record = publicRecord || (generated.internalOnlyUniversities || []).find(matches);
  assert.ok(record, 'Enriched institution is missing: ' + identifier);
  const entries = (queue.matched || []).filter(entry => entry.curatedId === record.id);
  if (publicRecord) {
    assert.equal(entries.length, 1, 'Public institution must appear once in the enrichment queue: ' + identifier);
    return entries[0];
  }
  assert.equal(entries.length, 0, 'Internal institution must stay outside the public enrichment queue: ' + identifier);
  assert.equal((queue.unmatched || []).some(entry => entry.curatedId === record.id), false, identifier);
  assert.equal((queue.ambiguous || []).some(entry => String(entry.curatedId || '').split('|').includes(record.id)), false, identifier);
  return null;
}

export function assertPublicQueueFields(queue, generated, identifier, expected) {
  const entry = queueEntry(queue, generated, identifier);
  if (entry) assert.deepEqual(entry.missingFields, expected, identifier);
}

export function assertPublicQueueOmitsFields(queue, generated, identifier, fields) {
  const entry = queueEntry(queue, generated, identifier);
  if (!entry) return;
  assert.ok(Array.isArray(entry.missingFields), identifier);
  for (const field of fields) assert.equal(entry.missingFields.includes(field), false, identifier + ': ' + field);
}

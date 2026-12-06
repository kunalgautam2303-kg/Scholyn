import assert from 'node:assert/strict';
import test from 'node:test';
import { assertPublicQueueFields, assertPublicQueueOmitsFields } from './helpers/public-enrichment-queue.mjs';

const generated = {
  universities: [{ id: 'public-college', aisheCode: 'C-1' }],
  internalOnlyUniversities: [{ id: 'private-college', aisheCode: 'C-2' }]
};
const queue = { matched: [{ curatedId: 'public-college', missingFields: ['scholarships'] }] };

test('public enrichment assertions require a queue entry and preserve field checks', () => {
  assertPublicQueueFields(queue, generated, 'C-1', ['scholarships']);
  assertPublicQueueOmitsFields(queue, generated, 'public-college', ['coursesOrProgrammes', 'officialFeeSource']);
  assert.throws(() => assertPublicQueueFields({ matched: [] }, generated, 'C-1', []), /must appear once/);
  assert.throws(() => assertPublicQueueFields(queue, generated, 'C-1', []));
  assert.throws(() => assertPublicQueueOmitsFields(queue, generated, 'C-1', ['scholarships']));
});

test('internal enrichment records remain available but outside the public queue', () => {
  assertPublicQueueFields(queue, generated, 'C-2', []);
  const leaked = { matched: [...queue.matched, { curatedId: 'private-college', missingFields: [] }] };
  assert.throws(() => assertPublicQueueFields(leaked, generated, 'C-2', []), /must stay outside/);
  assert.throws(() => assertPublicQueueFields(queue, generated, 'unknown', []), /institution is missing/);
});

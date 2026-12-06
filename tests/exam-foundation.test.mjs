import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

const root = new URL('../', import.meta.url);

test('exam inventory is auditable against the stable/cycle content contracts', () => {
  const result = spawnSync(process.execPath, ['scripts/validate-exam-foundation.mjs'], {
    cwd: root,
    encoding: 'utf8'
  });

  assert.equal(
    result.status,
    0,
    `Exam foundation validation failed.\nSTDOUT:\n${result.stdout}\nSTDERR:\n${result.stderr}`
  );
  assert.match(result.stdout, /Exam foundation validation passed/);
  assert.match(result.stdout, /Full Exam Profile V2 completion is intentionally not asserted yet/);
});

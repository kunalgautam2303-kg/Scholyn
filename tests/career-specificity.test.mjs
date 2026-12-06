import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

const root = new URL('../', import.meta.url);

test('every career marked complete is role-specific and not duplicated', () => {
  const result = spawnSync(process.execPath, ['scripts/validate-career-specificity.mjs'], {
    cwd: root,
    encoding: 'utf8'
  });

  assert.equal(
    result.status,
    0,
    `Career specificity validation failed.\nSTDOUT:\n${result.stdout}\nSTDERR:\n${result.stderr}`
  );
  assert.match(result.stdout, /Career specificity validation passed for every profile currently marked complete/);
  assert.match(result.stdout, /Full-library V2 completion is intentionally not asserted yet/);
});

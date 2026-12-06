import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

const root = new URL('../', import.meta.url);

test('Career Library blocks generic fallbacks and validates the Design cohort', () => {
  const result = spawnSync(process.execPath, ['scripts/validate-career-library-trust.mjs'], {
    cwd: root,
    encoding: 'utf8'
  });

  assert.equal(
    result.status,
    0,
    `Career Library trust validation failed.\nSTDOUT:\n${result.stdout}\nSTDERR:\n${result.stderr}`
  );
  assert.match(result.stdout, /25\/25 Design careers have distinct, sourced profiles/);
  assert.match(result.stdout, /Career Library trust validation passed/);
});

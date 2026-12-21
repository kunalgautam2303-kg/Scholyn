import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

test('tracked question routes match the approved question library', () => {
  const { questions } = JSON.parse(readFileSync('data/questions.json', 'utf8'));
  const expected = questions.map(({ slug }) => 'questions/' + slug + '/index.html').sort();
  const actual = execFileSync('git', ['ls-files', 'questions/*/index.html'], { encoding: 'utf8' })
    .trim().split('\n').sort();
  assert.deepEqual(actual, expected);
});

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('course candidate runner accepts Windows CRLF line endings', async t => {
  const fixture = await fs.mkdtemp(path.join(os.tmpdir(), 'scholyn-course-runner-'));
  t.after(() => fs.rm(fixture, { recursive: true, force: true }));

  await fs.mkdir(path.join(fixture, 'scripts'), { recursive: true });
  await fs.mkdir(path.join(fixture, 'data', 'generated', 'institutions'), { recursive: true });
  await fs.copyFile(
    'scripts/run-course-candidate-registry.mjs',
    path.join(fixture, 'scripts', 'run-course-candidate-registry.mjs')
  );

  const builder = [
    "#!/usr/bin/env node",
    "import fs from 'node:fs/promises';",
    "const payload = JSON.parse(await fs.readFile('data/generated/institutions/universities.json', 'utf8'));",
    "const rejected = [];",
    "const candidates = payload.universities.flatMap(item => item.programs || []).filter(name => !GENERIC_LABELS.has(name.toLowerCase()));",
    "await fs.writeFile('data/course-candidates.json', `${JSON.stringify({ candidates }, null, 2)}\\n`, 'utf8');",
    "const GENERIC_LABELS = new Set([",
    "  'engineering'",
    "]);"
  ].join('\r\n');

  await fs.writeFile(path.join(fixture, 'scripts', 'build-course-candidate-registry.mjs'), builder, 'utf8');
  await fs.writeFile(
    path.join(fixture, 'data', 'generated', 'institutions', 'universities.json'),
    `${JSON.stringify({ universities: [{ programs: ['Engineering', 'B.Tech Computer Science'] }] })}\n`,
    'utf8'
  );

  const result = spawnSync(process.execPath, ['scripts/run-course-candidate-registry.mjs'], {
    cwd: fixture,
    encoding: 'utf8'
  });

  assert.equal(result.status, 0, result.stderr);
  const output = JSON.parse(await fs.readFile(path.join(fixture, 'data', 'course-candidates.json'), 'utf8'));
  assert.deepEqual(output.candidates, ['B.Tech Computer Science']);
});

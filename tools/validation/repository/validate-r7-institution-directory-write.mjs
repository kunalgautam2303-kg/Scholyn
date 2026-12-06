#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fromRoot } from '../../shared/paths.mjs';
import { readJson, writeJson } from '../../shared/json.mjs';
import { error, errorList, info } from '../../shared/logger.mjs';
import { loadInstitutionDirectory } from '../../../src/lib/data-loading/institutions/index.mjs';

const fixtureRoot = fromRoot('.artifacts', 'validation', 'r7-write-fixture');
const plannerPath = fromRoot('tools', 'migrations', 'active', 'plan-r7-institution-directory.mjs');
const errors = [];
const checks = [];

await fs.rm(fixtureRoot, { recursive: true, force: true });
await createFixture(fixtureRoot);

const writeResult = spawnSync(process.execPath, [plannerPath, '--write'], {
  cwd: fromRoot(),
  env: {
    ...process.env,
    SCHOLYN_R7_ROOT: fixtureRoot,
    SCHOLYN_R7_DIRECTORY_SHARD_SIZE: '300'
  },
  encoding: 'utf8'
});
checks.push(assertCheck(
  'fixture write mode exits successfully',
  writeResult.status === 0,
  writeResult.stderr || writeResult.stdout
));

const reportPath = path.join(fixtureRoot, '.artifacts', 'validation', 'r7-institution-directory-plan.json');
const report = await readJson(reportPath, {});
checks.push(assertCheck(
  'fixture write report marks write completion',
  report.mode === 'write' && report.writeRequested === true && report.writeCompleted === true
));
checks.push(assertCheck(
  'fixture write report records two written shards',
  report.writtenFileCount === 2 && report.shardCount === 2 && report.recordCount === 301
));

const firstShardPath = path.join(fixtureRoot, 'content', 'institutions', 'directory', 'part-001.json');
const secondShardPath = path.join(fixtureRoot, 'content', 'institutions', 'directory', 'part-002.json');
const firstShard = await readJson(firstShardPath, {});
const secondShard = await readJson(secondShardPath, {});
checks.push(assertCheck(
  'fixture write creates expected shard files',
  Array.isArray(firstShard.records)
    && firstShard.records.length === 300
    && Array.isArray(secondShard.records)
    && secondShard.records.length === 1
));

const contentDirectory = await loadInstitutionDirectory({ root: fixtureRoot, source: 'content' });
checks.push(assertCheck(
  'explicit content loader reads written shards',
  contentDirectory.sourceLayer === 'content/institutions/directory'
    && contentDirectory.records.length === 301
));

const dryRunAfterWrite = spawnSync(process.execPath, [plannerPath], {
  cwd: fromRoot(),
  env: {
    ...process.env,
    SCHOLYN_R7_ROOT: fixtureRoot,
    SCHOLYN_R7_DIRECTORY_SHARD_SIZE: '300'
  },
  encoding: 'utf8'
});
const parityReport = await readJson(reportPath, {});
checks.push(assertCheck(
  'dry-run after fixture write requires and passes parity',
  dryRunAfterWrite.status === 0
    && parityReport.parityState?.required === true
    && parityReport.parityState?.matches === true
    && parityReport.parityState?.mismatchedRecordCount === 0
));

const secondWriteResult = spawnSync(process.execPath, [plannerPath, '--write'], {
  cwd: fromRoot(),
  env: {
    ...process.env,
    SCHOLYN_R7_ROOT: fixtureRoot,
    SCHOLYN_R7_DIRECTORY_SHARD_SIZE: '300'
  },
  encoding: 'utf8'
});
checks.push(assertCheck(
  'fixture write mode refuses to overwrite existing shards',
  secondWriteResult.status !== 0
    && /already contains JSON files/.test(`${secondWriteResult.stdout}\n${secondWriteResult.stderr}`)
));

const finalDryRunResult = spawnSync(process.execPath, [plannerPath], {
  cwd: fromRoot(),
  env: {
    ...process.env,
    SCHOLYN_R7_ROOT: fixtureRoot,
    SCHOLYN_R7_DIRECTORY_SHARD_SIZE: '300'
  },
  encoding: 'utf8'
});
const finalReport = await readJson(reportPath, {});
checks.push(assertCheck(
  'fixture final report is a passing post-write parity dry-run',
  finalDryRunResult.status === 0
    && finalReport.status === 'passed'
    && finalReport.mode === 'dry-run'
    && finalReport.parityState?.required === true
    && finalReport.parityState?.matches === true
));

for (const check of checks) {
  if (!check.passed) errors.push(`R7 write fixture check failed: ${check.name}${check.message ? ` (${check.message})` : ''}`);
}

const validationReport = {
  schemaVersion: 1,
  status: errors.length ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  phase: 'R7 institution directory fixture write validation',
  fixtureRoot: path.relative(fromRoot(), fixtureRoot).replace(/\\/g, '/'),
  planner: 'tools/migrations/active/plan-r7-institution-directory.mjs',
  checks,
  errors
};
await writeJson(fromRoot('.artifacts', 'validation', 'r7-institution-directory-write-fixture.json'), validationReport);

if (errors.length) {
  error(`R7 write fixture validation failed with ${errors.length} error(s).`);
  errorList(errors);
  process.exit(1);
}

info('R7 write fixture validation passed.');
info(`Checks: ${checks.filter(check => check.passed).length}/${checks.length}.`);
info('Report: .artifacts/validation/r7-institution-directory-write-fixture.json');

async function createFixture(root) {
  const institutions = [];
  const publicationRecords = [];

  for (let index = 1; index <= 301; index += 1) {
    const id = `fixture-college-${String(index).padStart(3, '0')}`;
    const name = index <= 2 ? 'Fixture Duplicate College' : `Fixture College ${index}`;
    institutions.push({
      id,
      name,
      type: 'College',
      summary: `${name} is a fixture institution.`,
      indexable: true,
      location: {
        city: 'Fixture City',
        state: index % 2 ? 'Delhi' : 'Maharashtra',
        country: 'India'
      }
    });
    if (index === 1) {
      publicationRecords.push({
        id,
        slug: 'fixture-duplicate-college',
        pathname: '/universities/fixture-duplicate-college/'
      });
    }
  }

  await writeJson(path.join(root, 'data', 'institutions', 'institutions.json'), {
    schemaVersion: 1,
    institutions
  });
  await writeJson(path.join(root, 'data', 'generated', 'institutions', 'publication-index.json'), {
    schemaVersion: 1,
    records: publicationRecords
  });
}

function assertCheck(name, passed, message = '') {
  return { name, passed: Boolean(passed), message };
}

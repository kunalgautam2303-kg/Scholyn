#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fromRoot } from '../../shared/paths.mjs';
import { readJson, writeJson } from '../../shared/json.mjs';
import { exists, writeText, walkFiles } from '../../shared/filesystem.mjs';
import { error, errorList, info } from '../../shared/logger.mjs';

const fixtureRoot = fromRoot('.artifacts', 'validation', 'r4-test-move-fixture');
const inventoryScript = fromRoot('tools', 'validation', 'repository', 'validate-r4-test-inventory.mjs');
const inventoryReportPath = fromRoot('.artifacts', 'validation', 'r4-test-inventory.json');
const validationReportPath = fromRoot('.artifacts', 'validation', 'r4-test-move-fixture.json');
const errors = [];
const checks = [];

await fs.rm(fixtureRoot, { recursive: true, force: true });

const inventoryResult = spawnSync(process.execPath, [inventoryScript], {
  cwd: fromRoot(),
  encoding: 'utf8'
});
checks.push(assertCheck(
  'R4 inventory exits successfully before fixture generation',
  inventoryResult.status === 0,
  inventoryResult.stderr || inventoryResult.stdout
));

const inventory = await readJson(inventoryReportPath, {});
const testMovePlan = Array.isArray(inventory.testMovePlan) ? inventory.testMovePlan : [];
checks.push(assertCheck(
  'R4 inventory report contains a complete test move plan',
  inventory.status === 'passed' && testMovePlan.length === inventory.sourceTestCount
));
checks.push(assertCheck(
  'R4 move plan has no target collisions',
  inventory.movePlanSummary?.targetCollisionCount === 0
));
checks.push(assertCheck(
  'R4 package test command switches to recursive test discovery',
  inventory.packageTestCommandMigrationPlan?.recursiveTestDiscovery === true
    && inventory.packageTestCommandMigrationPlan?.rootOnlyGlobRemoved === true
));

const scriptReferencePaths = collectScriptReferencePaths(testMovePlan);
for (const scriptPath of scriptReferencePaths) await writeFixtureScript(scriptPath);
for (const item of testMovePlan) await writeFixtureTest(item);

const fixtureTests = (await walkFiles(path.join(fixtureRoot, 'tests'), {
  includeFile: filePath => filePath.endsWith('.test.mjs')
})).map(relativeToFixture).sort();
const rootLevelFixtureTests = fixtureTests.filter(file => path.posix.dirname(file) === 'tests');
checks.push(assertCheck(
  'fixture creates one moved test file per planned test',
  fixtureTests.length === testMovePlan.length
));
checks.push(assertCheck(
  'R4 inventory tracks categorized test mirror state',
  inventory.targetState?.plannedTargetCount === testMovePlan.length
));
checks.push(assertCheck(
  'fixture has no root-level test files after planned move',
  rootLevelFixtureTests.length === 0,
  rootLevelFixtureTests.slice(0, 10).join(', ')
));
checks.push(assertCheck(
  'fixture creates compatibility script targets for all planned script references',
  await fixtureScriptsExist(scriptReferencePaths)
));

const syntaxFailures = [];
for (const file of fixtureTests) {
  const result = spawnSync(process.execPath, ['--check', fromFixture(file)], {
    cwd: fromRoot(),
    encoding: 'utf8'
  });
  if (result.status !== 0) syntaxFailures.push({ file, message: result.stderr || result.stdout });
}
checks.push(assertCheck(
  'fixture moved tests pass node --check',
  syntaxFailures.length === 0,
  syntaxFailures.slice(0, 5).map(item => `${item.file}: ${item.message}`).join('\n')
));

const recursiveTestResult = spawnSync(process.execPath, ['--test', 'tests/**/*.test.mjs'], {
  cwd: fixtureRoot,
  encoding: 'utf8'
});
checks.push(assertCheck(
  'node --test tests/**/*.test.mjs discovers nested fixture tests recursively',
  recursiveTestResult.status === 0,
  recursiveTestResult.stderr || recursiveTestResult.stdout
));

for (const check of checks) {
  if (!check.passed) errors.push(`R4 test move fixture check failed: ${check.name}${check.message ? ` (${check.message})` : ''}`);
}

const validationReport = {
  schemaVersion: 1,
  status: errors.length ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  phase: 'R4 test fixture move validation',
  policy: 'Validate planned R4 categorized test target paths, recursive npm test discovery and relative script rewrite targets in an ignored fixture tree only.',
  fixtureRoot: path.relative(fromRoot(), fixtureRoot).replace(/\\/g, '/'),
  sourceInventory: '.artifacts/validation/r4-test-inventory.json',
  testCount: inventory.testCount || 0,
  plannedTestMoveCount: inventory.movePlanSummary?.plannedTestMoveCount || 0,
  fixtureTestFileCount: fixtureTests.length,
  fixtureScriptReferenceFileCount: scriptReferencePaths.length,
  checks,
  errors
};
await writeJson(validationReportPath, validationReport);

if (errors.length) {
  error(`R4 test move fixture validation failed with ${errors.length} error(s).`);
  errorList(errors);
  process.exit(1);
}

info('R4 test move fixture validation passed.');
info(`Checks: ${checks.filter(check => check.passed).length}/${checks.length}.`);
info('Report: .artifacts/validation/r4-test-move-fixture.json');

async function writeFixtureTest(item) {
  const imports = item.relativeScriptReferenceRewrites
    .filter(record => ['.mjs', '.js'].includes(path.extname(record.scriptPath).toLowerCase()))
    .map((record, index) => `const module${index} = await import(${JSON.stringify(record.plannedSpecifier)});`);
  const scriptAssertions = item.scriptReferences.map((scriptPath, index) => [
    `await access(new URL(${JSON.stringify(relativeSpecifierFromTest(item.targetPath, scriptPath))}, import.meta.url));`,
    `assert.ok(true, ${JSON.stringify(`script reference ${index + 1} exists`)});`
  ]);
  const moduleAssertions = item.relativeScriptReferenceRewrites
    .filter(record => ['.mjs', '.js'].includes(path.extname(record.scriptPath).toLowerCase()))
    .map((record, index) => `assert.equal(module${index}.fixtureScriptPath, ${JSON.stringify(record.scriptPath)});`);

  const content = [
    "import test from 'node:test';",
    "import assert from 'node:assert/strict';",
    "import { access } from 'node:fs/promises';",
    ...imports,
    '',
    `test(${JSON.stringify(`R4 fixture ${item.targetPath}`)}, async () => {`,
    `  assert.equal(${JSON.stringify(item.sourcePath)}.endsWith('.test.mjs'), true);`,
    `  assert.equal(${JSON.stringify(item.targetPath)}.startsWith('tests/'), true);`,
    ...scriptAssertions.flat().map(line => `  ${line}`),
    ...moduleAssertions.map(line => `  ${line}`),
    '});',
    ''
  ].join('\n');
  await writeText(fromFixture(item.targetPath), content);
}

async function writeFixtureScript(scriptPath) {
  const extension = path.extname(scriptPath).toLowerCase();
  const content = extension === '.sh'
    ? bashScriptContent(scriptPath)
    : extension === '.py'
      ? pythonScriptContent(scriptPath)
      : nodeScriptContent(scriptPath);
  await writeText(fromFixture(scriptPath), content);
}

function nodeScriptContent(scriptPath) {
  return [
    `export const fixtureScriptPath = ${JSON.stringify(scriptPath)};`,
    ''
  ].join('\n');
}

function bashScriptContent(scriptPath) {
  return [
    '#!/usr/bin/env bash',
    'set -euo pipefail',
    `echo ${shellQuote(`fixture script ${scriptPath}`)}`,
    ''
  ].join('\n');
}

function pythonScriptContent(scriptPath) {
  return [
    '#!/usr/bin/env python3',
    `FIXTURE_SCRIPT_PATH = ${JSON.stringify(scriptPath)}`,
    ''
  ].join('\n');
}

function collectScriptReferencePaths(testMovePlan) {
  const paths = new Set();
  for (const item of testMovePlan) {
    for (const scriptPath of item.scriptReferences || []) paths.add(scriptPath);
    for (const record of item.relativeScriptReferenceRewrites || []) paths.add(record.scriptPath);
  }
  return Array.from(paths).sort();
}

async function fixtureScriptsExist(scriptPaths) {
  for (const scriptPath of scriptPaths) {
    if (!(await exists(fromFixture(scriptPath)))) return false;
  }
  return true;
}

function relativeSpecifierFromTest(testPath, scriptPath) {
  const relative = path.posix.relative(path.posix.dirname(testPath), scriptPath);
  return relative.startsWith('.') ? relative : `./${relative}`;
}

function shellQuote(value) {
  return `'${String(value).replace(/'/g, "'\\''")}'`;
}

function fromFixture(relativePath) {
  return path.join(fixtureRoot, ...relativePath.split('/'));
}

function relativeToFixture(filePath) {
  return path.relative(fixtureRoot, filePath).replace(/\\/g, '/');
}

function assertCheck(name, passed, message = '') {
  return { name, passed: Boolean(passed), message };
}

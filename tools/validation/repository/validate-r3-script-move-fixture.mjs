#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fromRoot } from '../../shared/paths.mjs';
import { readJson, writeJson } from '../../shared/json.mjs';
import { readText, writeText, walkFiles } from '../../shared/filesystem.mjs';
import { error, errorList, info } from '../../shared/logger.mjs';

const fixtureRoot = fromRoot('.artifacts', 'validation', 'r3-script-move-fixture');
const inventoryScript = fromRoot('tools', 'validation', 'repository', 'validate-r3-script-inventory.mjs');
const inventoryReportPath = fromRoot('.artifacts', 'validation', 'r3-script-inventory.json');
const validationReportPath = fromRoot('.artifacts', 'validation', 'r3-script-move-fixture.json');
const errors = [];
const checks = [];

await fs.rm(fixtureRoot, { recursive: true, force: true });

const inventoryResult = spawnSync(process.execPath, [inventoryScript], {
  cwd: fromRoot(),
  encoding: 'utf8'
});
checks.push(assertCheck(
  'R3 inventory exits successfully before fixture generation',
  inventoryResult.status === 0,
  inventoryResult.stderr || inventoryResult.stdout
));

const inventory = await readJson(inventoryReportPath, {});
const movePlan = Array.isArray(inventory.migrationMovePlan) ? inventory.migrationMovePlan : [];
checks.push(assertCheck(
  'R3 inventory report contains a complete move plan',
  inventory.status === 'passed' && movePlan.length === inventory.scriptCount
));
checks.push(assertCheck(
  'R3 move plan has no target collisions',
  inventory.movePlanSummary?.targetCollisionCount === 0
));
checks.push(assertCheck(
  'R3 inventory tracks tool mirror state',
  inventory.targetState?.plannedTargetCount === movePlan.length
));

for (const item of movePlan) {
  await writeFixtureImplementation(item);
  await writeFixtureWrapper(item);
}

const fixtureFiles = (await walkFiles(fixtureRoot, {
  includeFile: filePath => ['.mjs', '.js', '.sh', '.py'].includes(path.extname(filePath).toLowerCase())
})).map(relativeToFixture).sort();
const targetFiles = fixtureFiles.filter(file => file.startsWith('tools/'));
const wrapperFiles = fixtureFiles.filter(file => file.startsWith('scripts/'));
checks.push(assertCheck(
  'fixture creates one moved implementation per planned script',
  targetFiles.length === movePlan.length
));
checks.push(assertCheck(
  'fixture creates one compatibility wrapper per planned script',
  wrapperFiles.length === movePlan.length
));
checks.push(assertCheck(
  'all planned package commands point at tools/ paths',
  packageCommandsUseToolsPaths(inventory.packageCommandMigrationPlan || [])
));
checks.push(assertCheck(
  'all direct reference targets retain compatibility wrappers',
  directReferencesHaveWrappers(inventory.directReferencesOutsidePackage || [], wrapperFiles)
));

const nodeSyntaxFailures = [];
for (const file of fixtureFiles.filter(file => ['.mjs', '.js'].includes(path.extname(file).toLowerCase()))) {
  const result = spawnSync(process.execPath, ['--check', fromFixture(file)], {
    cwd: fromRoot(),
    encoding: 'utf8'
  });
  if (result.status !== 0) nodeSyntaxFailures.push({ file, message: result.stderr || result.stdout });
}
checks.push(assertCheck(
  'fixture Node wrappers and target modules pass node --check',
  nodeSyntaxFailures.length === 0,
  nodeSyntaxFailures.slice(0, 5).map(item => `${item.file}: ${item.message}`).join('\n')
));

const bashFiles = fixtureFiles.filter(file => path.extname(file).toLowerCase() === '.sh');
const bashProbe = spawnSync('bash', ['--version'], {
  cwd: fromRoot(),
  encoding: 'utf8'
});
if (bashProbe.status === 0) {
  const bashSyntaxFailures = [];
  for (const file of bashFiles) {
    const result = spawnSync('bash', ['-n', fromFixture(file)], {
      cwd: fromRoot(),
      encoding: 'utf8'
    });
    if (result.status !== 0) bashSyntaxFailures.push({ file, message: result.stderr || result.stdout });
  }
  checks.push(assertCheck(
    'fixture Bash wrappers pass bash -n',
    bashSyntaxFailures.length === 0,
    bashSyntaxFailures.slice(0, 5).map(item => `${item.file}: ${item.message}`).join('\n')
  ));
} else {
  checks.push(assertCheck(
    'fixture Bash wrappers are structurally valid when bash is unavailable',
    await bashWrappersAreStructurallyValid(bashFiles),
    bashProbe.error?.message || bashProbe.stderr || bashProbe.stdout
  ));
}

const pythonWrapperCount = wrapperFiles.filter(file => path.extname(file).toLowerCase() === '.py').length;
checks.push(assertCheck(
  'fixture includes the planned Python runpy wrapper',
  pythonWrapperCount === inventory.movePlanSummary?.wrappersByKind?.['python-runpy-forwarder']
));

for (const check of checks) {
  if (!check.passed) errors.push(`R3 script move fixture check failed: ${check.name}${check.message ? ` (${check.message})` : ''}`);
}

const validationReport = {
  schemaVersion: 1,
  status: errors.length ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  phase: 'R3 scripts/tools fixture move validation',
  policy: 'Validate planned R3 script move target paths, package-command rewrites and compatibility wrapper shapes in an ignored fixture tree only.',
  fixtureRoot: path.relative(fromRoot(), fixtureRoot).replace(/\\/g, '/'),
  sourceInventory: '.artifacts/validation/r3-script-inventory.json',
  scriptCount: inventory.scriptCount || 0,
  plannedImplementationMoveCount: movePlan.length,
  fixtureTargetFileCount: targetFiles.length,
  fixtureWrapperFileCount: wrapperFiles.length,
  checks,
  errors
};
await writeJson(validationReportPath, validationReport);

if (errors.length) {
  error(`R3 script move fixture validation failed with ${errors.length} error(s).`);
  errorList(errors);
  process.exit(1);
}

info('R3 script move fixture validation passed.');
info(`Checks: ${checks.filter(check => check.passed).length}/${checks.length}.`);
info('Report: .artifacts/validation/r3-script-move-fixture.json');

async function writeFixtureImplementation(item) {
  const targetPath = item.targetPath;
  const extension = path.extname(targetPath).toLowerCase();
  const content = extension === '.sh'
    ? bashImplementationContent(item)
    : extension === '.py'
      ? pythonImplementationContent(item)
      : nodeImplementationContent(item);
  await writeText(fromFixture(targetPath), content);
}

async function writeFixtureWrapper(item) {
  const sourcePath = item.sourcePath;
  const targetPath = item.targetPath;
  const extension = path.extname(sourcePath).toLowerCase();
  const content = extension === '.sh'
    ? bashWrapperContent(sourcePath, targetPath)
    : extension === '.py'
      ? pythonWrapperContent(sourcePath, targetPath)
      : nodeWrapperContent(sourcePath, targetPath);
  await writeText(fromFixture(sourcePath), content);
}

function nodeImplementationContent(item) {
  return [
    '#!/usr/bin/env node',
    `export const fixtureSourcePath = ${JSON.stringify(item.sourcePath)};`,
    `export const fixtureTargetPath = ${JSON.stringify(item.targetPath)};`,
    ''
  ].join('\n');
}

function nodeWrapperContent(sourcePath, targetPath) {
  const specifier = relativeModuleSpecifier(sourcePath, targetPath);
  return [
    '#!/usr/bin/env node',
    `export * from ${JSON.stringify(specifier)};`,
    `await import(${JSON.stringify(specifier)});`,
    ''
  ].join('\n');
}

function bashImplementationContent(item) {
  return [
    '#!/usr/bin/env bash',
    'set -euo pipefail',
    `echo ${shellQuote(`fixture target for ${item.sourcePath}`)}`,
    ''
  ].join('\n');
}

function bashWrapperContent(sourcePath, targetPath) {
  const relativeTarget = relativeModuleSpecifier(sourcePath, targetPath);
  return [
    '#!/usr/bin/env bash',
    'set -euo pipefail',
    'SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"',
    `exec bash "$SCRIPT_DIR/${relativeTarget}" "$@"`,
    ''
  ].join('\n');
}

function pythonImplementationContent(item) {
  return [
    '#!/usr/bin/env python3',
    `FIXTURE_SOURCE_PATH = ${JSON.stringify(item.sourcePath)}`,
    `FIXTURE_TARGET_PATH = ${JSON.stringify(item.targetPath)}`,
    ''
  ].join('\n');
}

function pythonWrapperContent(sourcePath, targetPath) {
  const relativeTarget = relativeModuleSpecifier(sourcePath, targetPath);
  return [
    '#!/usr/bin/env python3',
    'from pathlib import Path',
    'import runpy',
    `runpy.run_path(str(Path(__file__).resolve().parent / ${JSON.stringify(relativeTarget)}), run_name="__main__")`,
    ''
  ].join('\n');
}

function packageCommandsUseToolsPaths(packageCommandPlan) {
  return packageCommandPlan.every(item => !extractScriptReferences(item.plannedCommand).some(reference => reference.startsWith('scripts/')));
}

function directReferencesHaveWrappers(directReferences, wrapperFiles) {
  const wrappers = new Set(wrapperFiles);
  return directReferences.every(item => wrappers.has(item.scriptPath));
}

async function bashWrappersAreStructurallyValid(files) {
  for (const file of files) {
    const text = await readText(fromFixture(file));
    if (!text.startsWith('#!/usr/bin/env bash')) return false;
    if (!text.includes('set -euo pipefail')) return false;
    if (file.startsWith('scripts/') && !text.includes('exec bash "$SCRIPT_DIR/')) return false;
  }
  return true;
}

function extractScriptReferences(text) {
  const references = new Set();
  const patterns = [
    /\bscripts\/[A-Za-z0-9._/-]+\.(?:mjs|js|sh|py)\b/g,
    /\bscripts\\[A-Za-z0-9._\\-]+\.(?:mjs|js|sh|py)\b/g
  ];
  for (const pattern of patterns) {
    for (const match of String(text || '').matchAll(pattern)) {
      references.add(match[0].replace(/\\/g, '/'));
    }
  }
  return Array.from(references).sort();
}

function relativeModuleSpecifier(fromRelativeFile, toRelativeFile) {
  const relative = path.posix.relative(path.posix.dirname(fromRelativeFile), toRelativeFile);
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

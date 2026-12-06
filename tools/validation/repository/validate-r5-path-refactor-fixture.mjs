#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { PATHS, fromRoot } from '../../shared/paths.mjs';
import { readJson, writeJson } from '../../shared/json.mjs';
import { writeText } from '../../shared/filesystem.mjs';
import { error, errorList, info } from '../../shared/logger.mjs';

const fixtureRoot = fromRoot('.artifacts', 'validation', 'r5-path-refactor-fixture');
const inventoryScript = fromRoot('tools', 'validation', 'repository', 'validate-r5-path-config.mjs');
const inventoryReportPath = fromRoot('.artifacts', 'validation', 'r5-path-config.json');
const validationReportPath = fromRoot('.artifacts', 'validation', 'r5-path-refactor-fixture.json');
const errors = [];
const checks = [];

await fs.rm(fixtureRoot, { recursive: true, force: true });
await fs.mkdir(fixtureRoot, { recursive: true });

const inventoryResult = spawnSync(process.execPath, [inventoryScript], {
  cwd: fromRoot(),
  encoding: 'utf8'
});
checks.push(assertCheck(
  'R5 path inventory exits successfully before fixture generation',
  inventoryResult.status === 0,
  inventoryResult.stderr || inventoryResult.stdout
));

const inventory = await readJson(inventoryReportPath, {});
const plan = Array.isArray(inventory.pathRefactorPlan) ? inventory.pathRefactorPlan : [];
const summary = inventory.pathRefactorPlanSummary || {};
const highConfidence = plan.filter(item => item.confidence === 'high');
checks.push(assertCheck(
  'R5 inventory report contains a path refactor plan',
  inventory.status === 'passed' && plan.length >= inventory.literalState?.totalMatches
));
checks.push(assertCheck(
  'R5 path refactor plan has high-confidence central path candidates',
  highConfidence.length === summary.highConfidenceCandidateCount && highConfidence.length > 0
));
checks.push(assertCheck(
  'high-confidence candidates target known PATHS keys',
  highConfidence.every(item => item.pathKey && typeof PATHS[item.pathKey] === 'string')
));
checks.push(assertCheck(
  'fixture-local paths are excluded from high-confidence central rewrites',
  !highConfidence.some(item => item.kind === 'fixture-local-path' || /fixture|write-fixture/.test(item.file))
));

const beforePath = path.join(fixtureRoot, 'before.mjs');
const afterPath = path.join(fixtureRoot, 'after.mjs');
await writeText(beforePath, fixtureModuleContent('before'));
await writeText(afterPath, fixtureModuleContent('after'));

const beforeResult = runFixtureModule(beforePath);
const afterResult = runFixtureModule(afterPath);
checks.push(assertCheck(
  'fixture before path constructors execute',
  beforeResult.status === 0,
  beforeResult.message
));
checks.push(assertCheck(
  'fixture after PATHS constructors execute',
  afterResult.status === 0,
  afterResult.message
));
checks.push(assertCheck(
  'PATHS-based rewrites are path-equivalent to root constructors',
  beforeResult.status === 0
    && afterResult.status === 0
    && JSON.stringify(beforeResult.value) === JSON.stringify(afterResult.value),
  JSON.stringify({ before: beforeResult.value, after: afterResult.value })
));

for (const check of checks) {
  if (!check.passed) errors.push(`R5 path refactor fixture check failed: ${check.name}${check.message ? ` (${check.message})` : ''}`);
}

const validationReport = {
  schemaVersion: 1,
  status: errors.length ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  phase: 'R5 centralized path refactor fixture validation',
  policy: 'Validate representative R5 root/path constructor rewrites against tools/shared/paths.mjs in an ignored fixture tree only.',
  fixtureRoot: path.relative(fromRoot(), fixtureRoot).replace(/\\/g, '/'),
  sourceInventory: '.artifacts/validation/r5-path-config.json',
  plannedReferenceCount: summary.plannedReferenceCount || 0,
  highConfidenceCandidateCount: summary.highConfidenceCandidateCount || 0,
  mediumConfidenceCandidateCount: summary.mediumConfidenceCandidateCount || 0,
  manualReviewCount: summary.manualReviewCount || 0,
  checks,
  errors
};
await writeJson(validationReportPath, validationReport);

if (errors.length) {
  error(`R5 path refactor fixture validation failed with ${errors.length} error(s).`);
  errorList(errors);
  process.exit(1);
}

info('R5 path refactor fixture validation passed.');
info(`Checks: ${checks.filter(check => check.passed).length}/${checks.length}.`);
info('Report: .artifacts/validation/r5-path-refactor-fixture.json');

function fixtureModuleContent(mode) {
  const pathsSpecifier = relativeModuleSpecifier(fixtureRoot, fromRoot('tools', 'shared', 'paths.mjs'));
  const body = mode === 'before'
    ? [
        "const root = PATHS.root;",
        "const values = {",
        "  data: fromRoot('data', 'generated', 'institutions'),",
        "  scripts: path.join(root, 'scripts', 'stage-generated-output.sh'),",
        "  assets: path.join(root, 'assets', 'js'),",
        "  site: fromRoot('_site'),",
        "  artifacts: fromRoot('.artifacts', 'validation'),",
        "  content: fromRoot('content', 'institutions', 'schemas'),",
        "  tools: fromRoot('tools', 'validation', 'repository'),",
        "  tests: path.join(root, 'tests', 'data', 'institutions')",
        "};"
      ]
    : [
        "const values = {",
        "  data: path.join(PATHS.data, 'generated', 'institutions'),",
        "  scripts: path.join(PATHS.scripts, 'stage-generated-output.sh'),",
        "  assets: path.join(PATHS.assets, 'js'),",
        "  site: PATHS.site,",
        "  artifacts: path.join(PATHS.artifacts, 'validation'),",
        "  content: PATHS.institutionSchemas,",
        "  tools: path.join(PATHS.toolValidation, 'repository'),",
        "  tests: PATHS.testDataInstitutions",
        "};"
      ];

  return [
    "import path from 'node:path';",
    `import { PATHS, fromRoot } from ${JSON.stringify(pathsSpecifier)};`,
    ...body,
    'console.log(JSON.stringify(values));',
    ''
  ].join('\n');
}

function runFixtureModule(filePath) {
  const result = spawnSync(process.execPath, [filePath], {
    cwd: fromRoot(),
    encoding: 'utf8'
  });
  if (result.status !== 0) {
    return { status: result.status, value: null, message: result.stderr || result.stdout };
  }
  try {
    return { status: 0, value: JSON.parse(result.stdout), message: '' };
  } catch (caught) {
    return { status: 1, value: null, message: caught.message };
  }
}

function relativeModuleSpecifier(fromDirectory, toFile) {
  const relative = path.relative(fromDirectory, toFile).replace(/\\/g, '/');
  return relative.startsWith('.') ? relative : `./${relative}`;
}

function assertCheck(name, passed, message = '') {
  return { name, passed: Boolean(passed), message };
}

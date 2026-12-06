#!/usr/bin/env node
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fromRoot } from '../../shared/paths.mjs';
import { writeJson } from '../../shared/json.mjs';
import { writeText } from '../../shared/filesystem.mjs';
import { error, errorList, info } from '../../shared/logger.mjs';

const fixtureRoot = fromRoot('.artifacts', 'validation', 'r12-generated-tracking-fixture');
const validatorPath = fromRoot('tools', 'validation', 'repository', 'validate-r12-generated-tracking-inventory.mjs');
const trackedListPath = path.join(fixtureRoot, 'fixtures', 'tracked-files.txt');
const errors = [];
const checks = [];

await fs.rm(fixtureRoot, { recursive: true, force: true });
await createFixtureRepository(fixtureRoot);
await runValidatorAgainstFixture();

const validatorReportPath = path.join(fixtureRoot, '.artifacts', 'validation', 'r12-generated-tracking-inventory.json');
const report = JSON.parse(await fs.readFile(validatorReportPath, 'utf8'));

checks.push(assertCheck('fixture R12 validator status passed', report.status === 'passed'));
checks.push(assertCheck('fixture ignore policy is complete', report.ignoreState.presentCount === report.ignoreState.requiredCount));
checks.push(assertCheck('fixture package commands are complete', report.packageState.missing.length === 0));
checks.push(assertCheck('fixture tracks local artifact candidates', report.generatedTrackingState.trackedLocalArtifacts.count === 2));
checks.push(assertCheck('fixture tracks generated report candidates', report.generatedTrackingState.trackedGeneratedReports.count === 4));
checks.push(assertCheck('fixture has no tracked _site build output', report.generatedTrackingState.trackedBuildOutput.count === 0));
checks.push(assertCheck('fixture recognizes generated contract files', report.generatedTrackingState.currentGeneratedContractTracked.count === 3));
checks.push(assertCheck('fixture cleanup plan remains plan-only', report.cleanupPlan.writeMode === false && report.cleanupPlan.gitIndexChanged === false));
checks.push(assertCheck('fixture generated-output staging avoids git add -A', report.stageScriptState.gitAddAllUsages === 0));

for (const check of checks) {
  if (!check.passed) errors.push(`R12 fixture check failed: ${check.name}${check.message ? ` (${check.message})` : ''}`);
}

const fixtureReport = {
  schemaVersion: 1,
  status: errors.length ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  phase: 'R12 generated-file tracking fixture',
  policy: 'Fixture-only validation for generated-file tracking cleanup planning. It does not edit the Git index or production files.',
  fixtureRoot,
  validatorReport: validatorReportPath,
  checks,
  summary: {
    checksPassed: checks.filter(check => check.passed).length,
    checksTotal: checks.length,
    trackedFiles: report.trackedFileState.totalTrackedFiles,
    localArtifacts: report.generatedTrackingState.trackedLocalArtifacts.count,
    generatedReports: report.generatedTrackingState.trackedGeneratedReports.count,
    plannedCandidates: report.cleanupPlan.summary.plannedCandidateCount,
    warnings: report.warnings.length
  },
  errors
};

await writeJson(fromRoot('.artifacts', 'validation', 'r12-generated-tracking-fixture.json'), fixtureReport);

if (errors.length) {
  error(`R12 generated-file tracking fixture validation failed with ${errors.length} error(s).`);
  errorList(errors);
  process.exit(1);
}

info('R12 generated-file tracking fixture validation passed.');
info(`Fixture checks: ${fixtureReport.summary.checksPassed}/${fixtureReport.summary.checksTotal}; local artifacts: ${fixtureReport.summary.localArtifacts}; generated reports: ${fixtureReport.summary.generatedReports}.`);
info('Report: .artifacts/validation/r12-generated-tracking-fixture.json');

async function createFixtureRepository(root) {
  await writeFixturePackage(root);
  await writeFixtureIgnore(root);
  await writeFixtureScripts(root);
  await writeFixtureTrackedList(root);
}

async function writeFixturePackage(root) {
  await writeJson(path.join(root, 'package.json'), {
    name: 'r12-generated-tracking-fixture',
    private: true,
    type: 'module',
    scripts: {
      'repo:r12': 'node tools/validation/repository/validate-r12-generated-tracking-inventory.mjs',
      'repo:r11': 'node tools/validation/repository/validate-r11-asset-optimization-inventory.mjs',
      'repo:surface': 'node tools/validation/repository/capture-public-surface.mjs',
      'generated:idempotence': 'bash scripts/check-generated-output-idempotence.sh',
      'generated:assert-clean': 'bash scripts/assert-generated-output-clean.sh',
      validate: 'npm run repo:r12'
    }
  });
}

async function writeFixtureIgnore(root) {
  await writeText(path.join(root, '.gitignore'), [
    '_site/',
    '.artifacts/',
    '.codex-qa/',
    '.deployment/',
    'tmp/',
    'coverage/',
    'reports/generated/',
    '*.trace.json',
    'data/generated/institutions/universities.json',
    'data/**/*audit*.json',
    'data/**/coverage-report.json',
    'data/**/migration-report.json',
    'data/**/migration-conflicts.json'
  ].join('\n') + '\n');
}

async function writeFixtureScripts(root) {
  await writeText(path.join(root, 'scripts', 'stage-generated-output.sh'), [
    '#!/usr/bin/env bash',
    'set -euo pipefail',
    'required_files=(',
    '  "data/generated/institutions/search-index.json"',
    '  "data/generated/institutions/coverage-report.json"',
    '  ".seo/seo-manifest.json"',
    ')',
    'git add -- "data/generated/institutions/search-index.json"'
  ].join('\n') + '\n');
  await writeText(path.join(root, 'scripts', 'assert-generated-output-clean.sh'), '#!/usr/bin/env bash\n');
  await writeText(path.join(root, 'scripts', 'check-generated-output-idempotence.sh'), '#!/usr/bin/env bash\n');
}

async function writeFixtureTrackedList(root) {
  await writeText(trackedListPath, [
    'package.json',
    '.gitignore',
    '.codex-qa/login.png',
    '.deployment/redeploy.txt',
    '.seo/seo-manifest.json',
    'data/generated/institutions/search-index.json',
    'data/generated/institutions/coverage-report.json',
    'data/national-official-page-enrichment-pack-1-audit.json',
    'data/staging/institutions/migration-report.json',
    'src/pages/README.md'
  ].join('\n') + '\n');
}

async function runValidatorAgainstFixture() {
  const result = await runNode([validatorPath], {
    ...process.env,
    SCHOLYN_R12_ROOT: fixtureRoot,
    SCHOLYN_R12_TRACKED_FILE_LIST: trackedListPath
  });
  if (result.code !== 0) {
    errors.push(`R12 validator exited ${result.code}: ${result.stderr || result.stdout}`);
  }
}

function runNode(args, env) {
  return new Promise(resolve => {
    const child = spawn(process.execPath, args, {
      cwd: fromRoot(),
      env,
      windowsHide: true
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', chunk => {
      stdout += chunk.toString();
    });
    child.stderr.on('data', chunk => {
      stderr += chunk.toString();
    });
    child.on('close', code => resolve({ code, stdout, stderr }));
  });
}

function assertCheck(name, passed, message = '') {
  return { name, passed: Boolean(passed), message };
}

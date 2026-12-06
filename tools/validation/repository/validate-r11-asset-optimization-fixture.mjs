#!/usr/bin/env node
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fromRoot } from '../../shared/paths.mjs';
import { writeJson } from '../../shared/json.mjs';
import { writeText } from '../../shared/filesystem.mjs';
import { error, errorList, info } from '../../shared/logger.mjs';

const fixtureRoot = fromRoot('.artifacts', 'validation', 'r11-asset-optimization-fixture');
const validatorPath = fromRoot('tools', 'validation', 'repository', 'validate-r11-asset-optimization-inventory.mjs');
const errors = [];
const checks = [];

await fs.rm(fixtureRoot, { recursive: true, force: true });
await createFixtureRepository(fixtureRoot);
await runValidatorAgainstFixture();

const validatorReportPath = path.join(fixtureRoot, '.artifacts', 'validation', 'r11-asset-optimization-inventory.json');
const report = JSON.parse(await fs.readFile(validatorReportPath, 'utf8'));

checks.push(assertCheck('fixture R11 validator status passed', report.status === 'passed'));
checks.push(assertCheck('fixture public asset scaffold is complete', report.scaffoldState.present === report.scaffoldState.total));
checks.push(assertCheck('fixture static assets inventoried', report.assetState.files.length >= 6));
checks.push(assertCheck('fixture source asset set excludes public target copies', report.assetState.sourceFileCount >= 6));
checks.push(assertCheck('fixture active references are present and valid', report.referenceState.activeReferenceCount > 0 && report.referenceState.missingActiveReferences.length === 0));
checks.push(assertCheck('fixture tmp missing references stay warnings', report.referenceState.tmpMissingReferences.length === 1));
checks.push(assertCheck('fixture oversized image warning is detected', report.assetState.imageWarningThresholdFiles.length === 1));
checks.push(assertCheck('fixture optimization plan remains plan-only', report.optimizationPlan.writeMode === false && report.optimizationPlan.productionFilesMoved === false && report.optimizationPlan.assetReferencesRewritten === false));
checks.push(assertCheck('fixture public target copy state is tracked', report.targetState.plannedTargetCount === report.optimizationPlan.summary.plannedTargetCount));
checks.push(assertCheck('fixture public targets cover image, icon, font and manifest lanes', hasTargetLane(report, 'public/images/careers') && hasTargetLane(report, 'public/icons') && hasTargetLane(report, 'public/fonts') && hasTargetLane(report, 'public/manifest')));
checks.push(assertCheck('fixture target paths have no collisions', report.optimizationPlan.summary.targetCollisionCount === 0));

for (const check of checks) {
  if (!check.passed) errors.push(`R11 fixture check failed: ${check.name}${check.message ? ` (${check.message})` : ''}`);
}

const fixtureReport = {
  schemaVersion: 1,
  status: errors.length ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  phase: 'R11 asset optimization fixture',
  policy: 'Fixture-only validation for static asset optimization planning. It does not write, move or optimize production assets.',
  fixtureRoot,
  validatorReport: validatorReportPath,
  checks,
  summary: {
    checksPassed: checks.filter(check => check.passed).length,
    checksTotal: checks.length,
    staticAssets: report.assetState.files.length,
    plannedTargets: report.optimizationPlan.summary.plannedTargetCount,
    activeReferences: report.referenceState.activeReferenceCount,
    warnings: report.warnings.length
  },
  errors
};

await writeJson(fromRoot('.artifacts', 'validation', 'r11-asset-optimization-fixture.json'), fixtureReport);

if (errors.length) {
  error(`R11 asset optimization fixture validation failed with ${errors.length} error(s).`);
  errorList(errors);
  process.exit(1);
}

info('R11 asset optimization fixture validation passed.');
info(`Fixture checks: ${fixtureReport.summary.checksPassed}/${fixtureReport.summary.checksTotal}; static assets: ${fixtureReport.summary.staticAssets}; planned targets: ${fixtureReport.summary.plannedTargets}.`);
info('Report: .artifacts/validation/r11-asset-optimization-fixture.json');

async function createFixtureRepository(root) {
  await writeFixturePackage(root);
  await writeFixtureScaffold(root);
  await writeFixtureAssets(root);
  await writeFixtureSource(root);
}

async function writeFixturePackage(root) {
  await writeJson(path.join(root, 'package.json'), {
    name: 'r11-asset-optimization-fixture',
    private: true,
    type: 'module',
    scripts: {
      'repo:r11': 'node tools/validation/repository/validate-r11-asset-optimization-inventory.mjs',
      'repo:r10': 'node tools/validation/repository/validate-r10-modularization-inventory.mjs',
      'repo:architecture': 'node tools/validation/repository/validate-repository-architecture.mjs',
      'site:syntax': 'node scripts/validate-js-syntax.mjs',
      validate: 'npm run repo:architecture && npm run site:syntax'
    }
  });
}

async function writeFixtureScaffold(root) {
  const readmes = [
    'public/README.md',
    'public/images/README.md',
    'public/images/brand/README.md',
    'public/images/careers/README.md',
    'public/images/institutions/README.md',
    'public/images/study-abroad/README.md',
    'public/icons/README.md',
    'public/fonts/README.md',
    'public/favicon/README.md',
    'public/manifest/README.md'
  ];
  for (const file of readmes) {
    await writeText(path.join(root, file), '# Fixture\n');
  }
}

async function writeFixtureAssets(root) {
  await writeText(path.join(root, 'assets', 'images', 'logo.png'), 'fixture-logo');
  await writeText(path.join(root, 'assets', 'images', 'careers', 'doctor.jpg'), 'x'.repeat(520000));
  await writeText(path.join(root, 'assets', 'icons', 'google.svg'), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"></svg>\n');
  await writeText(path.join(root, 'assets', 'fonts', 'inter.woff2'), 'fixture-font');
  await writeText(path.join(root, 'favicon.ico'), 'fixture-favicon');
  await writeJson(path.join(root, 'site.webmanifest'), {
    name: 'Fixture',
    icons: [{ src: '/assets/images/logo.png', sizes: '512x512', type: 'image/png' }]
  });
}

async function writeFixtureSource(root) {
  await writeText(path.join(root, 'index.html'), [
    '<!doctype html>',
    '<link rel="manifest" href="/site.webmanifest">',
    '<link rel="icon" href="/favicon.ico">',
    '<img src="/assets/images/logo.png" alt="Logo">',
    '<img src="assets/images/careers/doctor.jpg" alt="Career">',
    '<img src="assets/icons/google.svg" alt="Google">'
  ].join('\n'));
  await writeText(path.join(root, 'assets', 'css', 'app.css'), '.brand{background:url("../images/logo.png") center/contain no-repeat}\n');
  await writeText(path.join(root, 'tmp', 'captured.html'), '<img src="/assets/images/missing-captured.png" alt="">\n');
}

async function runValidatorAgainstFixture() {
  const result = await runNode([validatorPath], {
    ...process.env,
    SCHOLYN_R11_ROOT: fixtureRoot
  });
  if (result.code !== 0) {
    errors.push(`R11 validator exited ${result.code}: ${result.stderr || result.stdout}`);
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

function hasTargetLane(report, lane) {
  return Boolean(report.optimizationPlan.summary.byTargetLane[lane]);
}

function assertCheck(name, passed, message = '') {
  return { name, passed: Boolean(passed), message };
}

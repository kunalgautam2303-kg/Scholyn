#!/usr/bin/env node
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fromRoot } from '../../shared/paths.mjs';
import { writeJson } from '../../shared/json.mjs';
import { writeText } from '../../shared/filesystem.mjs';
import { error, errorList, info } from '../../shared/logger.mjs';

const fixtureRoot = fromRoot('.artifacts', 'validation', 'r14-merge-readiness-fixture');
const validatorPath = fromRoot('tools', 'validation', 'repository', 'validate-r14-merge-readiness.mjs');
const gitStatePath = path.join(fixtureRoot, 'fixtures', 'git-state.json');
const errors = [];
const checks = [];

await fs.rm(fixtureRoot, { recursive: true, force: true });
await createFixtureRepository(fixtureRoot);
await runValidatorAgainstFixture();

const validatorReportPath = path.join(fixtureRoot, '.artifacts', 'validation', 'r14-merge-readiness.json');
const report = JSON.parse(await fs.readFile(validatorReportPath, 'utf8'));

checks.push(assertCheck('fixture R14 validator status passed', report.status === 'passed'));
checks.push(assertCheck('fixture required reports all passed', report.reportState.passedReports.length === report.reportState.totalRequiredReports));
checks.push(assertCheck('fixture source parity comparison is matched', report.parityState.sourceComparisonMatched));
checks.push(assertCheck('fixture site parity comparison is intentionally missing', report.parityState.siteComparisonMatched === false));
checks.push(assertCheck('fixture merge readiness is false while blockers remain', report.mergeReadiness.ready === false && report.mergeReadiness.blockers.length > 0));
checks.push(assertCheck('fixture detects dirty worktree blocker', report.gitState.clean === false));
checks.push(assertCheck('fixture detects missing owner approvals', report.approvalState.allApproved === false));
checks.push(assertCheck('fixture detects plan-only phase blockers', report.phaseCompletionState.planOnlyBlockerCount > 0));
checks.push(assertCheck('fixture performs no GitHub writes', report.compatibilityPolicy.githubWritesPerformedByThisGuard === false && report.compatibilityPolicy.prCreatedByThisGuard === false));

for (const check of checks) {
  if (!check.passed) errors.push(`R14 fixture check failed: ${check.name}${check.message ? ` (${check.message})` : ''}`);
}

const fixtureReport = {
  schemaVersion: 1,
  status: errors.length ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  phase: 'R14 merge readiness fixture',
  policy: 'Fixture-only validation for merge/parity readiness auditing. It does not stage, push, create a PR or merge.',
  fixtureRoot,
  validatorReport: validatorReportPath,
  checks,
  summary: {
    checksPassed: checks.filter(check => check.passed).length,
    checksTotal: checks.length,
    requiredReports: report.reportState.totalRequiredReports,
    mergeReady: report.mergeReadiness.ready,
    blockers: report.mergeReadiness.blockerCount,
    warnings: report.warnings.length
  },
  errors
};

await writeJson(fromRoot('.artifacts', 'validation', 'r14-merge-readiness-fixture.json'), fixtureReport);

if (errors.length) {
  error(`R14 merge readiness fixture validation failed with ${errors.length} error(s).`);
  errorList(errors);
  process.exit(1);
}

info('R14 merge readiness fixture validation passed.');
info(`Fixture checks: ${fixtureReport.summary.checksPassed}/${fixtureReport.summary.checksTotal}; merge ready: ${fixtureReport.summary.mergeReady ? 'yes' : 'no'}; blockers: ${fixtureReport.summary.blockers}.`);
info('Report: .artifacts/validation/r14-merge-readiness-fixture.json');

async function createFixtureRepository(root) {
  await writeFixturePackage(root);
  await writeFixtureReports(root);
  await writeFixtureGitState(root);
}

async function writeFixturePackage(root) {
  await writeJson(path.join(root, 'package.json'), {
    name: 'r14-merge-readiness-fixture',
    private: true,
    type: 'module',
    scripts: {
      'repo:r14': 'node tools/validation/repository/validate-r14-merge-readiness.mjs',
      'repo:r13': 'node tools/validation/repository/validate-r13-governance-inventory.mjs',
      'repo:r12': 'node tools/validation/repository/validate-r12-generated-tracking-inventory.mjs',
      'repo:surface': 'node tools/validation/repository/capture-public-surface.mjs',
      'repo:architecture': 'node tools/validation/repository/validate-repository-architecture.mjs',
      'site:syntax': 'node scripts/validate-js-syntax.mjs',
      'site:validate': 'node scripts/validate-site.mjs',
      validate: 'npm run repo:architecture && npm run site:syntax',
      'production:build': 'npm run build',
      'generated:idempotence': 'bash scripts/check-generated-output-idempotence.sh',
      'generated:assert-clean': 'bash scripts/assert-generated-output-clean.sh'
    }
  });
}

async function writeFixtureReports(root) {
  const reports = [
    'repository-architecture.json',
    'public-surface.json',
    'public-surface-site.json',
    'r2-documentation-artifacts.json',
    'r3-script-inventory.json',
    'r3-tool-mirror-copy.json',
    'r3-script-move-fixture.json',
    'r4-test-inventory.json',
    'r4-test-mirror-copy.json',
    'r4-test-move-fixture.json',
    'r5-path-config.json',
    'r5-path-refactor-fixture.json',
    'r6-institution-architecture.json',
    'r7-institution-directory-plan.json',
    'r7-institution-directory-write-fixture.json',
    'r7-institution-content.json',
    'r7-institution-details-plan.json',
    'r7-institution-details-write-fixture.json',
    'r8-domain-data-architecture.json',
    'r8-domain-data-fixture.json',
    'r9-application-code-inventory.json',
    'r9-source-mirror-copy.json',
    'r9-application-code-fixture.json',
    'r10-modularization-inventory.json',
    'r10-modularization-fixture.json',
    'r11-asset-optimization-inventory.json',
    'r11-public-asset-copy.json',
    'r11-asset-optimization-fixture.json',
    'r12-generated-tracking-inventory.json',
    'r12-generated-tracking-fixture.json',
    'r13-governance-inventory.json',
    'r13-governance-fixture.json'
  ];

  for (const file of reports) {
    const body = {
      schemaVersion: 1,
      status: 'passed',
      generatedAt: new Date().toISOString(),
      phase: file.replace(/\.json$/, '')
    };
    if (file === 'public-surface.json') body.comparison = { status: 'matched' };
    if (file === 'r3-script-inventory.json') body.movePlanSummary = { plannedImplementationMoveCount: 2 };
    if (file === 'r4-test-inventory.json') body.movePlanSummary = { plannedTestMoveCount: 1 };
    if (file === 'r8-domain-data-architecture.json') body.migrationPlan = { summary: { plannedTargetCount: 3 } };
    if (file === 'r9-application-code-inventory.json') body.migrationPlan = { productionFilesMoved: false };
    if (file === 'r10-modularization-inventory.json') body.modularizationPlan = { productionFilesMoved: false };
    if (file === 'r11-asset-optimization-inventory.json') body.optimizationPlan = { productionFilesMoved: false };
    if (file === 'r12-generated-tracking-inventory.json') body.cleanupPlan = { gitIndexChanged: false };
    if (file === 'r13-governance-inventory.json') body.governancePlan = { workflowFilesChanged: false };
    await writeJson(path.join(root, '.artifacts', 'validation', file), body);
  }
}

async function writeFixtureGitState(root) {
  await writeJson(gitStatePath, {
    branch: 'refactor/repository-architecture',
    upstream: '',
    remote: 'https://github.com/fixture/CareerGuide.git',
    stagedFiles: [],
    unstagedFiles: ['package.json'],
    untrackedFiles: ['tools/validation/repository/validate-r14-merge-readiness.mjs'],
    porcelain: [' M package.json', '?? tools/validation/repository/validate-r14-merge-readiness.mjs']
  });
}

async function runValidatorAgainstFixture() {
  const result = await runNode([validatorPath], {
    ...process.env,
    SCHOLYN_R14_ROOT: fixtureRoot,
    SCHOLYN_R14_GIT_STATE_FILE: gitStatePath
  });
  if (result.code !== 0) {
    errors.push(`R14 validator exited ${result.code}: ${result.stderr || result.stdout}`);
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

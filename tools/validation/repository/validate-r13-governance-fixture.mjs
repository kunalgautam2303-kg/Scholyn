#!/usr/bin/env node
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fromRoot } from '../../shared/paths.mjs';
import { writeJson } from '../../shared/json.mjs';
import { writeText } from '../../shared/filesystem.mjs';
import { error, errorList, info } from '../../shared/logger.mjs';

const fixtureRoot = fromRoot('.artifacts', 'validation', 'r13-governance-fixture');
const validatorPath = fromRoot('tools', 'validation', 'repository', 'validate-r13-governance-inventory.mjs');
const errors = [];
const checks = [];

await fs.rm(fixtureRoot, { recursive: true, force: true });
await createFixtureRepository(fixtureRoot);
await runValidatorAgainstFixture();

const validatorReportPath = path.join(fixtureRoot, '.artifacts', 'validation', 'r13-governance-inventory.json');
const report = JSON.parse(await fs.readFile(validatorReportPath, 'utf8'));

checks.push(assertCheck('fixture R13 validator status passed', report.status === 'passed'));
checks.push(assertCheck('fixture governance files are complete', report.governanceState.present.length === report.governanceState.required.length));
checks.push(assertCheck('fixture workflow lanes are fully covered', report.coverageState.coveredLanes.length === report.coverageState.targetLanes.length));
checks.push(assertCheck('fixture workflow surface is inventoried', report.workflowState.workflowCount === 5));
checks.push(assertCheck('fixture detects write-permission workflow', report.workflowState.workflowWritePermissionFiles.length === 1));
checks.push(assertCheck('fixture detects generated push workflow', report.workflowState.gitPushFiles.length === 1));
checks.push(assertCheck('fixture CODEOWNERS has owner entries', report.governanceState.codeownersState.ownerEntries.length > 0));
checks.push(assertCheck('fixture PR template covers migration parity', report.governanceState.pullRequestTemplateState.mentionsGeneratedParity));
checks.push(assertCheck('fixture governance plan remains plan-only', report.governancePlan.writeMode === false && report.governancePlan.workflowFilesChanged === false));

for (const check of checks) {
  if (!check.passed) errors.push(`R13 fixture check failed: ${check.name}${check.message ? ` (${check.message})` : ''}`);
}

const fixtureReport = {
  schemaVersion: 1,
  status: errors.length ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  phase: 'R13 governance fixture',
  policy: 'Fixture-only validation for CI and repository governance inventory. It does not write workflow behavior or publish GitHub changes.',
  fixtureRoot,
  validatorReport: validatorReportPath,
  checks,
  summary: {
    checksPassed: checks.filter(check => check.passed).length,
    checksTotal: checks.length,
    workflowFiles: report.workflowState.workflowCount,
    coveredWorkflowLanes: report.coverageState.coveredLanes.length,
    governanceFiles: report.governanceState.present.length,
    warnings: report.warnings.length
  },
  errors
};

await writeJson(fromRoot('.artifacts', 'validation', 'r13-governance-fixture.json'), fixtureReport);

if (errors.length) {
  error(`R13 governance fixture validation failed with ${errors.length} error(s).`);
  errorList(errors);
  process.exit(1);
}

info('R13 governance fixture validation passed.');
info(`Fixture checks: ${fixtureReport.summary.checksPassed}/${fixtureReport.summary.checksTotal}; workflows: ${fixtureReport.summary.workflowFiles}; lanes: ${fixtureReport.summary.coveredWorkflowLanes}.`);
info('Report: .artifacts/validation/r13-governance-fixture.json');

async function createFixtureRepository(root) {
  await writeFixturePackage(root);
  await writeFixtureGovernance(root);
  await writeFixtureWorkflows(root);
}

async function writeFixturePackage(root) {
  await writeJson(path.join(root, 'package.json'), {
    name: 'r13-governance-fixture',
    private: true,
    type: 'module',
    scripts: {
      'repo:r13': 'node tools/validation/repository/validate-r13-governance-inventory.mjs',
      'repo:r12': 'node tools/validation/repository/validate-r12-generated-tracking-inventory.mjs',
      'repo:architecture': 'node tools/validation/repository/validate-repository-architecture.mjs',
      'repo:surface': 'node tools/validation/repository/capture-public-surface.mjs',
      'site:syntax': 'node scripts/validate-js-syntax.mjs',
      validate: 'npm run repo:architecture && npm run site:syntax'
    }
  });
}

async function writeFixtureGovernance(root) {
  await writeText(path.join(root, '.github', 'PULL_REQUEST_TEMPLATE.md'), [
    '# Pull Request',
    '- [ ] `npm run repo:architecture`',
    '- [ ] Public URLs and Firebase behavior unchanged',
    '- [ ] generated-output parity or repo:surface comparison captured',
    '- [ ] Owner approval listed for staging, push or PR'
  ].join('\n') + '\n');
  await writeText(path.join(root, '.github', 'CODEOWNERS'), [
    '* @fixture-owner',
    '/.github/ @fixture-owner',
    '/content/ @fixture-owner'
  ].join('\n') + '\n');
  await writeText(path.join(root, '.github', 'ISSUE_TEMPLATE', 'config.yml'), 'blank_issues_enabled: true\n');
  await writeIssueTemplate(root, 'bug_report.md', 'Bug report', 'bug');
  await writeIssueTemplate(root, 'data_quality.md', 'Data quality', 'data-quality');
  await writeIssueTemplate(root, 'repository_migration.md', 'Repository migration', 'repository-migration');
}

async function writeIssueTemplate(root, file, name, label) {
  await writeText(path.join(root, '.github', 'ISSUE_TEMPLATE', file), [
    '---',
    `name: ${name}`,
    'about: Fixture',
    'title: "[Fixture]: "',
    `labels: ${label}`,
    'assignees: fixture-owner',
    '---',
    '',
    'Fixture body.'
  ].join('\n') + '\n');
}

async function writeFixtureWorkflows(root) {
  await writeWorkflow(root, 'pr-quality.yml', [
    'name: PR Quality',
    'on:',
    '  pull_request:',
    'permissions:',
    '  contents: read',
    'concurrency:',
    '  group: pr-quality-${{ github.event.pull_request.number }}',
    'jobs:',
    '  validate:',
    '    runs-on: ubuntu-latest',
    '    steps:',
    '      - uses: actions/checkout@v4',
    '      - uses: actions/setup-node@v4',
    '        with:',
    '          node-version: 20',
    '      - run: npm run validate'
  ]);
  await writeWorkflow(root, 'seo-validation.yml', [
    'name: SEO Validation',
    'on:',
    '  pull_request:',
    'permissions:',
    '  contents: read',
    'concurrency:',
    '  group: seo-${{ github.ref }}',
    'jobs:',
    '  seo:',
    '    runs-on: ubuntu-latest',
    '    steps:',
    '      - uses: actions/checkout@v4',
    '      - run: npm run seo:validate'
  ]);
  await writeWorkflow(root, 'firebase-preview.yml', [
    'name: Firebase Preview',
    'on:',
    '  pull_request:',
    'permissions:',
    '  contents: read',
    '  pull-requests: write',
    'concurrency:',
    '  group: firebase-preview-${{ github.event.pull_request.number }}',
    'jobs:',
    '  preview:',
    '    runs-on: ubuntu-latest',
    '    steps:',
    '      - uses: actions/checkout@v4',
    '      - run: npm run production:build',
    '      - uses: FirebaseExtended/action-hosting-deploy@v0',
    '        with:',
    '          firebaseServiceAccount: ${{ secrets.FIREBASE_SERVICE_ACCOUNT }}'
  ]);
  await writeWorkflow(root, 'firebase-production.yml', [
    'name: Firebase Production',
    'on:',
    '  push:',
    '    branches: [main]',
    'permissions:',
    '  contents: read',
    'concurrency:',
    '  group: firebase-production',
    'jobs:',
    '  deploy:',
    '    runs-on: ubuntu-latest',
    '    steps:',
    '      - uses: actions/checkout@v4',
    '      - run: npm run production:build',
    '      - run: npx firebase-tools deploy --only firestore:rules',
    '      - uses: FirebaseExtended/action-hosting-deploy@v0'
  ]);
  await writeWorkflow(root, 'sync-generated-output-pr.yml', [
    'name: Generated Output Sync',
    'on:',
    '  pull_request:',
    'permissions:',
    '  contents: write',
    'concurrency:',
    '  group: generated-output-${{ github.event.pull_request.number }}',
    'jobs:',
    '  sync:',
    '    runs-on: ubuntu-latest',
    '    steps:',
    '      - uses: actions/checkout@v4',
    '      - run: npm run build',
    '      - run: |',
    '          git commit -m "sync"',
    '          git push origin HEAD:${{ github.head_ref }}',
    '      - run: curl https://scholyn.in/deployment-manifest.json'
  ]);
}

async function writeWorkflow(root, file, lines) {
  await writeText(path.join(root, '.github', 'workflows', file), lines.join('\n') + '\n');
}

async function runValidatorAgainstFixture() {
  const result = await runNode([validatorPath], {
    ...process.env,
    SCHOLYN_R13_ROOT: fixtureRoot
  });
  if (result.code !== 0) {
    errors.push(`R13 validator exited ${result.code}: ${result.stderr || result.stdout}`);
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

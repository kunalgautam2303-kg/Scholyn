#!/usr/bin/env node
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fromRoot } from '../../shared/paths.mjs';
import { writeJson } from '../../shared/json.mjs';
import { writeText } from '../../shared/filesystem.mjs';
import { error, errorList, info } from '../../shared/logger.mjs';

const fixtureRoot = fromRoot('.artifacts', 'validation', 'r10-modularization-fixture');
const validatorPath = fromRoot('tools', 'validation', 'repository', 'validate-r10-modularization-inventory.mjs');
const errors = [];
const checks = [];

await fs.rm(fixtureRoot, { recursive: true, force: true });
await createFixtureRepository(fixtureRoot);
await runValidatorAgainstFixture();

const validatorReportPath = path.join(fixtureRoot, '.artifacts', 'validation', 'r10-modularization-inventory.json');
const report = JSON.parse(await fs.readFile(validatorReportPath, 'utf8'));

checks.push(assertCheck('fixture R10 validator status passed', report.status === 'passed'));
checks.push(assertCheck('fixture modularization scaffold is complete', report.scaffoldState.present === report.scaffoldState.total));
checks.push(assertCheck('fixture JS and CSS assets inventoried', report.jsState.files.length === 3 && report.cssState.files.length === 3));
checks.push(assertCheck('fixture detects high-priority JS split', report.jsState.byPriority.high === 1));
checks.push(assertCheck('fixture detects dense CSS normalization candidate', report.cssState.denseOrMinifiedFiles.length === 1));
checks.push(assertCheck('fixture detects component candidates', report.componentState.componentCandidates.length > 0));
checks.push(assertCheck('fixture modularization plan remains plan-only', report.modularizationPlan.writeMode === false && report.modularizationPlan.productionFilesMoved === false));
checks.push(assertCheck('fixture planned modules cover JS and CSS', report.modularizationPlan.summary.bySourceKind.javascript > 0 && report.modularizationPlan.summary.bySourceKind.css > 0));
checks.push(assertCheck('fixture target paths have no collisions', report.modularizationPlan.summary.targetCollisionCount === 0));

for (const check of checks) {
  if (!check.passed) errors.push(`R10 fixture check failed: ${check.name}${check.message ? ` (${check.message})` : ''}`);
}

const fixtureReport = {
  schemaVersion: 1,
  status: errors.length ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  phase: 'R10 modularization fixture',
  policy: 'Fixture-only validation for JS/CSS/component modularization planning. It does not write or move production assets.',
  fixtureRoot,
  validatorReport: validatorReportPath,
  checks,
  summary: {
    checksPassed: checks.filter(check => check.passed).length,
    checksTotal: checks.length,
    jsFiles: report.jsState.files.length,
    cssFiles: report.cssState.files.length,
    plannedModules: report.modularizationPlan.summary.plannedModuleCount,
    warnings: report.warnings.length
  },
  errors
};

await writeJson(fromRoot('.artifacts', 'validation', 'r10-modularization-fixture.json'), fixtureReport);

if (errors.length) {
  error(`R10 modularization fixture validation failed with ${errors.length} error(s).`);
  errorList(errors);
  process.exit(1);
}

info('R10 modularization fixture validation passed.');
info(`Fixture checks: ${fixtureReport.summary.checksPassed}/${fixtureReport.summary.checksTotal}; JS: ${fixtureReport.summary.jsFiles}; CSS: ${fixtureReport.summary.cssFiles}; planned modules: ${fixtureReport.summary.plannedModules}.`);
info('Report: .artifacts/validation/r10-modularization-fixture.json');

async function createFixtureRepository(root) {
  await writeFixturePackage(root);
  await writeFixtureScaffold(root);
  await writeFixtureAssets(root);
}

async function writeFixturePackage(root) {
  await writeJson(path.join(root, 'package.json'), {
    name: 'r10-modularization-fixture',
    private: true,
    type: 'module',
    scripts: {
      'site:syntax': 'node scripts/validate-js-syntax.mjs',
      'repo:r9': 'node tools/validation/repository/validate-r9-application-code-inventory.mjs',
      'repo:architecture': 'node tools/validation/repository/validate-repository-architecture.mjs',
      validate: 'npm run site:syntax && npm run repo:architecture'
    }
  });
}

async function writeFixtureScaffold(root) {
  const readmes = [
    'src/components/layout/README.md',
    'src/components/navigation/README.md',
    'src/components/cards/README.md',
    'src/components/cards/career-card/README.md',
    'src/components/cards/exam-card/README.md',
    'src/components/cards/institution-card/README.md',
    'src/components/search/README.md',
    'src/components/filters/README.md',
    'src/components/forms/README.md',
    'src/components/tables/README.md',
    'src/components/modals/README.md',
    'src/components/pagination/README.md',
    'src/features/authentication/README.md',
    'src/features/assessment/README.md',
    'src/features/career-planner/README.md',
    'src/features/comparisons/README.md',
    'src/features/recommendations/README.md',
    'src/features/institution-search/README.md',
    'src/features/school-membership/README.md',
    'src/features/analytics/README.md',
    'src/styles/tokens/README.md',
    'src/styles/base/README.md',
    'src/styles/components/README.md',
    'src/styles/pages/README.md',
    'src/styles/dashboards/README.md'
  ];
  for (const file of readmes) {
    await writeText(path.join(root, file), '# Fixture\n');
  }
}

async function writeFixtureAssets(root) {
  const bigFunctionBlock = Array.from({ length: 130 }, (_, index) => {
    return `function renderDashboard${index}(){ const el = document.querySelector('#fixture-${index}'); if (el) el.addEventListener('click', () => window.fixtureState = ${index}); }`;
  }).join('\n');
  await writeText(path.join(root, 'assets/js/dashboard-suite.js'), `${bigFunctionBlock}\nwindow.dashboardSuite = { start(){ renderDashboard0(); } };\n`);
  await writeText(path.join(root, 'assets/js/auth.js'), `function login(){ window.firebaseAuth = true; localStorage.setItem('fixture','yes'); }\n`);
  await writeText(path.join(root, 'assets/js/public-seo.js'), `export function hydrate(){ return true; }\n`);

  const denseSelectors = Array.from({ length: 60 }, (_, index) => `.fixture-card-${index}{display:block}`).join('');
  await writeText(path.join(root, 'assets/css/career-library.css'), denseSelectors);
  await writeText(path.join(root, 'assets/css/variables.css'), ':root{--brand-blue:#2563eb;--space-1:4px;}\n');
  await writeText(path.join(root, 'assets/css/dashboard-suite.css'), '.dashboard-card{display:grid}.dashboard-panel{padding:1rem}.dashboard-card .dashboard-button{border:0}\n');
}

async function runValidatorAgainstFixture() {
  const result = await runNode([validatorPath], {
    ...process.env,
    SCHOLYN_R10_ROOT: fixtureRoot
  });
  if (result.code !== 0) {
    errors.push(`R10 validator exited ${result.code}: ${result.stderr || result.stdout}`);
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

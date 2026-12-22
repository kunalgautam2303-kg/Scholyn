#!/usr/bin/env node
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fromRoot } from '../../shared/paths.mjs';
import { writeJson } from '../../shared/json.mjs';
import { writeText } from '../../shared/filesystem.mjs';
import { error, errorList, info } from '../../shared/logger.mjs';
import { RETAINED_APPLICATION_MIRRORS } from '../../shared/application-mirror-policy.mjs';

const fixtureRoot = fromRoot('.artifacts', 'validation', 'r9-application-code-fixture');
const validatorPath = fromRoot('tools', 'validation', 'repository', 'validate-r9-application-code-inventory.mjs');
const errors = [];
const checks = [];

await fs.rm(fixtureRoot, { recursive: true, force: true });
await createFixtureRepository(fixtureRoot);
await runValidatorAgainstFixture();

const validatorReportPath = path.join(fixtureRoot, '.artifacts', 'validation', 'r9-application-code-inventory.json');
const report = JSON.parse(await fs.readFile(validatorReportPath, 'utf8'));
const retired = path.join(fixtureRoot, 'src/pages/institutions/detail/universities/retired-example/index.source.html');
await writeText(retired, '<!doctype html><title>Retired copy</title>');
const negative = await runNode([validatorPath], { ...process.env, SCHOLYN_R9_ROOT: fixtureRoot });
checks.push(assertCheck('recreated retired mirror is rejected', negative.code !== 0 && /Retired application mirrors were recreated/.test(negative.stderr + negative.stdout)));
await fs.rm(retired);
await runValidatorAgainstFixture();

checks.push(assertCheck('fixture R9 validator status passed', report.status === 'passed'));
checks.push(assertCheck('fixture application scaffold is complete', report.scaffoldState.present === report.scaffoldState.total));
checks.push(assertCheck('fixture HTML source surface inventoried', report.htmlState.fileCount === 8));
checks.push(assertCheck('fixture assets inventoried', report.assetState.files.length === 4));
checks.push(assertCheck('fixture local asset references resolve', report.referenceState.missingAssetReferences.length === 0));
checks.push(assertCheck('fixture route groups classified', ['public', 'auth', 'careers', 'exams', 'institutions', 'study-abroad', 'assessment', 'dashboard-student'].every(group => report.htmlState.groupCounts[group] === 1)));
checks.push(assertCheck('fixture migration plan is plan-only', report.migrationPlan.writeMode === false && report.migrationPlan.productionFilesMoved === false));
checks.push(assertCheck('fixture source mirror state is tracked', report.targetState.plannedTargetCount === report.migrationPlan.summary.plannedTargetCount));
checks.push(assertCheck('fixture migration plan covers HTML and assets', report.migrationPlan.summary.bySourceKind.html === 8 && report.migrationPlan.summary.bySourceKind.javascript === 2 && report.migrationPlan.summary.bySourceKind.css === 2));
checks.push(assertCheck('fixture target paths have no collisions', report.migrationPlan.summary.targetCollisionCount === 0));

for (const check of checks) {
  if (!check.passed) errors.push(`R9 fixture check failed: ${check.name}${check.message ? ` (${check.message})` : ''}`);
}

const fixtureReport = {
  schemaVersion: 1,
  status: errors.length ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  phase: 'R9 application code migration fixture',
  policy: 'Fixture-only validation for source-root HTML and assets moving into src/ ownership lanes. It does not write or move production files.',
  fixtureRoot,
  validatorReport: validatorReportPath,
  checks,
  summary: {
    checksPassed: checks.filter(check => check.passed).length,
    checksTotal: checks.length,
    htmlFiles: report.htmlState.fileCount,
    assetFiles: report.assetState.files.length,
    plannedTargets: report.migrationPlan.summary.plannedTargetCount,
    warnings: report.warnings.length
  },
  errors
};

await writeJson(fromRoot('.artifacts', 'validation', 'r9-application-code-fixture.json'), fixtureReport);

if (errors.length) {
  error(`R9 application code fixture validation failed with ${errors.length} error(s).`);
  errorList(errors);
  process.exit(1);
}

info('R9 application code fixture validation passed.');
info(`Fixture checks: ${fixtureReport.summary.checksPassed}/${fixtureReport.summary.checksTotal}; HTML: ${fixtureReport.summary.htmlFiles}; assets: ${fixtureReport.summary.assetFiles}; planned targets: ${fixtureReport.summary.plannedTargets}.`);
info('Report: .artifacts/validation/r9-application-code-fixture.json');

async function createFixtureRepository(root) {
  await writeFixturePackage(root);
  await writeFixtureScaffold(root);
  await writeFixturePages(root);
  await writeFixtureAssets(root);
  for (const [target, source] of Object.entries(RETAINED_APPLICATION_MIRRORS)) {
    const data = await fs.readFile(path.join(root, source)).catch(error => { if (error.code === 'ENOENT') return null; throw error; });
    if (data) { await fs.mkdir(path.dirname(path.join(root, target)), {recursive:true}); await fs.writeFile(path.join(root, target), data); }
  }
}

async function writeFixturePackage(root) {
  await writeJson(path.join(root, 'package.json'), {
    name: 'r9-application-code-fixture',
    private: true,
    type: 'module',
    scripts: {
      'site:syntax': 'node scripts/validate-js-syntax.mjs',
      'site:validate': 'node scripts/validate-site.mjs',
      test: 'node --test tests/*.test.mjs',
      validate: 'npm run site:syntax && npm run site:validate && npm test',
      'production:build': 'npm run validate'
    }
  });
}

async function writeFixtureScaffold(root) {
  const readmes = [
    'src/pages/README.md',
    'src/pages/public/README.md',
    'src/pages/public/home/README.md',
    'src/pages/public/about/README.md',
    'src/pages/public/contact/README.md',
    'src/pages/public/search/README.md',
    'src/pages/careers/README.md',
    'src/pages/careers/directory/README.md',
    'src/pages/careers/detail/README.md',
    'src/pages/careers/comparison/README.md',
    'src/pages/careers/guides/README.md',
    'src/pages/exams/README.md',
    'src/pages/exams/directory/README.md',
    'src/pages/exams/detail/README.md',
    'src/pages/exams/comparison/README.md',
    'src/pages/institutions/README.md',
    'src/pages/institutions/directory/README.md',
    'src/pages/institutions/detail/README.md',
    'src/pages/institutions/comparison/README.md',
    'src/pages/institutions/search/README.md',
    'src/pages/study-abroad/README.md',
    'src/pages/study-abroad/countries/README.md',
    'src/pages/study-abroad/universities/README.md',
    'src/pages/study-abroad/programmes/README.md',
    'src/pages/study-abroad/comparison/README.md',
    'src/pages/assessment/README.md',
    'src/pages/assessment/test/README.md',
    'src/pages/assessment/report/README.md',
    'src/pages/dashboards/README.md',
    'src/pages/dashboards/student/README.md',
    'src/pages/dashboards/counselor/README.md',
    'src/pages/dashboards/school/README.md',
    'src/pages/dashboards/admin/README.md',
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
    'src/firebase/auth/README.md',
    'src/firebase/firestore/README.md',
    'src/firebase/profiles/README.md',
    'src/firebase/memberships/README.md',
    'src/firebase/permissions/README.md',
    'src/lib/validation/README.md',
    'src/lib/formatting/README.md',
    'src/lib/routing/README.md',
    'src/lib/data-loading/README.md',
    'src/lib/utilities/README.md',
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

async function writeFixturePages(root) {
  const pages = [
    ['index.html', '<link rel="stylesheet" href="assets/css/base.css"><script src="assets/js/app-home.js"></script>'],
    ['auth/login.html', '<link rel="stylesheet" href="../assets/css/auth.css"><script src="../assets/js/auth.js"></script>'],
    ['careers/index.html', '<link rel="stylesheet" href="../assets/css/base.css">'],
    ['exams/jee-main/index.html', '<link rel="stylesheet" href="/assets/css/base.css">'],
    ['institutions/index.html', '<script src="/assets/js/app-home.js"></script>'],
    ['study-abroad/countries/usa/index.html', '<link rel="stylesheet" href="/assets/css/base.css">'],
    ['assessment/index.html', '<script src="../assets/js/auth.js"></script>'],
    ['student/dashboard.html', '<link rel="stylesheet" href="../assets/css/auth.css">']
  ];
  for (const [file, body] of pages) {
    await writeText(path.join(root, file), `<!doctype html><html><head><link rel="canonical" href="/${file}">${body}</head><body>Fixture</body></html>\n`);
  }
}

async function writeFixtureAssets(root) {
  await writeText(path.join(root, 'assets/css/base.css'), 'body { margin: 0; }\n');
  await writeText(path.join(root, 'assets/css/auth.css'), '.auth { display: block; }\n');
  await writeText(path.join(root, 'assets/js/app-home.js'), 'console.log("home");\n');
  await writeText(path.join(root, 'assets/js/auth.js'), 'console.log("auth");\n');
}

async function runValidatorAgainstFixture() {
  const result = await runNode([validatorPath], {
    ...process.env,
    SCHOLYN_R9_ROOT: fixtureRoot
  });
  if (result.code !== 0) {
    errors.push(`R9 validator exited ${result.code}: ${result.stderr || result.stdout}`);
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

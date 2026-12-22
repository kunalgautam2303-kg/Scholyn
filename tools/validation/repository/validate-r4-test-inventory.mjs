#!/usr/bin/env node
import crypto from 'node:crypto';
import path from 'node:path';
import { PATHS, fromRoot, relativeToRoot } from '../../shared/paths.mjs';
import { exists, fileSize, readText, walkFiles } from '../../shared/filesystem.mjs';
import { readJson, sortObject, writeJson } from '../../shared/json.mjs';
import { error, errorList, info } from '../../shared/logger.mjs';
import { categorizedTestEntryPoint } from '../../shared/core-tool-ownership.mjs';

const targetTestReadmes = [
  'tests/README.md',
  'tests/unit/README.md',
  'tests/integration/README.md',
  'tests/data/README.md',
  'tests/data/institutions/README.md',
  'tests/data/careers/README.md',
  'tests/data/exams/README.md',
  'tests/data/study-abroad/README.md',
  'tests/security/README.md',
  'tests/security/auth/README.md',
  'tests/security/firestore/README.md',
  'tests/security/membership/README.md',
  'tests/seo/README.md',
  'tests/seo/sitemap/README.md',
  'tests/seo/publication/README.md',
  'tests/seo/structured-data/README.md',
  'tests/site/README.md',
  'tests/site/links/README.md',
  'tests/site/routes/README.md',
  'tests/site/performance/README.md',
  'tests/e2e/README.md',
  'tests/e2e/student/README.md',
  'tests/e2e/counselor/README.md',
  'tests/e2e/school/README.md',
  'tests/e2e/admin/README.md'
];

const errors = [];
const warnings = [];

const packageJson = await readJson(fromRoot('package.json'), {});
const testCommand = packageJson.scripts?.test || '';
if (!testCommand) errors.push('Core npm command is missing before R4 migration: test');
if (!/node\s+--test\s+tests\/\*\.test\.mjs/.test(testCommand)) {
  warnings.push('npm test no longer uses the root tests/*.test.mjs glob; confirm R4 migration coverage if tests move.');
}

const targetReadmeState = await checkTargetReadmes();
const tests = await collectTests();
if (!tests.length) errors.push('No test files found; R4 inventory cannot establish current test surface.');

const rootTests = tests.filter(item => item.directory === 'tests');
const targetSubdirTests = tests.filter(item => item.directory !== 'tests');
const inventory = tests.map(item => ({
  ...item,
  targetCategory: classifyTest(item.file),
  scriptReferences: extractScriptReferences(item.content),
  relativeScriptReferences: extractRelativeScriptReferences(item.content),
  importedScriptModules: extractImportedScriptModules(item.content)
})).map(({ content, ...item }) => item);

const missingScriptReferences = [];
for (const item of inventory) {
  for (const scriptPath of item.scriptReferences) {
    if (!(await exists(fromRoot(scriptPath)))) missingScriptReferences.push({ test: item.file, scriptPath });
  }
}
for (const ref of missingScriptReferences) {
  errors.push(`Test references missing script ${ref.scriptPath}: ${ref.test}`);
}

const sourceInventory = inventory.filter(item => item.directory === 'tests');
const categorySummary = summarizeCategories(sourceInventory);
const scriptReferenceCount = inventory.reduce((total, item) => total + item.scriptReferences.length, 0);
const relativeScriptReferenceCount = inventory.reduce((total, item) => total + item.relativeScriptReferences.length, 0);
const importedScriptModuleCount = inventory.reduce((total, item) => total + item.importedScriptModules.length, 0);
const testMovePlan = buildTestMovePlan(sourceInventory);
const packageTestCommandMigrationPlan = buildPackageTestCommandMigrationPlan(testCommand);
const movePlanSummary = summarizeMovePlan(testMovePlan);
const targetState = await inspectTestMirrorState(testMovePlan, targetSubdirTests);
if (movePlanSummary.targetCollisionCount) {
  errors.push(`R4 planned target paths are not unique: ${movePlanSummary.targetCollisions.map(item => item.targetPath).join(', ')}`);
}
if (targetState.contentMismatchCount) {
  errors.push(`R4 categorized test mirror content mismatch(es): ${targetState.contentMismatches.slice(0, 20).map(item => item.targetPath).join(', ')}`);
}
if (rootTests.length) {
  warnings.push(`${rootTests.length} root-level test file(s) remain active alongside categorized mirrors until owner-approved cleanup.`);
}
if (targetState.unplannedTargetTestCount) {
  warnings.push(`${targetState.unplannedTargetTestCount} target-subdirectory test file(s) are outside the R4 mirror plan.`);
}
if (targetState.presentTargetCount && targetState.missingTargetCount) {
  warnings.push(`R4 categorized test mirror is partially materialized: ${targetState.presentTargetCount}/${targetState.plannedTargetCount} planned target file(s) are present.`);
}

const report = {
  schemaVersion: 1,
  status: errors.length ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  phase: 'R4 test migration inventory',
  policy: 'R4 must preserve npm test behavior and test coverage while root-level tests move into categorized test lanes. This inventory and move plan are preparatory and do not move test files.',
  testCommand,
  packageTestCommandMigrationPlan,
  testCount: tests.length,
  sourceTestCount: rootTests.length,
  rootLevelTestCount: rootTests.length,
  targetSubdirTestCount: targetSubdirTests.length,
  targetReadmeState,
  categorySummary,
  movePlanSummary,
  targetState,
  scriptReferenceCount,
  relativeScriptReferenceCount,
  importedScriptModuleCount,
  missingScriptReferences,
  testMovePlan,
  inventory,
  errors,
  warnings
};

await writeJson(fromRoot('.artifacts', 'validation', 'r4-test-inventory.json'), report);

if (errors.length) {
  error(`R4 test inventory validation failed with ${errors.length} error(s).`);
  errorList(errors);
  process.exit(1);
}

info('R4 test inventory validation passed.');
info(`Tests inventoried: ${tests.length}; root source tests: ${rootTests.length}; categorized mirrors present: ${targetState.presentTargetCount}.`);
info(`Planned R4 targets: ${testMovePlan.length}; target categories: ${Object.keys(categorySummary).length}.`);
info(`Script references: ${scriptReferenceCount}; imported script modules: ${importedScriptModuleCount}; warnings: ${warnings.length}.`);
info('Report: .artifacts/validation/r4-test-inventory.json');

async function checkTargetReadmes() {
  const missing = [];
  for (const target of targetTestReadmes) {
    if (!(await exists(fromRoot(target)))) missing.push(target);
  }
  for (const target of missing) errors.push(`Target tests scaffold is missing before R4: ${target}`);
  return {
    required: targetTestReadmes,
    missing
  };
}

async function collectTests() {
  const files = await walkFiles(PATHS.tests, {
    relativePath: relativeToRoot,
    shouldSkipDirectory: rel => rel === 'tests/node_modules',
    includeFile: filePath => filePath.endsWith('.test.mjs')
  });

  const rows = await Promise.all(files.map(async filePath => {
    const rel = relativeToRoot(filePath);
    return {
      file: rel,
      directory: path.dirname(rel).replace(/\\/g, '/'),
      bytes: await fileSize(filePath),
      content: await readText(filePath)
    };
  }));

  return rows.sort((first, second) => first.file.localeCompare(second.file));
}

function classifyTest(testPath) {
  const name = path.basename(testPath).toLowerCase();
  if (name.includes('auth') || name.includes('login') || name.includes('session') || name.includes('firebase-security')) return 'tests/security/auth';
  if (name.includes('firestore')) return 'tests/security/firestore';
  if (name.includes('membership') || name.includes('counselor-workspace') || name.includes('school')) return 'tests/security/membership';
  if (name.includes('performance') || name.includes('scalability')) return 'tests/site/performance';
  if (name.includes('sitemap') || name.includes('crawl')) return 'tests/seo/sitemap';
  if (name.includes('structured')) return 'tests/seo/structured-data';
  if (name.includes('seo') || name.includes('semantic-publication') || name.includes('publication-gate') || name.includes('quarantine')) return 'tests/seo/publication';
  if (isSiteRouteTest(name)) return 'tests/site/routes';
  if (name.includes('career')) return 'tests/data/careers';
  if (name.includes('exam')) return 'tests/data/exams';
  if (name.includes('study-abroad')) return 'tests/data/study-abroad';
  if (name.includes('institution') || name.includes('aishe') || name.includes('aiims') || name.includes('college') || name.includes('university') || name.includes('medical') || name.includes('architecture') || name.includes('course') || name.includes('nursing') || name.includes('mbbs') || name.includes('official-page-enrichment') || name.includes('official-source-enrichment')) return 'tests/data/institutions';
  if (name.includes('generated-output')) return 'tests/site/routes';
  if (name.includes('phase1-product') || name.includes('phase4')) return 'tests/integration';
  return 'tests/unit';
}

function extractScriptReferences(text) {
  const references = new Set();
  const patterns = [
    /\bscripts\/[A-Za-z0-9._/-]+\.(?:mjs|js|sh|py)\b/g,
    /\.\.\/scripts\/[A-Za-z0-9._/-]+\.(?:mjs|js|sh|py)\b/g
  ];
  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) {
      references.add(match[0].replace(/^\.\.\//, '').replace(/\\/g, '/'));
    }
  }
  return Array.from(references).sort();
}

function extractImportedScriptModules(text) {
  const modules = new Set();
  for (const match of text.matchAll(/from\s+['"](\.\.\/scripts\/[^'"]+)['"]/g)) {
    modules.add(match[1].replace(/^\.\.\//, '').replace(/\\/g, '/'));
  }
  return Array.from(modules).sort();
}

function extractRelativeScriptReferences(text) {
  const references = new Set();
  for (const match of text.matchAll(/\.\.\/scripts\/[A-Za-z0-9._/-]+\.(?:mjs|js|sh|py)/g)) {
    references.add(match[0].replace(/^\.\.\//, '').replace(/\\/g, '/'));
  }
  return Array.from(references).sort();
}

function buildTestMovePlan(items) {
  return items.map(item => {
    const targetPath = targetPathForTest(item.file, item.targetCategory);
    const relativeScriptReferenceRewrites = item.relativeScriptReferences.map(scriptPath => ({
      scriptPath,
      plannedSpecifier: relativeSpecifierFromTest(targetPath, scriptPath)
    }));
    return {
      sourcePath: item.file,
      targetPath,
      targetCategory: item.targetCategory,
      bytes: item.bytes,
      moveRequired: item.file !== targetPath,
      scriptReferences: item.scriptReferences,
      relativeScriptReferenceRewrites,
      importedScriptModules: item.importedScriptModules
    };
  }).sort((first, second) => first.sourcePath.localeCompare(second.sourcePath));
}

async function inspectTestMirrorState(testMovePlan, targetSubdirTests) {
  const presentTargets = [];
  const missingTargets = [];
  const contentMismatches = [];
  const plannedTargetSet = new Set(testMovePlan.map(item => item.targetPath));
  const targetTestPaths = targetSubdirTests.map(item => item.file);
  const unplannedTargetTests = targetTestPaths.filter(file => !plannedTargetSet.has(file)).sort();

  for (const item of testMovePlan) {
    const targetPath = fromRoot(item.targetPath);
    if (!(await exists(targetPath))) {
      missingTargets.push(item.targetPath);
      continue;
    }

    const sourceText = await readText(fromRoot(item.sourcePath));
    const expectedText = rewriteTestContent(sourceText, item);
    const targetText = await readText(targetPath);
    const alias = categorizedTestEntryPoint(item.targetPath, item.sourcePath);
    const contentMatches = targetText === expectedText || targetText === alias;
    if (!contentMatches) {
      contentMismatches.push({
        sourcePath: item.sourcePath,
        targetPath: item.targetPath,
        expectedSha1: hashText(expectedText),
        actualSha1: hashText(targetText)
      });
    }
    presentTargets.push({
      sourcePath: item.sourcePath,
      targetPath: item.targetPath,
      targetCategory: item.targetCategory,
      sha1: hashText(targetText),
      contentMatches,
      mode: targetText === alias ? 'canonical-test-alias' : 'legacy-rewritten-mirror'
    });
  }

  for (const targetPath of unplannedTargetTests) {
    const sourcePath = 'tests/' + path.posix.basename(targetPath);
    if (await exists(fromRoot(sourcePath)) && await readText(fromRoot(targetPath)) !== categorizedTestEntryPoint(targetPath, sourcePath)) {
      contentMismatches.push({sourcePath, targetPath, reason: 'alternate category must forward to canonical root suite'});
    }
  }

  return {
    plannedTargetCount: testMovePlan.length,
    presentTargetCount: presentTargets.length,
    missingTargetCount: missingTargets.length,
    contentMismatchCount: contentMismatches.length,
    unplannedTargetTestCount: unplannedTargetTests.length,
    testMirrorComplete: testMovePlan.length > 0 &&
      missingTargets.length === 0 &&
      contentMismatches.length === 0,
    presentTargets,
    missingTargets,
    contentMismatches,
    unplannedTargetTests
  };
}

function buildPackageTestCommandMigrationPlan(command) {
  // The fixture models a future, fully moved tree with no root suites or aliases.
  // The production runner must stay root-only until that migration is complete.
  const plannedCommand = command
    .replace(/node\s+--test\s+tests\/\*\.test\.mjs/g, 'node --test tests/**/*.test.mjs')
    .replace(/node\s+(?:scripts|tools\/tests)\/run-node-tests\.mjs\b/g, 'node --test tests/**/*.test.mjs');
  return {
    currentCommand: command,
    plannedCommand,
    futureFixtureOnly: true,
    safeToApplyNow: false,
    recursiveTestDiscovery: plannedCommand.includes('node --test tests/**/*.test.mjs'),
    rootOnlyGlobRemoved: !plannedCommand.includes('tests/*.test.mjs')
  };
}

function summarizeMovePlan(movePlan) {
  const targetCollisions = collectTargetCollisions(movePlan);
  const movesByTargetCategory = {};
  for (const item of movePlan) {
    movesByTargetCategory[item.targetCategory] = (movesByTargetCategory[item.targetCategory] || 0) + 1;
  }
  return {
    plannedTestMoveCount: movePlan.filter(item => item.moveRequired).length,
    alreadyInTargetPathCount: movePlan.filter(item => !item.moveRequired).length,
    relativeScriptRewriteCount: movePlan.reduce((sum, item) => sum + item.relativeScriptReferenceRewrites.length, 0),
    importedScriptModuleRewriteCount: movePlan.reduce((sum, item) => sum + item.importedScriptModules.length, 0),
    targetCollisionCount: targetCollisions.length,
    targetCollisions,
    movesByTargetCategory: sortObject(movesByTargetCategory)
  };
}

function targetPathForTest(testPath, targetCategory) {
  const name = path.posix.basename(testPath);
  if (path.posix.dirname(testPath) === targetCategory) return testPath;
  return `${targetCategory}/${name}`;
}

function relativeSpecifierFromTest(testPath, scriptPath) {
  const relative = path.posix.relative(path.posix.dirname(testPath), scriptPath);
  return relative.startsWith('.') ? relative : `./${relative}`;
}

function collectTargetCollisions(movePlan) {
  const byTarget = new Map();
  for (const item of movePlan) {
    const rows = byTarget.get(item.targetPath) || [];
    rows.push(item.sourcePath);
    byTarget.set(item.targetPath, rows);
  }
  return Array.from(byTarget.entries())
    .filter(([, sources]) => sources.length > 1)
    .map(([targetPath, sources]) => ({ targetPath, sources }))
    .sort((first, second) => first.targetPath.localeCompare(second.targetPath));
}

function rewriteTestContent(text, item) {
  let output = String(text || '');
  for (const record of item.relativeScriptReferenceRewrites || []) {
    output = output.replaceAll(`../${record.scriptPath}`, record.plannedSpecifier);
  }
  return output;
}

function hashText(text) {
  return crypto.createHash('sha1').update(String(text || '')).digest('hex');
}

function isSiteRouteTest(name) {
  return /(^|-)site(-|\.|$)/.test(name)
    || name.includes('mobile')
    || name.includes('public-institution-polish')
    || name.includes('college-library-public-aishe-ui')
    || name.includes('generated-output');
}

function summarizeCategories(items) {
  const summary = {};
  for (const item of items) {
    summary[item.targetCategory] = (summary[item.targetCategory] || 0) + 1;
  }
  return sortObject(summary);
}

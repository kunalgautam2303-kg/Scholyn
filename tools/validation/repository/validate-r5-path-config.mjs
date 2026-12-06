#!/usr/bin/env node
import path from 'node:path';
import { PATHS, fromRoot, relativeToRoot } from '../../shared/paths.mjs';
import { exists, readText, walkFiles } from '../../shared/filesystem.mjs';
import { sortObject, writeJson } from '../../shared/json.mjs';
import { error, errorList, info } from '../../shared/logger.mjs';

const expectedPaths = {
  src: 'src',
  srcPages: 'src/pages',
  srcComponents: 'src/components',
  srcFeatures: 'src/features',
  srcFirebase: 'src/firebase',
  srcLib: 'src/lib',
  srcStyles: 'src/styles',
  content: 'content',
  careers: 'content/careers',
  exams: 'content/exams',
  studyAbroad: 'content/study-abroad',
  sharedContent: 'content/shared',
  institutions: 'content/institutions',
  institutionDirectory: 'content/institutions/directory',
  institutionDetails: 'content/institutions/details',
  institutionRegistries: 'content/institutions/registries',
  institutionEvidence: 'content/institutions/evidence',
  institutionSchemas: 'content/institutions/schemas',
  tools: 'tools',
  toolBuild: 'tools/build',
  toolData: 'tools/data',
  toolSeo: 'tools/seo',
  toolValidation: 'tools/validation',
  toolMigrations: 'tools/migrations',
  toolRelease: 'tools/release',
  toolShared: 'tools/shared',
  scripts: 'scripts',
  tests: 'tests',
  testUnit: 'tests/unit',
  testIntegration: 'tests/integration',
  testData: 'tests/data',
  testDataInstitutions: 'tests/data/institutions',
  testDataCareers: 'tests/data/careers',
  testDataExams: 'tests/data/exams',
  testDataStudyAbroad: 'tests/data/study-abroad',
  testSecurity: 'tests/security',
  testSeo: 'tests/seo',
  testSite: 'tests/site',
  testE2e: 'tests/e2e',
  docs: 'docs',
  public: 'public',
  publicImages: 'public/images',
  publicIcons: 'public/icons',
  publicFonts: 'public/fonts',
  publicFavicon: 'public/favicon',
  publicManifest: 'public/manifest',
  config: 'config',
  configFirebase: 'config/firebase',
  configSeo: 'config/seo',
  configSecurity: 'config/security',
  configValidation: 'config/validation',
  configRouting: 'config/routing',
  configEnvironments: 'config/environments',
  data: 'data',
  assets: 'assets',
  artifacts: '.artifacts',
  site: '_site',
  github: '.github'
};

const requiredSharedHelpers = [
  'tools/shared/paths.mjs',
  'tools/shared/filesystem.mjs',
  'tools/shared/json.mjs',
  'tools/shared/logger.mjs'
];

const requiredConfigScaffolds = [
  'config/README.md',
  'config/firebase/README.md',
  'config/seo/README.md',
  'config/security/README.md',
  'config/validation/README.md',
  'config/routing/README.md',
  'config/environments/README.md'
];

const scanRoots = [
  'package.json',
  '.github',
  'scripts',
  'tools',
  'tests'
];

const pathLiteralPatterns = [
  'data/',
  'scripts/',
  '_site/',
  'assets/',
  '.seo/',
  '.artifacts/',
  'content/',
  'src/',
  'tools/',
  'tests/',
  'config/',
  'public/'
];

const pathKeyByLiteral = {
  'data/': 'data',
  'scripts/': 'scripts',
  '_site/': 'site',
  'assets/': 'assets',
  '.artifacts/': 'artifacts',
  'content/': 'content',
  'src/': 'src',
  'tools/': 'tools',
  'tests/': 'tests',
  'config/': 'config',
  'public/': 'public'
};

const errors = [];
const warnings = [];

const pathState = validatePathMap();
const helperState = await checkRequiredFiles(requiredSharedHelpers, 'Required shared helper is missing');
const configState = await checkRequiredFiles(requiredConfigScaffolds, 'Required config scaffold is missing');
const literalState = await collectPathLiteralInventory();
const pathRefactorPlan = await collectPathRefactorPlan();
const pathRefactorPlanSummary = summarizePathRefactorPlan(pathRefactorPlan);

if (literalState.totalMatches) {
  warnings.push(`${literalState.totalMatches} path literal reference(s) remain in scanned code/config surfaces before R5 refactor.`);
}

const report = {
  schemaVersion: 1,
  status: errors.length ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  phase: 'R5 centralized path/config migration guard',
  policy: 'R5 centralizes repository path knowledge in tools/shared/paths.mjs and keeps environment-neutral config in config/. Existing hard-coded paths are inventoried as migration debt until each subsystem moves safely.',
  pathState,
  helperState,
  configState,
  literalState,
  pathRefactorPlanSummary,
  pathRefactorPlan,
  errors,
  warnings
};

await writeJson(fromRoot('.artifacts', 'validation', 'r5-path-config.json'), report);

if (errors.length) {
  error(`R5 path/config validation failed with ${errors.length} error(s).`);
  errorList(errors);
  process.exit(1);
}

info('R5 path/config validation passed.');
info(`Path keys checked: ${pathState.checked}; config scaffolds: ${configState.present}/${configState.total}; path literal references: ${literalState.totalMatches}.`);
info(`High-confidence central path candidates: ${pathRefactorPlanSummary.highConfidenceCandidateCount}; manual-review references: ${pathRefactorPlanSummary.manualReviewCount}.`);
info(`Warnings: ${warnings.length}.`);
info('Report: .artifacts/validation/r5-path-config.json');

function validatePathMap() {
  const items = [];
  for (const [key, expectedRel] of Object.entries(expectedPaths)) {
    const value = PATHS[key];
    const present = typeof value === 'string' && value.length > 0;
    const actualRel = present ? relativeToRoot(value) : '';
    const expectedAbsolute = fromRoot(expectedRel);
    const matches = present && path.resolve(value) === path.resolve(expectedAbsolute);
    const insideRoot = present && isWithinRoot(value);
    items.push({
      key,
      expectedRel,
      actualRel,
      present,
      matches,
      insideRoot
    });
    if (!present) errors.push(`PATHS.${key} is missing.`);
    else if (!insideRoot) errors.push(`PATHS.${key} resolves outside repository root: ${value}`);
    else if (!matches) errors.push(`PATHS.${key} should map to ${expectedRel}, found ${actualRel}`);
  }
  return {
    checked: items.length,
    passed: items.filter(item => item.present && item.matches && item.insideRoot).length,
    items
  };
}

async function checkRequiredFiles(files, messagePrefix) {
  const missing = [];
  for (const file of files) {
    if (!(await exists(fromRoot(file)))) missing.push(file);
  }
  for (const file of missing) errors.push(`${messagePrefix}: ${file}`);
  return {
    total: files.length,
    present: files.length - missing.length,
    missing
  };
}

async function collectPathLiteralInventory() {
  const files = await collectScanFiles();
  const matches = [];
  for (const filePath of files) {
    const rel = relativeToRoot(filePath);
    if (rel === 'tools/shared/paths.mjs') continue;
    const text = await readText(filePath);
    const lines = text.split(/\r?\n/);
    lines.forEach((line, index) => {
      for (const literal of pathLiteralPatterns) {
        if (line.includes(literal)) {
          matches.push({
            file: rel,
            line: index + 1,
            literal
          });
        }
      }
    });
  }

  const byLiteral = {};
  const byRoot = {};
  for (const match of matches) {
    byLiteral[match.literal] = (byLiteral[match.literal] || 0) + 1;
    const root = match.file.split('/')[0];
    byRoot[root] = (byRoot[root] || 0) + 1;
  }

  return {
    scannedFiles: files.length,
    totalMatches: matches.length,
    byLiteral: sortObject(byLiteral),
    byRoot: sortObject(byRoot),
    sample: matches.slice(0, 250)
  };
}

async function collectPathRefactorPlan() {
  const files = await collectScanFiles();
  const plan = [];
  for (const filePath of files) {
    const rel = relativeToRoot(filePath);
    if (rel === 'tools/shared/paths.mjs') continue;
    const text = await readText(filePath);
    const lines = text.split(/\r?\n/);
    lines.forEach((line, index) => {
      const recordedLiterals = new Set();
      for (const literal of pathLiteralPatterns) {
        if (!line.includes(literal)) continue;
        recordedLiterals.add(literal);
        plan.push(classifyPathLiteralReference(rel, index + 1, line, literal));
      }
      for (const literal of Object.keys(pathKeyByLiteral)) {
        if (recordedLiterals.has(literal)) continue;
        if (!usesPathConstructorForLiteral(line, literal)) continue;
        plan.push(classifyPathLiteralReference(rel, index + 1, line, literal));
      }
    });
  }
  return plan;
}

function classifyPathLiteralReference(file, line, lineText, literal) {
  const pathKey = pathKeyByLiteral[literal] || null;
  const trimmedLine = lineText.trim();
  const isFixtureFile = /fixture|write-fixture/.test(file);
  const isPackageJson = file === 'package.json';
  const isWorkflow = file.startsWith('.github/');
  const isRelativeUrl = /new URL\(['"]\.\.\//.test(lineText);
  const isDirectRead = /\b(?:fs\.)?readFile(?:Sync)?\(['"][A-Za-z0-9._/-]+\//.test(lineText);
  const isFromRootCall = pathKey && new RegExp(`\\bfromRoot\\(['"]${escapeRegex(firstSegmentForLiteral(literal))}['"]`).test(lineText);
  const isRootPathJoin = pathKey && new RegExp(`\\bpath\\.join\\([^\\n]*(?:ROOT|repoRoot|repositoryRoot)\\s*,\\s*['"]${escapeRegex(firstSegmentForLiteral(literal))}['"]`).test(lineText);
  const hasConstructorSegment = lineText.includes(`'${firstSegmentForLiteral(literal)}'`) || lineText.includes(`"${firstSegmentForLiteral(literal)}"`);
  const isGenericRootJoin = Boolean(pathKey && /\bpath\.join\([^,\n]*root\s*,/i.test(lineText) && hasConstructorSegment);

  let kind = 'manual-review';
  let confidence = 'manual';
  let plannedOwner = 'Review path semantics before changing.';
  let plannedRewrite = '';

  if (!pathKey) {
    kind = 'unmapped-local-artifact';
    plannedOwner = 'Keep outside PATHS until this local artifact root has an explicit owner.';
  } else if (isPackageJson) {
    kind = 'package-command';
    confidence = 'defer';
    plannedOwner = 'Package command path changes are owned by R3/R4 move plans.';
  } else if (isWorkflow) {
    kind = 'workflow-path';
    confidence = 'manual';
    plannedOwner = 'Workflow paths need CI parity review because they run outside Node path helpers.';
  } else if (isFixtureFile || /fixture/i.test(lineText)) {
    kind = 'fixture-local-path';
    confidence = 'skip';
    plannedOwner = 'Fixture-local paths should stay relative to the fixture root.';
  } else if (isFromRootCall) {
    kind = 'from-root-constructor';
    confidence = 'high';
    plannedOwner = `Replace with PATHS.${pathKey} plus path.join for trailing segments.`;
    plannedRewrite = `PATHS.${pathKey}`;
  } else if (isRootPathJoin) {
    kind = 'root-path-join';
    confidence = 'high';
    plannedOwner = `Replace the root + ${firstSegmentForLiteral(literal)} prefix with PATHS.${pathKey}.`;
    plannedRewrite = `PATHS.${pathKey}`;
  } else if (isGenericRootJoin) {
    kind = 'generic-root-path-join';
    confidence = 'medium';
    plannedOwner = `Confirm the root variable is repository root before replacing with PATHS.${pathKey}.`;
    plannedRewrite = `PATHS.${pathKey}`;
  } else if (isRelativeUrl) {
    kind = 'module-relative-url';
    confidence = 'manual';
    plannedOwner = 'Module-relative URLs may intentionally track file location; update during file moves.';
  } else if (isDirectRead) {
    kind = 'direct-fs-relative-read';
    confidence = 'medium';
    plannedOwner = `Prefer path.join(PATHS.${pathKey}, ...) when the read targets repository-root data.`;
    plannedRewrite = `path.join(PATHS.${pathKey}, ...)`;
  }

  return {
    file,
    line,
    literal,
    pathKey,
    kind,
    confidence,
    requiresManualReview: !['high', 'skip', 'defer'].includes(confidence),
    plannedOwner,
    plannedRewrite,
    lineText: trimmedLine.length > 180 ? `${trimmedLine.slice(0, 177)}...` : trimmedLine
  };
}

function summarizePathRefactorPlan(plan) {
  const byKind = {};
  const byConfidence = {};
  const byPathKey = {};
  const byRoot = {};
  for (const item of plan) {
    byKind[item.kind] = (byKind[item.kind] || 0) + 1;
    byConfidence[item.confidence] = (byConfidence[item.confidence] || 0) + 1;
    byRoot[item.file.split('/')[0]] = (byRoot[item.file.split('/')[0]] || 0) + 1;
    if (item.pathKey) byPathKey[item.pathKey] = (byPathKey[item.pathKey] || 0) + 1;
  }
  return {
    plannedReferenceCount: plan.length,
    highConfidenceCandidateCount: plan.filter(item => item.confidence === 'high').length,
    mediumConfidenceCandidateCount: plan.filter(item => item.confidence === 'medium').length,
    manualReviewCount: plan.filter(item => item.requiresManualReview).length,
    skippedOrDeferredCount: plan.filter(item => ['skip', 'defer'].includes(item.confidence)).length,
    byKind: sortObject(byKind),
    byConfidence: sortObject(byConfidence),
    byPathKey: sortObject(byPathKey),
    byRoot: sortObject(byRoot),
    sampleHighConfidence: plan.filter(item => item.confidence === 'high').slice(0, 50),
    sampleManualReview: plan.filter(item => item.requiresManualReview).slice(0, 50)
  };
}

async function collectScanFiles() {
  const collected = [];
  for (const root of scanRoots) {
    const absolute = fromRoot(root);
    if (!(await exists(absolute))) continue;
    if (await isSingleFile(root)) {
      collected.push(absolute);
      continue;
    }
    const files = await walkFiles(absolute, {
      relativePath: relativeToRoot,
      shouldSkipDirectory: rel => rel === '.git'
        || rel === 'node_modules'
        || rel === '_site'
        || rel === '.artifacts'
        || rel === '.seo'
        || rel === 'tmp',
      includeFile: filePath => isScannableFile(filePath)
    });
    collected.push(...files);
  }
  return Array.from(new Set(collected)).sort((first, second) => relativeToRoot(first).localeCompare(relativeToRoot(second)));
}

async function isSingleFile(root) {
  try {
    const { stat } = await import('node:fs/promises');
    return (await stat(fromRoot(root))).isFile();
  } catch {
    return false;
  }
}

function isScannableFile(filePath) {
  return ['.js', '.mjs', '.cjs', '.json', '.sh', '.yml', '.yaml'].includes(path.extname(filePath).toLowerCase());
}

function isWithinRoot(value) {
  const resolved = path.resolve(value);
  const root = path.resolve(PATHS.root);
  return resolved === root || resolved.startsWith(`${root}${path.sep}`);
}

function firstSegmentForLiteral(literal) {
  return literal.replace(/\/$/, '');
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function usesPathConstructorForLiteral(lineText, literal) {
  const segment = escapeRegex(firstSegmentForLiteral(literal));
  return new RegExp(`\\bfromRoot\\(['"]${segment}['"]`).test(lineText)
    || new RegExp(`\\bpath\\.join\\([^\\n]*(?:ROOT|repoRoot|repositoryRoot|root)\\s*,\\s*['"]${segment}['"]`, 'i').test(lineText);
}

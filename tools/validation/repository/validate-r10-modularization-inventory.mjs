#!/usr/bin/env node
import path from 'node:path';
import { fromRoot } from '../../shared/paths.mjs';
import { exists, fileSize, readText, walkFiles } from '../../shared/filesystem.mjs';
import { readJson, sortObject, writeJson } from '../../shared/json.mjs';
import { error, errorList, info } from '../../shared/logger.mjs';

const root = path.resolve(process.env.SCHOLYN_R10_ROOT || fromRoot());

const requiredScaffoldReadmes = [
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

const requiredPackageCommands = [
  'site:syntax',
  'repo:r9',
  'repo:architecture',
  'validate'
];

const errors = [];
const warnings = [];

const scaffoldState = await checkRequiredFiles(requiredScaffoldReadmes, 'Required R10 modularization scaffold is missing');
const packageState = await inspectPackageCommands();
const jsState = await inspectJavaScriptAssets();
const cssState = await inspectCssAssets();
const componentState = await inspectComponentSignals(cssState.files);
const modularizationPlan = buildModularizationPlan(jsState.files, cssState.files, componentState);

if (!jsState.files.length) errors.push('No assets/js files found; R10 cannot establish current JavaScript module surface.');
if (!cssState.files.length) errors.push('No assets/css files found; R10 cannot establish current CSS surface.');
if (modularizationPlan.summary.targetCollisionCount) {
  errors.push(`R10 planned target paths are not unique: ${modularizationPlan.summary.targetCollisions.map(item => item.targetPath).join(', ')}`);
}
if (jsState.warningThresholdFiles.length) {
  warnings.push(`${jsState.warningThresholdFiles.length} JavaScript asset(s) exceed the 40 KB warning threshold.`);
}
if (jsState.preferredThresholdFiles.length) {
  warnings.push(`${jsState.preferredThresholdFiles.length} JavaScript asset(s) exceed the 20 KB preferred module size.`);
}
if (cssState.preferredThresholdFiles.length) {
  warnings.push(`${cssState.preferredThresholdFiles.length} CSS asset(s) exceed the 15 KB preferred style-module size.`);
}
if (cssState.denseOrMinifiedFiles.length) {
  warnings.push(`${cssState.denseOrMinifiedFiles.length} CSS asset(s) are dense or minified and should be normalized before component extraction.`);
}
if (jsState.legacyGlobalCount) {
  warnings.push(`${jsState.legacyGlobalCount} JavaScript asset(s) still expose legacy non-module browser scripts; R10 should keep compatibility wrappers or same public asset URLs.`);
}

const report = {
  schemaVersion: 1,
  status: errors.length ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  phase: 'R10 JS/CSS/component modularization inventory',
  policy: 'R10 plans modularization for front-end JavaScript, CSS and component ownership while keeping existing assets/js and assets/css public URLs in place until a build step proves parity.',
  compatibilityPolicy: {
    publicAssetUrlsUnchanged: true,
    productionAssetsMovedByThisGuard: false,
    compatibilityWrappersRequiredForMovedAssets: true,
    generatedOutputParityRequiredBeforeRuntimeSwitch: true
  },
  thresholds: {
    javascriptPreferredBytes: 20000,
    javascriptWarningBytes: 40000,
    cssPreferredBytes: 15000,
    cssWarningBytes: 30000,
    functionsWarning: 120,
    selectorsWarning: 120
  },
  scaffoldState,
  packageState,
  jsState,
  cssState,
  componentState,
  modularizationPlan,
  errors,
  warnings
};

await writeJson(rootPath('.artifacts', 'validation', 'r10-modularization-inventory.json'), report);

if (errors.length) {
  error(`R10 modularization inventory validation failed with ${errors.length} error(s).`);
  errorList(errors);
  process.exit(1);
}

info('R10 modularization inventory validation passed.');
info(`JS assets: ${jsState.files.length}; CSS assets: ${cssState.files.length}; component candidates: ${componentState.componentCandidates.length}.`);
info(`High-priority JS splits: ${modularizationPlan.summary.priorityCounts.high || 0}; planned modules: ${modularizationPlan.summary.plannedModuleCount}; warnings: ${warnings.length}.`);
info('Report: .artifacts/validation/r10-modularization-inventory.json');

function rootPath(...segments) {
  return path.join(root, ...segments);
}

function relativeToMigrationRoot(value) {
  return path.relative(root, value).replace(/\\/g, '/');
}

async function checkRequiredFiles(files, messagePrefix) {
  const missing = [];
  for (const file of files) {
    if (!(await exists(rootPath(file)))) missing.push(file);
  }
  for (const file of missing) errors.push(`${messagePrefix}: ${file}`);
  return {
    total: files.length,
    present: files.length - missing.length,
    missing
  };
}

async function inspectPackageCommands() {
  const packageJson = await readJson(rootPath('package.json'), {});
  const scripts = packageJson.scripts || {};
  const missing = requiredPackageCommands.filter(name => !scripts[name]);
  for (const name of missing) errors.push(`Required package command is missing before R10: ${name}`);
  return {
    packageScriptCount: Object.keys(scripts).length,
    required: requiredPackageCommands.map(name => ({
      name,
      present: Boolean(scripts[name]),
      command: scripts[name] || ''
    })),
    missing
  };
}

async function inspectJavaScriptAssets() {
  const files = [];
  const paths = await walkFiles(rootPath('assets', 'js'), {
    relativePath: relativeToMigrationRoot,
    includeFile: filePath => path.extname(filePath).toLowerCase() === '.js'
  });

  for (const filePath of paths) {
    const text = await readText(filePath);
    const row = {
      file: relativeToMigrationRoot(filePath),
      bytes: await fileSize(filePath),
      lines: lineCount(text),
      targetLane: classifyJsLane(filePath),
      moduleFormat: detectModuleFormat(text),
      functions: countPattern(text, /\bfunction\b|=>/g),
      classes: countPattern(text, /\bclass\s+[A-Za-z_$]/g),
      eventListeners: countPattern(text, /\.addEventListener\s*\(/g),
      domQueries: countPattern(text, /\b(?:querySelector|getElementById|getElementsByClassName|getElementsByTagName)\s*\(/g),
      firebaseReferences: countPattern(text, /\b(?:firebase|Firestore|auth|db)\b/g),
      storageReferences: countPattern(text, /\b(?:localStorage|sessionStorage|indexedDB)\b/g),
      exportedNames: extractExportedNames(text),
      globalAssignments: countPattern(text, /\bwindow\.[A-Za-z_$][\w$]*\s*=/g),
      recommendedPriority: ''
    };
    row.recommendedPriority = classifyJsPriority(row);
    files.push(row);
  }

  const sorted = files.sort((first, second) => first.file.localeCompare(second.file));
  return {
    files: sorted,
    byTargetLane: summarizeBy(sorted, 'targetLane'),
    byModuleFormat: summarizeBy(sorted, 'moduleFormat'),
    byPriority: summarizeBy(sorted, 'recommendedPriority'),
    preferredThresholdFiles: sorted.filter(item => item.bytes > 20000),
    warningThresholdFiles: sorted.filter(item => item.bytes > 40000),
    legacyGlobalCount: sorted.filter(item => item.moduleFormat === 'legacy-global').length,
    highComplexityFiles: sorted
      .filter(item => item.functions > 120 || item.eventListeners > 40 || item.domQueries > 40)
      .sort((first, second) => second.bytes - first.bytes)
  };
}

async function inspectCssAssets() {
  const files = [];
  const paths = await walkFiles(rootPath('assets', 'css'), {
    relativePath: relativeToMigrationRoot,
    includeFile: filePath => path.extname(filePath).toLowerCase() === '.css'
  });

  for (const filePath of paths) {
    const text = await readText(filePath);
    const row = {
      file: relativeToMigrationRoot(filePath),
      bytes: await fileSize(filePath),
      lines: lineCount(text),
      targetLane: classifyCssLane(filePath),
      selectors: countPattern(text, /(^|})\s*[^@{}][^{}]*\{/g),
      classSelectors: extractClassSelectors(text),
      mediaQueries: countPattern(text, /@media\b/g),
      customProperties: countPattern(text, /--[A-Za-z0-9-]+\s*:/g),
      denseOrMinified: false,
      recommendedPriority: ''
    };
    row.denseOrMinified = row.lines <= 25 && row.selectors >= 40;
    row.recommendedPriority = classifyCssPriority(row);
    files.push(row);
  }

  const sorted = files.sort((first, second) => first.file.localeCompare(second.file));
  return {
    files: sorted,
    byTargetLane: summarizeBy(sorted, 'targetLane'),
    byPriority: summarizeBy(sorted, 'recommendedPriority'),
    preferredThresholdFiles: sorted.filter(item => item.bytes > 15000),
    warningThresholdFiles: sorted.filter(item => item.bytes > 30000),
    denseOrMinifiedFiles: sorted.filter(item => item.denseOrMinified),
    highSelectorFiles: sorted.filter(item => item.selectors > 120)
  };
}

function inspectComponentSignals(cssFiles) {
  const counts = new Map();
  for (const file of cssFiles) {
    for (const className of file.classSelectors) {
      counts.set(className, (counts.get(className) || 0) + 1);
    }
  }

  const componentCandidates = [...counts.entries()]
    .filter(([className, count]) => count >= 2 || componentPattern(className))
    .map(([className, count]) => ({
      className,
      count,
      targetComponentLane: classifyComponentLane(className)
    }))
    .sort((first, second) => second.count - first.count || first.className.localeCompare(second.className))
    .slice(0, 150);

  return {
    uniqueClassSelectorCount: counts.size,
    componentCandidates,
    byTargetComponentLane: summarizeBy(componentCandidates, 'targetComponentLane')
  };
}

function buildModularizationPlan(jsFiles, cssFiles, componentState) {
  const jsModulePlans = jsFiles
    .filter(item => item.recommendedPriority !== 'low')
    .flatMap(item => plannedJsModules(item));
  const cssModulePlans = cssFiles
    .filter(item => item.recommendedPriority !== 'low')
    .flatMap(item => plannedCssModules(item));
  const componentPlans = componentState.componentCandidates
    .slice(0, 50)
    .map(item => ({
      sourceSignal: item.className,
      sourceKind: 'component-signal',
      targetPath: `${item.targetComponentLane}/${safeSlug(item.className)}.component.md`,
      targetLane: item.targetComponentLane,
      priority: item.count >= 5 ? 'medium' : 'low',
      action: 'plan-only'
    }));
  const plannedModules = [...jsModulePlans, ...cssModulePlans, ...componentPlans];
  const targetCollisions = findDuplicateValues(plannedModules.map(item => item.targetPath))
    .map(targetPath => ({
      targetPath,
      sources: plannedModules.filter(item => item.targetPath === targetPath).map(item => item.sourceFile || item.sourceSignal)
    }));

  return {
    writeMode: false,
    productionFilesMoved: false,
    publicAssetsRewritten: false,
    plannedModules,
    summary: {
      plannedModuleCount: plannedModules.length,
      bySourceKind: summarizeBy(plannedModules, 'sourceKind'),
      byTargetLane: summarizeBy(plannedModules, 'targetLane'),
      priorityCounts: summarizeBy(plannedModules, 'priority'),
      targetCollisionCount: targetCollisions.length,
      targetCollisions
    }
  };
}

function plannedJsModules(item) {
  const slug = safeSlug(path.basename(item.file, '.js'));
  const directory = `${item.targetLane}/${slug}`;
  const moduleNames = ['index'];
  if (item.functions > 20 || item.bytes > 20000) moduleNames.push('state', 'render');
  if (item.eventListeners || item.domQueries) moduleNames.push('events');
  if (item.firebaseReferences || item.storageReferences) moduleNames.push('persistence');
  if (item.file.includes('library') || item.file.includes('loader')) moduleNames.push('data');
  return unique(moduleNames).map(name => ({
    sourceFile: item.file,
    sourceKind: 'javascript',
    targetPath: `${directory}/${name}.mjs`,
    targetLane: item.targetLane,
    priority: item.recommendedPriority,
    action: 'plan-only',
    compatibility: `Keep ${item.file} as the public browser entry point until build parity emits the same URL.`
  }));
}

function plannedCssModules(item) {
  const slug = safeSlug(path.basename(item.file, '.css'));
  const directory = `${item.targetLane}/${slug}`;
  const moduleNames = ['index'];
  if (item.customProperties) moduleNames.push('tokens');
  if (item.selectors > 60) moduleNames.push('layout', 'components');
  if (item.mediaQueries) moduleNames.push('responsive');
  return unique(moduleNames).map(name => ({
    sourceFile: item.file,
    sourceKind: 'css',
    targetPath: `${directory}/${name}.css`,
    targetLane: item.targetLane,
    priority: item.recommendedPriority,
    action: 'plan-only',
    compatibility: `Keep ${item.file} as the public stylesheet until CSS bundle parity emits the same URL.`
  }));
}

function classifyJsPriority(item) {
  if (item.bytes > 40000 || item.functions > 120 || item.lines > 1500) return 'high';
  if (item.bytes > 20000 || item.functions > 50 || item.eventListeners > 20 || item.domQueries > 20) return 'medium';
  return 'low';
}

function classifyCssPriority(item) {
  if (item.bytes > 30000 || item.selectors > 180) return 'high';
  if (item.bytes > 15000 || item.selectors > 100 || item.denseOrMinified) return 'medium';
  return 'low';
}

function classifyJsLane(filePath) {
  const name = path.basename(filePath).toLowerCase();
  if (/firebase|firestore/.test(name)) return 'src/firebase';
  if (/auth|login|logout|account|session|phone/.test(name)) return 'src/features/authentication';
  if (/psychometric|assessment/.test(name)) return 'src/features/assessment';
  if (/dashboard|role|admin|school|counselor|student|product-scale/.test(name)) return 'src/pages/dashboards';
  if (/career|planning-guide/.test(name)) return 'src/pages/careers';
  if (/exam/.test(name)) return 'src/pages/exams';
  if (/institution|university|aishe/.test(name)) return 'src/pages/institutions';
  if (/study-abroad/.test(name)) return 'src/pages/study-abroad';
  if (/faq|home|public-seo/.test(name)) return 'src/pages/public';
  if (/privacy|analytics/.test(name)) return 'src/features/analytics';
  return 'src/lib/utilities';
}

function classifyCssLane(filePath) {
  const name = path.basename(filePath).toLowerCase();
  if (/variable|token/.test(name)) return 'src/styles/tokens';
  if (/base|responsive|mobile/.test(name)) return 'src/styles/base';
  if (/component|card|filter|modal|pagination/.test(name)) return 'src/styles/components';
  if (/dashboard|role|product-scale/.test(name)) return 'src/styles/dashboards';
  return 'src/styles/pages';
}

function classifyComponentLane(className) {
  const name = className.toLowerCase();
  if (/nav|header|footer|logo|sidebar/.test(name)) return 'src/components/navigation';
  if (/card|panel|tile|stat/.test(name)) return 'src/components/cards';
  if (/search/.test(name)) return 'src/components/search';
  if (/filter|select|chip/.test(name)) return 'src/components/filters';
  if (/form|input|button|field|label/.test(name)) return 'src/components/forms';
  if (/table|row|cell|grid/.test(name)) return 'src/components/tables';
  if (/modal|dialog|drawer|overlay/.test(name)) return 'src/components/modals';
  if (/page|pagination|next|prev/.test(name)) return 'src/components/pagination';
  return 'src/components/layout';
}

function componentPattern(className) {
  return /nav|header|footer|card|panel|search|filter|form|input|table|modal|pagination|button|chip|grid/i.test(className);
}

function detectModuleFormat(text) {
  if (/^\s*(?:import|export)\s/m.test(text)) return 'es-module';
  if (/\bmodule\.exports\b|\brequire\s*\(/.test(text)) return 'commonjs';
  return 'legacy-global';
}

function extractExportedNames(text) {
  const names = [];
  for (const match of text.matchAll(/\bexport\s+(?:async\s+)?(?:function|class|const|let|var)\s+([A-Za-z_$][\w$]*)/g)) {
    names.push(match[1]);
  }
  return names.sort();
}

function extractClassSelectors(text) {
  const classes = [];
  for (const match of text.matchAll(/\.([A-Za-z_-][A-Za-z0-9_-]*)/g)) {
    const value = match[1];
    if (/^\d/.test(value) || value.length < 2) continue;
    classes.push(value);
  }
  return unique(classes).sort();
}

function lineCount(text) {
  return text ? text.split(/\r?\n/).length : 0;
}

function countPattern(text, pattern) {
  return (text.match(pattern) || []).length;
}

function summarizeBy(items, key) {
  const counts = {};
  for (const item of items) {
    const value = item[key] || 'unknown';
    counts[value] = (counts[value] || 0) + 1;
  }
  return sortObject(counts);
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function findDuplicateValues(values) {
  const seen = new Set();
  const duplicates = new Set();
  for (const value of values.filter(Boolean)) {
    if (seen.has(value)) duplicates.add(value);
    seen.add(value);
  }
  return [...duplicates].sort();
}

function safeSlug(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'item';
}

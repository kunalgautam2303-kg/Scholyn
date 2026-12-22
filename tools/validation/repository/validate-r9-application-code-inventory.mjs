#!/usr/bin/env node
import path from 'node:path';
import { fromRoot } from '../../shared/paths.mjs';
import { exists, fileSize, readText, walkFiles } from '../../shared/filesystem.mjs';
import { readJson, sortObject, writeJson } from '../../shared/json.mjs';
import { error, errorList, info } from '../../shared/logger.mjs';
import { RETAINED_APPLICATION_MIRRORS, RETIRED_APPLICATION_ASSET_MIRRORS, isRetiredApplicationMirror } from '../../shared/application-mirror-policy.mjs';

const root = path.resolve(process.env.SCHOLYN_R9_ROOT || fromRoot());

const requiredScaffoldReadmes = [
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

const requiredPackageCommands = [
  'site:syntax',
  'site:validate',
  'test',
  'validate',
  'production:build'
];

const htmlScanSkipRoots = new Set([
  '.artifacts',
  '.git',
  '_site',
  'config',
  'content',
  'data',
  'docs',
  'node_modules',
  'public',
  'scripts',
  'src',
  'tests',
  'tools'
]);

const errors = [];
const warnings = [];

const scaffoldState = await checkRequiredFiles(requiredScaffoldReadmes, 'Required R9 application scaffold is missing');
const packageState = await inspectPackageCommands();
const htmlState = await inspectHtmlSurface();
const assetState = await inspectAssetSurface();
const referenceState = await inspectHtmlAssetReferences(htmlState.files);
const migrationPlan = buildMigrationPlan(htmlState.files, assetState.files);
const targetState = await inspectSourceMirrorState(migrationPlan);

if (!htmlState.fileCount) errors.push('No current source HTML files found; R9 cannot establish the active public route surface.');
if (!assetState.files.length) errors.push('No current assets/js or assets/css files found; R9 cannot establish front-end asset surface.');
if (referenceState.missingAssetReferences.length) {
  errors.push(`HTML files reference missing local assets: ${referenceState.missingAssetReferences.slice(0, 20).map(item => `${item.file} -> ${item.reference}`).join(', ')}`);
}
if (referenceState.tmpMissingAssetReferences.length) {
  warnings.push(`${referenceState.tmpMissingAssetReferences.length} missing asset reference(s) were found under tmp/ captured-source HTML and excluded from active application-code failure.`);
}
if (htmlState.groupCounts.tmp) {
  warnings.push(`${htmlState.groupCounts.tmp} tmp/ HTML file(s) are present in the source web root and should be reviewed before any application-code move.`);
}
if (assetState.largeJsFiles.length) {
  warnings.push(`${assetState.largeJsFiles.length} front-end JS asset(s) exceed the 40 KB warning threshold and should be modularized in R10.`);
}
if (assetState.largeCssFiles.length) {
  warnings.push(`${assetState.largeCssFiles.length} CSS asset(s) exceed the 30 KB warning threshold and should be modularized in R10.`);
}
if (migrationPlan.summary.targetCollisionCount) {
  errors.push(`R9 planned target paths are not unique: ${migrationPlan.summary.targetCollisions.map(item => item.targetPath).join(', ')}`);
}
if (targetState.presentTargetCount && targetState.missingTargetCount) {
  warnings.push(`R9 migration remains staged: ${targetState.presentTargetCount} retained copies, ${targetState.retiredTargetCount} deliberately retired paths, ${targetState.missingTargetCount} future targets not materialized.`);
}
if (targetState.unexpectedRetiredMirrors.length) errors.push(`Retired application mirrors were recreated: ${targetState.unexpectedRetiredMirrors.slice(0, 20).join(', ')}`);
if (targetState.hashMismatchCount) {
  errors.push(`R9 source mirror target hash mismatch(es): ${targetState.hashMismatches.slice(0, 20).map(item => item.targetPath).join(', ')}`);
}

const report = {
  schemaVersion: 1,
  status: errors.length ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  phase: 'R9 application code migration inventory',
  policy: 'R9 inventories active source-root HTML, JS and CSS, checks referenced parity copies, and prevents retired non-runtime mirrors from being regenerated. Public paths and canonical source files remain unchanged.',
  publicUrlPolicy: {
    sourceRoutesRemainInPlace: true,
    assetUrlsRemainInPlace: true,
    unchangedPublicPrefixes: ['/', '/careers/', '/exams/', '/universities/', '/institutions/', '/study-abroad/', '/assessment/', '/auth/', '/dashboard/'],
    productionReadersChangedByThisGuard: false
  },
  scaffoldState,
  packageState,
  htmlState,
  assetState,
  referenceState,
  targetState,
  migrationPlan,
  errors,
  warnings
};

await writeJson(rootPath('.artifacts', 'validation', 'r9-application-code-inventory.json'), report);

if (errors.length) {
  error(`R9 application code inventory validation failed with ${errors.length} error(s).`);
  errorList(errors);
  process.exit(1);
}

info('R9 application code inventory validation passed.');
info(`Source HTML files: ${htmlState.fileCount}; asset files: ${assetState.files.length}; missing asset refs: ${referenceState.missingAssetReferences.length}.`);
info(`Planned R9 targets: ${migrationPlan.summary.plannedTargetCount}; source mirror targets present: ${targetState.presentTargetCount}; route groups: ${Object.keys(htmlState.groupCounts).length}; warnings: ${warnings.length}.`);
info('Report: .artifacts/validation/r9-application-code-inventory.json');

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
  for (const name of missing) errors.push(`Required package command is missing before R9: ${name}`);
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

async function inspectHtmlSurface() {
  const filePaths = await walkFiles(root, {
    relativePath: relativeToMigrationRoot,
    shouldSkipDirectory: rel => htmlScanSkipRoots.has(firstSegment(rel)),
    includeFile: filePath => path.extname(filePath).toLowerCase() === '.html'
  });

  const files = [];
  for (const filePath of filePaths) {
    const rel = relativeToMigrationRoot(filePath);
    const text = await readText(filePath);
    files.push({
      file: rel,
      bytes: await fileSize(filePath),
      routeGroup: classifyHtmlGroup(rel),
      targetLane: targetLaneForHtml(rel),
      canonicalCount: countPattern(text, /<link\s+rel=["']canonical["']/gi),
      scriptTagCount: countPattern(text, /<script\b/gi),
      stylesheetTagCount: countPattern(text, /<link\b[^>]+rel=["']stylesheet["']/gi),
      noindex: /<meta\b[^>]+name=["']robots["'][^>]+noindex/i.test(text)
    });
  }

  const groupCounts = summarizeBy(files, 'routeGroup');
  const targetLaneCounts = summarizeBy(files, 'targetLane');
  const noindexCount = files.filter(item => item.noindex).length;

  return {
    fileCount: files.length,
    groupCounts,
    targetLaneCounts,
    noindexCount,
    files: files.sort((first, second) => first.file.localeCompare(second.file))
  };
}

async function inspectAssetSurface() {
  const files = [];
  for (const rootDir of ['assets/js', 'assets/css']) {
    const paths = await walkFiles(rootPath(rootDir), {
      relativePath: relativeToMigrationRoot,
      includeFile: filePath => ['.js', '.css'].includes(path.extname(filePath).toLowerCase())
    });
    for (const filePath of paths) {
      const rel = relativeToMigrationRoot(filePath);
      files.push({
        file: rel,
        extension: path.extname(filePath).toLowerCase(),
        bytes: await fileSize(filePath),
        targetLane: targetLaneForAsset(rel),
        moveRisk: classifyAssetMoveRisk(rel)
      });
    }
  }

  const largeJsFiles = files
    .filter(item => item.extension === '.js' && item.bytes > 40000)
    .sort((first, second) => second.bytes - first.bytes);
  const largeCssFiles = files
    .filter(item => item.extension === '.css' && item.bytes > 30000)
    .sort((first, second) => second.bytes - first.bytes);

  return {
    files: files.sort((first, second) => first.file.localeCompare(second.file)),
    byExtension: summarizeBy(files, 'extension'),
    byTargetLane: summarizeBy(files, 'targetLane'),
    byMoveRisk: summarizeBy(files, 'moveRisk'),
    largeJsFiles,
    largeCssFiles
  };
}

async function inspectHtmlAssetReferences(htmlFiles) {
  const references = [];
  const missingAssetReferences = [];
  const tmpMissingAssetReferences = [];
  const referencePattern = /\b(?:src|href)=["']([^"']+\.(?:js|css))(?:\?[^"']*)?["']/gi;

  for (const item of htmlFiles) {
    const text = await readText(rootPath(item.file));
    const htmlDir = path.dirname(item.file);
    for (const match of text.matchAll(referencePattern)) {
      const reference = match[1];
      const assetPath = normalizeAssetReference(reference, htmlDir);
      if (!assetPath) continue;
      const existsLocally = await exists(rootPath(assetPath));
      const row = {
        file: item.file,
        reference,
        assetPath,
        exists: existsLocally
      };
      references.push(row);
      if (!existsLocally && item.file.startsWith('tmp/')) tmpMissingAssetReferences.push(row);
      if (!existsLocally && !item.file.startsWith('tmp/')) missingAssetReferences.push(row);
    }
  }

  return {
    referenceCount: references.length,
    uniqueAssetReferences: unique(references.map(item => item.assetPath)).sort(),
    missingAssetReferences,
    tmpMissingAssetReferences,
    references: references.slice(0, 500)
  };
}

function buildMigrationPlan(htmlFiles, assetFiles) {
  const plannedTargets = [
    ...htmlFiles.map(item => ({
      sourceFile: item.file,
      sourceKind: 'html',
      targetPath: targetPathForHtml(item.file),
      targetLane: item.targetLane,
      routeGroup: item.routeGroup,
      action: isRetiredApplicationMirror(targetPathForHtml(item.file)) ? 'retired-copy' : 'plan-only'
    })),
    ...assetFiles.map(item => ({
      sourceFile: item.file,
      sourceKind: item.extension === '.js' ? 'javascript' : 'css',
      targetPath: targetPathForAsset(item.file),
      targetLane: item.targetLane,
      moveRisk: item.moveRisk,
      action: isRetiredApplicationMirror(targetPathForAsset(item.file)) ? 'retired-copy' : 'plan-only'
    }))
  ];

  const targetCollisions = findDuplicateValues(plannedTargets.map(item => item.targetPath))
    .map(targetPath => ({
      targetPath,
      sources: plannedTargets.filter(item => item.targetPath === targetPath).map(item => item.sourceFile)
    }));

  return {
    writeMode: false,
    productionFilesMoved: false,
    plannedTargets,
    summary: {
      plannedTargetCount: plannedTargets.length,
      bySourceKind: summarizeBy(plannedTargets, 'sourceKind'),
      byTargetLane: summarizeBy(plannedTargets, 'targetLane'),
      byAction: summarizeBy(plannedTargets, 'action'),
      targetCollisionCount: targetCollisions.length,
      targetCollisions
    }
  };
}

async function inspectSourceMirrorState(migrationPlan) {
  const presentTargets = [];
  const missingTargets = [];
  const hashMismatches = [];
  const retiredTargets = [];
  const unexpectedRetiredMirrors = new Set();
  const plannedByTarget = new Map(migrationPlan.plannedTargets.map(row => [row.targetPath, row]));

  for (const target of migrationPlan.plannedTargets) {
    if (isRetiredApplicationMirror(target.targetPath)) {
      retiredTargets.push(target.targetPath);
      if (await exists(rootPath(target.targetPath))) unexpectedRetiredMirrors.add(target.targetPath);
    } else if (!Object.hasOwn(RETAINED_APPLICATION_MIRRORS, target.targetPath)) {
      // No unreviewed second implementation should be materialized.
      if (await exists(rootPath(target.targetPath))) unexpectedRetiredMirrors.add(target.targetPath);
      else missingTargets.push(target.targetPath);
    }
  }

  // Check explicit retained contracts, including older alternate category paths.
  for (const [targetPath, sourceFile] of Object.entries(RETAINED_APPLICATION_MIRRORS)) {
    const source = rootPath(sourceFile);
    const target = rootPath(targetPath);
    const sourceExists = await exists(source);
    const targetExists = await exists(target);
    // Fixture roots contain only their own small representative source set.
    if (root !== fromRoot() && !sourceExists && !targetExists) continue;
    if (!sourceExists || !targetExists) {
      hashMismatches.push({ sourceFile, targetPath, reason: 'required parity source or copy missing' });
      continue;
    }
    const sourceHash = await hashFile(source);
    const targetHash = await hashFile(target);
    const hashMatches = sourceHash === targetHash;
    if (!hashMatches) hashMismatches.push({ sourceFile, targetPath, sourceHash, targetHash });
    presentTargets.push({
      sourceFile, targetPath,
      sourceKind: targetPath.endsWith('.html') ? 'html' : targetPath.endsWith('.css') ? 'css' : 'javascript',
      targetLane: plannedByTarget.get(targetPath)?.targetLane || 'retained-compatibility',
      sha1: targetHash, hashMatches
    });
  }

  // Detect orphaned generated snapshots with no current root route as well.
  const sourceFiles = await walkFiles(rootPath('src'), {
    relativePath: file => path.relative(root, file).split(path.sep).join('/'),
    includeFile: file => file.endsWith('.source.html')
  });
  for (const file of sourceFiles) {
    const relative = path.relative(root, file).split(path.sep).join('/');
    if (isRetiredApplicationMirror(relative)) unexpectedRetiredMirrors.add(relative);
  }
  for (const file of RETIRED_APPLICATION_ASSET_MIRRORS) {
    if (await exists(rootPath(file))) unexpectedRetiredMirrors.add(file);
  }

  return {
    plannedTargetCount: migrationPlan.plannedTargets.length,
    presentTargetCount: presentTargets.length,
    missingTargetCount: missingTargets.length,
    hashMismatchCount: hashMismatches.length,
    retiredTargetCount: retiredTargets.length,
    sourceMirrorComplete: false, // The genuine src/ migration remains a future phase.
    sourceOwnershipVerified: hashMismatches.length === 0 && unexpectedRetiredMirrors.size === 0,
    presentTargets, missingTargets, retiredTargets, hashMismatches,
    unexpectedRetiredMirrors: [...unexpectedRetiredMirrors].sort()
  };
}

function classifyHtmlGroup(rel) {
  const top = firstSegment(rel);
  if (!top || top.endsWith('.html')) return 'public';
  if (top === 'tmp') return 'tmp';
  if (['admin', 'dashboard'].includes(top)) return 'dashboard-admin';
  if (['student', 'school', 'counselor', 'university'].includes(top)) return `dashboard-${top}`;
  if (top === 'auth') return 'auth';
  if (top === 'assessment') return 'assessment';
  if (top === 'careers') return 'careers';
  if (top === 'exams') return 'exams';
  if (['universities', 'institutions'].includes(top)) return 'institutions';
  if (top === 'study-abroad') return 'study-abroad';
  if (top === 'compare') return 'comparison';
  if (['questions', 'faq', 'courses'].includes(top)) return 'public-content';
  if (['campus', 'experts', 'explore', 'saved', 'school-connect', 'university-connect'].includes(top)) return 'public';
  if (top.startsWith('counselor-')) return 'dashboard-counselor';
  return 'public';
}

function targetLaneForHtml(rel) {
  const group = classifyHtmlGroup(rel);
  if (group === 'auth') return 'src/features/authentication';
  if (group === 'assessment') return 'src/pages/assessment';
  if (group === 'careers') return careerHtmlLane(rel);
  if (group === 'exams') return examHtmlLane(rel);
  if (group === 'institutions') return institutionHtmlLane(rel);
  if (group === 'study-abroad') return studyAbroadHtmlLane(rel);
  if (group === 'comparison') return 'src/pages/careers/comparison';
  if (group.startsWith('dashboard-')) return `src/pages/dashboards/${group.replace('dashboard-', '')}`;
  if (group === 'public-content') return 'src/pages/public/search';
  if (group === 'tmp') return 'src/pages/public/search';
  return 'src/pages/public/home';
}

function careerHtmlLane(rel) {
  if (/careers\/(?:index\.html)?$/.test(rel) || rel === 'careers/index.html') return 'src/pages/careers/directory';
  if (/careers\/(?:guide|guides)\.html$/.test(rel)) return 'src/pages/careers/guides';
  if (/careers\/exam[s]?\.html$/.test(rel)) return 'src/pages/exams/directory';
  return 'src/pages/careers/detail';
}

function examHtmlLane(rel) {
  if (rel === 'exams/index.html') return 'src/pages/exams/directory';
  return 'src/pages/exams/detail';
}

function institutionHtmlLane(rel) {
  if (/\/index\.html$/.test(rel) && rel.split('/').length === 2) return 'src/pages/institutions/directory';
  if (/details\.html$/.test(rel)) return 'src/pages/institutions/detail';
  return 'src/pages/institutions/detail';
}

function studyAbroadHtmlLane(rel) {
  if (/study-abroad\/countries\//.test(rel)) return 'src/pages/study-abroad/countries';
  if (/study-abroad\/universit/.test(rel)) return 'src/pages/study-abroad/universities';
  if (/comparison/.test(rel)) return 'src/pages/study-abroad/comparison';
  return 'src/pages/study-abroad/programmes';
}

function targetPathForHtml(rel) {
  const lane = targetLaneForHtml(rel);
  return `${lane}/${rel.replace(/\.html$/i, '.source.html')}`;
}

function targetLaneForAsset(rel) {
  const name = path.basename(rel).toLowerCase();
  if (rel.endsWith('.css')) return cssTargetLane(name);
  return jsTargetLane(name);
}

function cssTargetLane(name) {
  if (/variable|token/.test(name)) return 'src/styles/tokens';
  if (/base|responsive|mobile/.test(name)) return 'src/styles/base';
  if (/component|card|filter|modal|pagination/.test(name)) return 'src/styles/components';
  if (/dashboard|role|product-scale/.test(name)) return 'src/styles/dashboards';
  return 'src/styles/pages';
}

function jsTargetLane(name) {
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

function targetPathForAsset(rel) {
  const lane = targetLaneForAsset(rel);
  return `${lane}/${path.basename(rel)}`;
}

function classifyAssetMoveRisk(rel) {
  const name = path.basename(rel).toLowerCase();
  if (/firebase|auth|login|logout|phone|dashboard|role|school|counselor|student/.test(name)) return 'high';
  if (/study-abroad|institution|university|career|exam|psychometric|planning/.test(name)) return 'medium';
  return 'low';
}

function normalizeAssetReference(reference, htmlDir) {
  if (/^(?:https?:)?\/\//i.test(reference)) return null;
  if (!/(^|\/|\.\.\/)assets\//.test(reference)) return null;
  const withoutHash = reference.split('#')[0].split('?')[0];
  let resolved;
  if (withoutHash.startsWith('/')) {
    resolved = withoutHash.slice(1);
  } else {
    resolved = path.posix.normalize(path.posix.join(htmlDir === '.' ? '' : htmlDir.replace(/\\/g, '/'), withoutHash));
  }
  const assetIndex = resolved.indexOf('assets/');
  if (assetIndex === -1) return null;
  return resolved.slice(assetIndex);
}

function firstSegment(rel) {
  return String(rel || '').split('/')[0];
}

function summarizeBy(items, key) {
  const counts = {};
  for (const item of items) {
    const value = item[key] || 'unknown';
    counts[value] = (counts[value] || 0) + 1;
  }
  return sortObject(counts);
}

function countPattern(text, pattern) {
  return (text.match(pattern) || []).length;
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

async function hashFile(filePath) {
  try {
    const crypto = await import('node:crypto');
    const fs = await import('node:fs/promises');
    const data = await fs.readFile(filePath);
    return crypto.createHash('sha1').update(data).digest('hex');
  } catch {
    return '';
  }
}

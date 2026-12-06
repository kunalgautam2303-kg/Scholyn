#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fromRoot } from '../../shared/paths.mjs';
import { exists, fileSize, readText, walkFiles } from '../../shared/filesystem.mjs';
import { readJson, sortObject, writeJson } from '../../shared/json.mjs';
import { error, errorList, info } from '../../shared/logger.mjs';

const root = path.resolve(process.env.SCHOLYN_R11_ROOT || fromRoot());

const requiredScaffoldReadmes = [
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

const requiredPackageCommands = [
  'repo:r11',
  'repo:r10',
  'repo:architecture',
  'site:syntax',
  'validate'
];

const imageExtensions = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.ico', '.avif']);
const fontExtensions = new Set(['.woff', '.woff2', '.ttf', '.otf']);
const staticAssetExtensions = new Set([...imageExtensions, ...fontExtensions, '.webmanifest']);
const referenceScanExtensions = new Set(['.html', '.css', '.js', '.json', '.webmanifest']);
const referenceScanSkipRoots = new Set([
  '.artifacts',
  '.git',
  '_site',
  'content',
  'data',
  'docs',
  'node_modules',
  'src',
  'tests'
]);

const errors = [];
const warnings = [];

const scaffoldState = await checkRequiredFiles(requiredScaffoldReadmes, 'Required R11 public asset scaffold is missing');
const packageState = await inspectPackageCommands();
const assetState = await inspectStaticAssets();
const referenceState = await inspectStaticAssetReferences();
const optimizationPlan = buildOptimizationPlan(assetState.sourceFiles);
const targetState = await inspectPublicTargetState(optimizationPlan);

if (!assetState.files.length) errors.push('No static image, icon, font, favicon or manifest assets found for R11 inventory.');
if (referenceState.missingActiveReferences.length) {
  errors.push(`Active files reference missing local static assets: ${referenceState.missingActiveReferences.slice(0, 20).map(item => `${item.file} -> ${item.reference}`).join(', ')}`);
}
if (optimizationPlan.summary.targetCollisionCount) {
  errors.push(`R11 planned target paths are not unique: ${optimizationPlan.summary.targetCollisions.map(item => item.targetPath).join(', ')}`);
}

if (assetState.imageWarningThresholdFiles.length) {
  warnings.push(`${assetState.imageWarningThresholdFiles.length} image asset(s) exceed the 500 KB warning threshold.`);
}
if (assetState.imagePreferredThresholdFiles.length) {
  warnings.push(`${assetState.imagePreferredThresholdFiles.length} image asset(s) exceed the 300 KB preferred size.`);
}
if (assetState.legacyAssetRootCount) {
  warnings.push(`${assetState.legacyAssetRootCount} static asset(s) still live under assets/; preserve existing public URLs until an asset copy or redirect layer proves parity.`);
}
if (assetState.rootStaticFiles.length) {
  warnings.push(`${assetState.rootStaticFiles.length} root-level static asset(s) should keep their current URLs until public/manifest or public/favicon compatibility is proven.`);
}
if (referenceState.tmpMissingReferences.length) {
  warnings.push(`${referenceState.tmpMissingReferences.length} missing static asset reference(s) were found under tmp/ captured-source files and excluded from active failure.`);
}
if (referenceState.missingRuntimeReferences.length) {
  warnings.push(`${referenceState.missingRuntimeReferences.length} missing JavaScript runtime static asset reference(s) need review before asset moves.`);
}
if (optimizationPlan.summary.rawTargetCollisionCount) {
  warnings.push(`${optimizationPlan.summary.rawTargetCollisionCount} raw target path collision(s) were made unique in the plan; review before any approved move.`);
}
if (assetState.duplicateHashGroups.length) {
  warnings.push(`${assetState.duplicateHashGroups.length} duplicate static asset hash group(s) can be deduplicated after reference parity is captured.`);
}
if (targetState.presentTargetCount && targetState.missingTargetCount) {
  warnings.push(`R11 public asset copy is partially materialized: ${targetState.presentTargetCount}/${targetState.plannedTargetCount} planned target file(s) are present.`);
}

const report = {
  schemaVersion: 1,
  status: errors.length ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  phase: 'R11 asset optimization inventory',
  policy: 'R11 inventories static images, icons, fonts, favicons and manifests, then plans optimized public/ targets without moving production files or rewriting public URLs.',
  compatibilityPolicy: {
    publicAssetUrlsUnchanged: true,
    productionAssetsMovedByThisGuard: false,
    assetReferencesRewrittenByThisGuard: false,
    generatedOutputParityRequiredBeforeRuntimeSwitch: true,
    currentAssetsRootKeptUntilCopyOrRedirectParity: true
  },
  thresholds: {
    imagePreferredBytes: 300000,
    imageWarningBytes: 500000,
    fontPreferredBytes: 300000
  },
  scaffoldState,
  packageState,
  assetState,
  referenceState,
  targetState,
  optimizationPlan,
  errors,
  warnings
};

await writeJson(rootPath('.artifacts', 'validation', 'r11-asset-optimization-inventory.json'), report);

if (errors.length) {
  error(`R11 asset optimization inventory validation failed with ${errors.length} error(s).`);
  errorList(errors);
  process.exit(1);
}

info('R11 asset optimization inventory validation passed.');
info(`Source static assets: ${assetState.sourceFileCount}; public target copies: ${targetState.presentTargetCount}; active references: ${referenceState.activeReferenceCount}; missing active refs: ${referenceState.missingActiveReferences.length}.`);
info(`Planned public targets: ${optimizationPlan.summary.plannedTargetCount}; oversized images: ${assetState.imageWarningThresholdFiles.length}; warnings: ${warnings.length}.`);
info('Report: .artifacts/validation/r11-asset-optimization-inventory.json');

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
  for (const name of missing) errors.push(`Required package command is missing before R11: ${name}`);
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

async function inspectStaticAssets() {
  const files = [];
  for (const scanRoot of ['assets', 'public']) {
    const paths = await walkFiles(rootPath(scanRoot), {
      relativePath: relativeToMigrationRoot,
      includeFile: (filePath, rel) => isStaticAssetFile(rel || relativeToMigrationRoot(filePath))
    });
    for (const filePath of paths) files.push(await describeStaticAsset(filePath));
  }

  for (const file of ['site.webmanifest', 'manifest.webmanifest', 'manifest.json', 'favicon.ico']) {
    const filePath = rootPath(file);
    if (await exists(filePath)) files.push(await describeStaticAsset(filePath));
  }

  const sorted = files
    .filter(Boolean)
    .sort((first, second) => first.file.localeCompare(second.file));

  const sourceFiles = sorted.filter(item => item.sourceRoot !== 'public');
  const publicTargetFiles = sorted.filter(item => item.sourceRoot === 'public');

  return {
    files: sorted,
    sourceFiles,
    publicTargetFiles,
    sourceFileCount: sourceFiles.length,
    publicTargetFileCount: publicTargetFiles.length,
    byKind: summarizeBy(sourceFiles, 'kind'),
    bySourceRoot: summarizeBy(sourceFiles, 'sourceRoot'),
    byTargetLane: summarizeBy(sourceFiles, 'targetLane'),
    byOptimizationPriority: summarizeBy(sourceFiles, 'optimizationPriority'),
    totalBytes: sourceFiles.reduce((sum, item) => sum + item.bytes, 0),
    publicTargetBytes: publicTargetFiles.reduce((sum, item) => sum + item.bytes, 0),
    imagePreferredThresholdFiles: sourceFiles.filter(item => item.kind === 'image' && item.bytes > 300000),
    imageWarningThresholdFiles: sourceFiles.filter(item => item.kind === 'image' && item.bytes > 500000),
    fontPreferredThresholdFiles: sourceFiles.filter(item => item.kind === 'font' && item.bytes > 300000),
    legacyAssetRootCount: sourceFiles.filter(item => item.sourceRoot === 'assets').length,
    rootStaticFiles: sourceFiles.filter(item => item.sourceRoot === 'root'),
    duplicateBasenameGroups: duplicateGroups(sourceFiles, item => item.basename.toLowerCase()),
    duplicateHashGroups: duplicateGroups(sourceFiles, item => item.sha1).filter(group => group.items.length > 1)
  };
}

async function describeStaticAsset(filePath) {
  const rel = relativeToMigrationRoot(filePath);
  const bytes = await fileSize(filePath);
  const kind = classifyAssetKind(rel);
  const targetLane = targetLaneForAsset(rel, kind);
  return {
    file: rel,
    basename: path.basename(rel),
    extension: path.extname(rel).toLowerCase(),
    bytes,
    sha1: await hashFile(filePath),
    kind,
    sourceRoot: sourceRootForRel(rel),
    targetLane,
    optimizationPriority: classifyOptimizationPriority(kind, bytes, rel),
    recommendedActions: recommendedActionsForAsset(kind, bytes, rel)
  };
}

async function inspectStaticAssetReferences() {
  const sourceFiles = await walkFiles(root, {
    relativePath: relativeToMigrationRoot,
    shouldSkipDirectory: rel => referenceScanSkipRoots.has(firstSegment(rel)),
    includeFile: filePath => referenceScanExtensions.has(path.extname(filePath).toLowerCase())
  });

  const references = [];
  const seen = new Set();
  for (const filePath of sourceFiles) {
    const rel = relativeToMigrationRoot(filePath);
    const text = await readText(filePath);
    for (const reference of extractStaticReferences(text)) {
      const normalized = normalizeAssetReference(reference, rel);
      if (!normalized) continue;
      const key = `${rel}\n${reference}\n${normalized.assetPath}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const existsLocally = await exists(rootPath(normalized.assetPath));
      references.push({
        file: rel,
        reference,
        assetPath: normalized.assetPath,
        resolution: normalized.resolution,
        exists: existsLocally,
        tmpCapturedSource: rel.startsWith('tmp/'),
        runtimeReference: normalized.runtimeReference
      });
    }
  }

  const missingRuntimeReferences = references.filter(item => !item.exists && item.runtimeReference && !item.tmpCapturedSource);
  const missingActiveReferences = references.filter(item => !item.exists && !item.runtimeReference && !item.tmpCapturedSource);
  const tmpMissingReferences = references.filter(item => !item.exists && item.tmpCapturedSource);
  const activeReferences = references.filter(item => !item.tmpCapturedSource);

  return {
    filesScanned: sourceFiles.length,
    referenceCount: references.length,
    activeReferenceCount: activeReferences.length,
    uniqueActiveAssetReferences: unique(activeReferences.map(item => item.assetPath)).sort(),
    byActiveAssetPath: topReferenceCounts(activeReferences),
    missingActiveReferences,
    missingRuntimeReferences,
    tmpMissingReferences,
    sampleReferences: [
      ...missingActiveReferences,
      ...missingRuntimeReferences,
      ...activeReferences.filter(item => item.exists).slice(0, 150),
      ...tmpMissingReferences.slice(0, 50)
    ]
  };
}

function buildOptimizationPlan(assetFiles) {
  const rawTargets = assetFiles.map(item => {
    const rawTargetPath = rawTargetPathForAsset(item);
    return {
      sourceFile: item.file,
      sourceKind: item.kind,
      rawTargetPath,
      targetPath: rawTargetPath,
      targetLane: item.targetLane,
      priority: item.optimizationPriority,
      action: actionForAsset(item),
      compatibility: compatibilityForAsset(item),
      recommendedActions: item.recommendedActions
    };
  });

  const plannedTargets = uniquifyTargetPaths(rawTargets);
  const targetCollisions = findDuplicateValues(plannedTargets.map(item => item.targetPath))
    .map(targetPath => ({
      targetPath,
      sources: plannedTargets.filter(item => item.targetPath === targetPath).map(item => item.sourceFile)
    }));
  const rawTargetCollisions = findDuplicateValues(rawTargets.map(item => item.rawTargetPath))
    .map(targetPath => ({
      targetPath,
      sources: rawTargets.filter(item => item.rawTargetPath === targetPath).map(item => item.sourceFile)
    }));

  return {
    writeMode: false,
    productionFilesMoved: false,
    assetReferencesRewritten: false,
    plannedTargets,
    summary: {
      plannedTargetCount: plannedTargets.length,
      bySourceKind: summarizeBy(plannedTargets, 'sourceKind'),
      byTargetLane: summarizeBy(plannedTargets, 'targetLane'),
      byPriority: summarizeBy(plannedTargets, 'priority'),
      byAction: summarizeBy(plannedTargets, 'action'),
      targetCollisionCount: targetCollisions.length,
      targetCollisions,
      rawTargetCollisionCount: rawTargetCollisions.length,
      rawTargetCollisions
    }
  };
}

async function inspectPublicTargetState(optimizationPlan) {
  const presentTargets = [];
  const missingTargets = [];
  const hashMismatches = [];

  for (const target of optimizationPlan.plannedTargets) {
    const sourcePath = rootPath(target.sourceFile);
    const targetPath = rootPath(target.targetPath);
    if (!(await exists(targetPath))) {
      missingTargets.push(target.targetPath);
      continue;
    }

    const sourceHash = await hashFile(sourcePath);
    const targetHash = await hashFile(targetPath);
    const hashMatches = sourceHash === targetHash;
    if (!hashMatches) {
      hashMismatches.push({
        sourceFile: target.sourceFile,
        targetPath: target.targetPath,
        sourceHash,
        targetHash
      });
    }
    presentTargets.push({
      sourceFile: target.sourceFile,
      targetPath: target.targetPath,
      sha1: targetHash,
      hashMatches
    });
  }

  return {
    plannedTargetCount: optimizationPlan.plannedTargets.length,
    presentTargetCount: presentTargets.length,
    missingTargetCount: missingTargets.length,
    hashMismatchCount: hashMismatches.length,
    publicAssetCopyComplete: optimizationPlan.plannedTargets.length > 0 &&
      missingTargets.length === 0 &&
      hashMismatches.length === 0,
    presentTargets,
    missingTargets,
    hashMismatches
  };
}

function isStaticAssetFile(rel) {
  const ext = path.extname(rel).toLowerCase();
  if (staticAssetExtensions.has(ext)) return true;
  if (ext === '.json' && isManifestPath(rel)) return true;
  return false;
}

function classifyAssetKind(rel) {
  const ext = path.extname(rel).toLowerCase();
  if (fontExtensions.has(ext)) return 'font';
  if (isManifestPath(rel)) return 'manifest';
  if (isFaviconPath(rel)) return 'favicon';
  if (rel.includes('/icons/') || rel.includes('\\icons\\')) return 'icon';
  if (imageExtensions.has(ext)) return 'image';
  return 'other';
}

function targetLaneForAsset(rel, kind = classifyAssetKind(rel)) {
  if (kind === 'font') return 'public/fonts';
  if (kind === 'manifest') return 'public/manifest';
  if (kind === 'favicon') return 'public/favicon';
  if (kind === 'icon') return 'public/icons';
  if (/career/i.test(rel)) return 'public/images/careers';
  if (/institution|university|college|aishe/i.test(rel)) return 'public/images/institutions';
  if (/study-abroad|abroad|visa|country|programme|program/i.test(rel)) return 'public/images/study-abroad';
  return 'public/images/brand';
}

function classifyOptimizationPriority(kind, bytes, rel) {
  if (kind === 'image' && bytes > 500000) return 'high';
  if (kind === 'image' && bytes > 300000) return 'medium';
  if (kind === 'font' && bytes > 300000) return 'medium';
  if (kind === 'manifest' && sourceRootForRel(rel) === 'root') return 'medium';
  if (firstSegment(rel) === 'assets') return 'low';
  return 'none';
}

function recommendedActionsForAsset(kind, bytes, rel) {
  if (kind === 'manifest') return ['validate-manifest-json', 'copy-to-public-manifest-after-url-compatibility'];
  if (kind === 'favicon') return ['copy-to-public-favicon-after-url-compatibility'];
  if (kind === 'font') return bytes > 300000 ? ['review-font-subset', 'keep-font-url-compatible'] : ['keep-font-url-compatible'];
  if (kind === 'icon') return ['minify-svg-if-safe', 'copy-to-public-icons-after-parity'];
  if (path.extname(rel).toLowerCase() === '.svg') return ['minify-svg-if-safe', 'copy-to-public-images-after-parity'];
  if (kind === 'image' && bytes > 500000) return ['lossless-optimize', 'generate-webp-review-copy', 'keep-original-public-url-compatible'];
  if (kind === 'image' && bytes > 300000) return ['lossless-optimize', 'review-webp-variant', 'keep-original-public-url-compatible'];
  if (kind === 'image') return ['copy-to-public-images-after-parity'];
  return ['inventory-only'];
}

function actionForAsset(item) {
  if (item.sourceRoot === 'public') return 'already-target';
  if (item.kind === 'manifest') return 'plan-public-manifest-copy';
  if (item.kind === 'favicon') return 'plan-public-favicon-copy';
  if (item.optimizationPriority === 'high') return 'plan-optimize-and-copy';
  return 'plan-copy-after-parity';
}

function compatibilityForAsset(item) {
  if (item.sourceRoot === 'public') return `${item.file} already lives under the target public static tree.`;
  return `Keep ${item.file} available at its current URL until the public/ copy, redirects or build output prove parity.`;
}

function rawTargetPathForAsset(item) {
  if (item.sourceRoot === 'public') return item.file;
  const ext = path.extname(item.file).toLowerCase();
  const name = safeBasename(item.file);

  if (item.kind === 'manifest') return `public/manifest/${name || 'site.webmanifest'}`;
  if (item.kind === 'favicon') return `public/favicon/${name || `favicon${ext || '.ico'}`}`;
  if (item.kind === 'font') return `public/fonts/${name}`;
  if (item.kind === 'icon') return `public/icons/${name}`;

  const lane = item.targetLane;
  if (item.file.startsWith('assets/illustrations/')) return `${lane}/illustrations/${name}`;
  if (item.file.startsWith('assets/images/')) {
    const afterImages = item.file.slice('assets/images/'.length);
    return `${lane}/${safePath(afterImages)}`;
  }
  if (item.file.startsWith('assets/')) return `${lane}/root-${name}`;
  return `${lane}/${name}`;
}

function uniquifyTargetPaths(targets) {
  const used = new Set();
  return targets.map(item => {
    if (!used.has(item.targetPath)) {
      used.add(item.targetPath);
      return item;
    }
    const parsed = path.posix.parse(item.targetPath);
    const uniqueName = `${safeSlug(item.sourceFile)}${parsed.ext || ''}`;
    const targetPath = path.posix.join(parsed.dir, uniqueName);
    used.add(targetPath);
    return { ...item, targetPath, deduplicatedTargetPath: true };
  });
}

function extractStaticReferences(text) {
  const references = [];
  const patterns = [
    /\b(?:src|href|content)=["']([^"']+)["']/gi,
    /\burl\(\s*["']?([^"')]+)["']?\s*\)/gi,
    /["']((?:(?:https?:)?\/\/(?:www\.)?scholyn\.in)?\/?[^"']+\.(?:png|jpe?g|webp|gif|svg|ico|avif|woff2?|ttf|otf|webmanifest)(?:[?#][^"']*)?)["']/gi
  ];
  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) {
      if (match[1]) references.push(match[1].trim());
    }
  }
  return unique(references);
}

function normalizeAssetReference(reference, sourceRel) {
  let value = String(reference || '').trim();
  if (!value || /^(?:data|mailto|tel|javascript):/i.test(value)) return null;
  value = value.split('#')[0].split('?')[0];
  value = value.replace(/^https?:\/\/(?:www\.)?scholyn\.in\//i, '/');
  value = value.replace(/^\/\/(?:www\.)?scholyn\.in\//i, '/');
  if (/^(?:https?:)?\/\//i.test(value)) return null;

  const normalizedSource = sourceRel.replace(/\\/g, '/');
  const sourceExtension = path.posix.extname(normalizedSource).toLowerCase();
  const runtimePublicPath = runtimeAssetPath(value, sourceExtension);
  if (runtimePublicPath) {
    return {
      assetPath: runtimePublicPath,
      resolution: 'javascript-runtime-public-path',
      runtimeReference: true
    };
  }

  let resolved;
  if (value.startsWith('/')) {
    resolved = value.slice(1);
  } else {
    const sourceDir = path.posix.dirname(normalizedSource);
    resolved = path.posix.normalize(path.posix.join(sourceDir === '.' ? '' : sourceDir, value));
  }
  if (!resolved || resolved.startsWith('../')) return null;
  if (!isStaticAssetReferencePath(resolved)) return null;
  return {
    assetPath: resolved,
    resolution: 'source-relative',
    runtimeReference: false
  };
}

function runtimeAssetPath(value, sourceExtension) {
  if (sourceExtension !== '.js') return null;
  const normalized = value.replace(/\\/g, '/').replace(/^\/+/, '');
  const assetIndex = normalized.indexOf('assets/');
  if (assetIndex === -1) return null;
  const candidate = path.posix.normalize(normalized.slice(assetIndex));
  if (!isStaticAssetReferencePath(candidate)) return null;
  return candidate;
}

function isStaticAssetReferencePath(rel) {
  const normalized = rel.replace(/\\/g, '/');
  const ext = path.posix.extname(normalized).toLowerCase();
  if (imageExtensions.has(ext) || fontExtensions.has(ext) || ext === '.webmanifest') return true;
  if (isManifestPath(normalized) || isFaviconPath(normalized)) return true;
  return /^assets\/(?:images|icons|fonts|illustrations)\//.test(normalized) || /^public\/(?:images|icons|fonts|favicon|manifest)\//.test(normalized);
}

function isManifestPath(rel) {
  const normalized = rel.replace(/\\/g, '/').toLowerCase();
  const base = path.posix.basename(normalized);
  return base === 'site.webmanifest' || base === 'manifest.webmanifest' || base === 'manifest.json';
}

function isFaviconPath(rel) {
  const normalized = rel.replace(/\\/g, '/').toLowerCase();
  return path.posix.basename(normalized) === 'favicon.ico' || normalized.includes('/favicon/');
}

async function hashFile(filePath) {
  try {
    const data = await fs.readFile(filePath);
    return crypto.createHash('sha1').update(data).digest('hex');
  } catch {
    return '';
  }
}

function duplicateGroups(items, keyFn) {
  const groups = new Map();
  for (const item of items) {
    const key = keyFn(item);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return [...groups.entries()]
    .filter(([, groupItems]) => groupItems.length > 1)
    .map(([key, groupItems]) => ({
      key,
      count: groupItems.length,
      items: groupItems.map(item => item.file)
    }))
    .sort((first, second) => second.count - first.count || first.key.localeCompare(second.key));
}

function topReferenceCounts(references) {
  const counts = new Map();
  for (const item of references) counts.set(item.assetPath, (counts.get(item.assetPath) || 0) + 1);
  return Object.fromEntries([...counts.entries()]
    .sort((first, second) => second[1] - first[1] || first[0].localeCompare(second[0]))
    .slice(0, 50));
}

function firstSegment(rel) {
  return String(rel || '').split('/')[0] || 'root';
}

function sourceRootForRel(rel) {
  const value = String(rel || '');
  return value.includes('/') ? firstSegment(value) : 'root';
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

function safePath(value) {
  return String(value || '')
    .split('/')
    .map(part => safeBasename(part))
    .filter(Boolean)
    .join('/');
}

function safeBasename(value) {
  const parsed = path.posix.parse(String(value || '').replace(/\\/g, '/'));
  const ext = parsed.ext.toLowerCase();
  const base = safeSlug(parsed.name);
  return `${base || 'asset'}${ext}`;
}

function safeSlug(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'asset';
}

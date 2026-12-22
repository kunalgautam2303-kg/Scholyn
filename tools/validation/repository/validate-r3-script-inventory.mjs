#!/usr/bin/env node
import crypto from 'node:crypto';
import path from 'node:path';
import { PATHS, fromRoot, relativeToRoot } from '../../shared/paths.mjs';
import { exists, fileSize, readText, walkFiles } from '../../shared/filesystem.mjs';
import { readJson, sortObject, writeJson } from '../../shared/json.mjs';
import { error, errorList, info } from '../../shared/logger.mjs';
import { CANONICAL_TOOL_MOVES, compatibilityEntryPoint } from '../../shared/core-tool-ownership.mjs';

const scriptReferenceRoots = [
  'package.json',
  '.github',
  'tests',
  'docs',
  'README.md'
];

const targetToolReadmes = [
  'tools/build/README.md',
  'tools/data/README.md',
  'tools/seo/README.md',
  'tools/validation/README.md',
  'tools/validation/repository/README.md',
  'tools/migrations/README.md',
  'tools/release/README.md',
  'tools/shared/paths.mjs'
];

const preservedScripts = [
  'generate',
  'validate',
  'build',
  'production:build',
  'data:validate',
  'site:validate',
  'site:syntax',
  'seo:validate',
  'test'
];

const errors = [];
const warnings = [];

const scriptFiles = await collectScriptFiles();
const scriptSet = new Set(scriptFiles.map(item => item.file));
const packageJson = await readJson(fromRoot('package.json'), {});
const packageScriptReferences = collectPackageScriptReferences(packageJson.scripts || {});
const repositoryReferences = await collectRepositoryScriptReferences();
const referencedScriptPaths = Array.from(new Set([
  ...packageScriptReferences.flatMap(item => item.references),
  ...repositoryReferences.map(item => item.scriptPath)
])).sort();
const missingReferencedScripts = referencedScriptPaths.filter(scriptPath => !scriptSet.has(scriptPath));
const targetReadmeState = await checkTargetReadmes();

for (const scriptPath of missingReferencedScripts) {
  errors.push(`Referenced script is missing: ${scriptPath}`);
}

for (const scriptName of preservedScripts) {
  if (!packageJson.scripts?.[scriptName]) {
    errors.push(`Core npm command is missing before R3 migration: ${scriptName}`);
  }
}

if (!scriptFiles.length) {
  errors.push('No scripts/ files found; R3 inventory cannot establish current script surface.');
}

const directReferenceCounts = countDirectReferences(repositoryReferences);
const migrationInventory = scriptFiles.map(item => ({
  ...item,
  targetCategory: classifyScript(item.file),
  referencedByPackageScripts: packageScriptReferences
    .filter(script => script.references.includes(item.file))
    .map(script => script.name),
  directReferenceCount: directReferenceCounts[item.file] || 0
}));

const categorySummary = summarizeCategories(migrationInventory);
const unmapped = migrationInventory.filter(item => item.targetCategory === 'tools/migrations/active');
if (unmapped.length) {
  warnings.push(`${unmapped.length} script(s) default to tools/migrations/active until reviewed.`);
}

const directReferencesOutsidePackage = repositoryReferences.filter(item => item.file !== 'package.json');
if (directReferencesOutsidePackage.length) {
  warnings.push(`${directReferencesOutsidePackage.length} direct scripts/ reference(s) outside package.json require compatibility handling before script moves.`);
}

const migrationMovePlan = await buildMigrationMovePlan(migrationInventory, directReferencesOutsidePackage);
const packageCommandMigrationPlan = buildPackageCommandMigrationPlan(packageScriptReferences, migrationMovePlan);
const movePlanSummary = summarizeMovePlan(migrationMovePlan, packageCommandMigrationPlan, directReferencesOutsidePackage);
const targetState = await inspectToolMirrorState(migrationMovePlan);
if (movePlanSummary.targetCollisionCount) {
  errors.push(`R3 planned target paths are not unique: ${movePlanSummary.targetCollisions.map(item => item.targetPath).join(', ')}`);
}
if (targetState.contentMismatchCount) {
  errors.push(`R3 tool mirror content mismatch(es): ${targetState.contentMismatches.slice(0, 20).map(item => item.targetPath).join(', ')}`);
}
if (scriptFiles.length) {
  warnings.push(`${scriptFiles.length - Object.keys(CANONICAL_TOOL_MOVES).length} scripts/ implementation file(s) remain canonical until migrated; ${Object.keys(CANONICAL_TOOL_MOVES).length} entry points forward to tools/.`);
}
if (targetState.presentTargetCount && targetState.missingTargetCount) {
  warnings.push(`R3 tool mirror is partially materialized: ${targetState.presentTargetCount}/${targetState.plannedTargetCount} planned target file(s) are present.`);
}

const report = {
  schemaVersion: 1,
  status: errors.length ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  phase: 'R3 scripts/tools migration inventory',
  policy: 'R3 must preserve npm command names and external references while scripts move into tools/. This inventory and move plan are preparatory and do not move implementation files.',
  scriptCount: scriptFiles.length,
  packageScriptCount: Object.keys(packageJson.scripts || {}).length,
  referencedScriptCount: referencedScriptPaths.length,
  missingReferencedScripts,
  preservedScripts,
  targetReadmeState,
  categorySummary,
  movePlanSummary,
  targetState,
  packageCommandMigrationPlan,
  directReferencesOutsidePackage: directReferencesOutsidePackage.slice(0, 250),
  packageScriptReferences,
  migrationMovePlan,
  migrationInventory,
  errors,
  warnings
};

await writeJson(fromRoot('.artifacts', 'validation', 'r3-script-inventory.json'), report);

if (errors.length) {
  error(`R3 script inventory validation failed with ${errors.length} error(s).`);
  errorList(errors);
  process.exit(1);
}

info('R3 script inventory validation passed.');
info(`Scripts inventoried: ${scriptFiles.length}; planned tool targets: ${migrationMovePlan.length}; tool mirrors present: ${targetState.presentTargetCount}.`);
info(`Direct non-package references: ${directReferencesOutsidePackage.length}; warnings: ${warnings.length}.`);
info('Report: .artifacts/validation/r3-script-inventory.json');

async function collectScriptFiles() {
  const files = await walkFiles(PATHS.scripts, {
    relativePath: relativeToRoot,
    includeFile: filePath => ['.mjs', '.js', '.sh', '.py'].includes(path.extname(filePath).toLowerCase())
  });

  const rows = await Promise.all(files.map(async filePath => ({
      file: relativeToRoot(filePath),
      extension: path.extname(filePath).toLowerCase(),
      bytes: await fileSize(filePath)
    })));

  return rows.sort((first, second) => first.file.localeCompare(second.file));
}

function collectPackageScriptReferences(scripts) {
  return Object.entries(scripts)
    .map(([name, command]) => ({
      name,
      command,
      references: extractScriptReferences(command)
    }))
    .filter(item => item.references.length)
    .sort((first, second) => first.name.localeCompare(second.name));
}

async function collectRepositoryScriptReferences() {
  const candidates = [];
  for (const root of scriptReferenceRoots) {
    const full = fromRoot(root);
    if (!(await exists(full))) continue;
    const files = (await isFilePath(full))
      ? [full]
      : await walkFiles(full, {
        relativePath: relativeToRoot,
        shouldSkipDirectory: rel => rel === '.git'
          || rel === 'node_modules'
          || rel === '_site'
          || rel === '.artifacts'
          || rel === '.seo',
        includeFile: (filePath) => ['.json', '.md', '.mjs', '.js', '.yml', '.yaml'].includes(path.extname(filePath).toLowerCase())
      });
    candidates.push(...files);
  }

  const references = [];
  for (const filePath of Array.from(new Set(candidates))) {
    const rel = relativeToRoot(filePath);
    const text = await readText(filePath);
    for (const scriptPath of extractScriptReferences(text)) {
      references.push({ file: rel, scriptPath });
    }
  }
  return references.sort((first, second) => first.file.localeCompare(second.file) || first.scriptPath.localeCompare(second.scriptPath));
}

async function checkTargetReadmes() {
  const missing = [];
  for (const target of targetToolReadmes) {
    if (!(await exists(fromRoot(target)))) missing.push(target);
  }
  for (const target of missing) errors.push(`Target tools scaffold is missing before R3: ${target}`);
  return {
    required: targetToolReadmes,
    missing
  };
}

function extractScriptReferences(text) {
  const references = new Set();
  const patterns = [
    /\bscripts\/[A-Za-z0-9._/-]+\.(?:mjs|js|sh|py)\b/g,
    /\bscripts\\[A-Za-z0-9._\\-]+\.(?:mjs|js|sh|py)\b/g
  ];
  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) {
      references.add(match[0].replace(/\\/g, '/'));
    }
  }
  return Array.from(references).sort();
}

function classifyScript(scriptPath) {
  const name = path.basename(scriptPath).toLowerCase();
  if (Object.hasOwn(CANONICAL_TOOL_MOVES, scriptPath)) return path.posix.dirname(CANONICAL_TOOL_MOVES[scriptPath]);
  if (scriptPath.startsWith('scripts/scholyn-seo/')) return 'tools/seo';
  if (name.includes('stage-generated') || name.includes('generated-output') || name.includes('phase3-seo-health')) return 'tools/release';
  if (name.includes('sitemap') || name.includes('seo') || name.includes('crawl') || name.includes('semantic-publication') || name.includes('library-depth')) return 'tools/seo';
  if (isSiteBuildScript(name)) return 'tools/build';
  if (isSiteValidationScript(name)) return 'tools/validation/site';
  if (name.includes('career')) return 'tools/data/careers';
  if (name.includes('exam')) return 'tools/data/exams';
  if (name.includes('study-abroad')) return 'tools/data/study-abroad';
  if (name.includes('institution') || name.includes('aishe') || name.includes('college') || name.includes('university') || name.includes('course') || name.includes('medical') || name.includes('aicte') || name.includes('coa') || name.includes('pack')) return 'tools/data/institutions';
  if (name.startsWith('build-') || name.startsWith('generate-') || name.startsWith('filter-') || name.startsWith('polish-')) return 'tools/build';
  if (name.includes('migrate') || name.includes('materialize') || name.startsWith('apply-')) return 'tools/migrations/active';
  if (name.includes('validate')) return 'tools/validation/content';
  return 'tools/migrations/active';
}

function countDirectReferences(references) {
  const counts = {};
  for (const reference of references) {
    counts[reference.scriptPath] = (counts[reference.scriptPath] || 0) + 1;
  }
  return counts;
}

function summarizeCategories(items) {
  const summary = {};
  for (const item of items) {
    summary[item.targetCategory] = (summary[item.targetCategory] || 0) + 1;
  }
  return sortObject(summary);
}

async function buildMigrationMovePlan(items, directReferences) {
  const directReferencesByScript = groupDirectReferencesByScript(directReferences);
  const rows = [];

  for (const item of items) {
    const targetPath = targetPathForScript(item.file, item.targetCategory);
    const directReferenceFiles = directReferencesByScript.get(item.file) || [];
    rows.push({
      sourcePath: item.file,
      targetPath,
      targetCategory: item.targetCategory,
      extension: item.extension,
      bytes: item.bytes,
      packageScriptsToUpdate: item.referencedByPackageScripts,
      directReferenceFiles,
      compatibilityWrapper: {
        required: true,
        path: item.file,
        kind: wrapperKindForExtension(item.extension),
        reason: directReferenceFiles.length
          ? 'Preserve direct tests, workflow or documentation references during the non-destructive move.'
          : 'Preserve local and external scripts/ entry points until all callers move to tools/.'
      },
      plannedCommands: {
        moveImplementation: `git mv ${item.file} ${targetPath}`,
        keepCompatibilityEntryPoint: compatibilityWrapperInstruction(item.file, targetPath, item.extension)
      },
      targetExists: await exists(fromRoot(targetPath))
    });
  }

  return rows.sort((first, second) => first.sourcePath.localeCompare(second.sourcePath));
}

function buildPackageCommandMigrationPlan(packageReferences, movePlan) {
  const targetBySource = new Map(movePlan.map(item => [item.sourcePath, item.targetPath]));
  return packageReferences.map(item => ({
    name: item.name,
    currentCommand: item.command,
    plannedCommand: replaceScriptReferences(item.command, targetBySource),
    references: item.references.map(sourcePath => ({
      sourcePath,
      targetPath: targetBySource.get(sourcePath) || null
    }))
  })).sort((first, second) => first.name.localeCompare(second.name));
}

function summarizeMovePlan(movePlan, packageCommandPlan, directReferences) {
  const targetCollisions = collectTargetCollisions(movePlan);
  const wrappersByKind = {};
  const movesByTargetRoot = {};
  for (const item of movePlan) {
    wrappersByKind[item.compatibilityWrapper.kind] = (wrappersByKind[item.compatibilityWrapper.kind] || 0) + 1;
    movesByTargetRoot[item.targetCategory] = (movesByTargetRoot[item.targetCategory] || 0) + 1;
  }

  return {
    plannedImplementationMoveCount: movePlan.length,
    compatibilityWrapperCount: movePlan.filter(item => item.compatibilityWrapper.required).length,
    packageCommandUpdateCount: packageCommandPlan.length,
    directReferenceUpdateCount: directReferences.length,
    existingTargetPathCount: movePlan.filter(item => item.targetExists).length,
    targetCollisionCount: targetCollisions.length,
    targetCollisions,
    wrappersByKind: sortObject(wrappersByKind),
    movesByTargetRoot: sortObject(movesByTargetRoot)
  };
}

async function inspectToolMirrorState(movePlan) {
  const presentTargets = [];
  const missingTargets = [];
  const contentMismatches = [];

  for (const item of movePlan) {
    const targetPath = fromRoot(item.targetPath);
    if (!(await exists(targetPath))) {
      if (Object.hasOwn(CANONICAL_TOOL_MOVES, item.sourcePath)) contentMismatches.push({sourcePath: item.sourcePath, targetPath: item.targetPath, reason: 'missing canonical implementation'});
      missingTargets.push(item.targetPath);
      continue;
    }

    const sourceText = await readText(fromRoot(item.sourcePath));
    const targetText = await readText(targetPath);
    const moved = CANONICAL_TOOL_MOVES[item.sourcePath] === item.targetPath;
    const expectedForwarder = moved ? compatibilityEntryPoint(item.sourcePath, item.targetPath) : compatibilityEntryPoint(item.targetPath, item.sourcePath);
    const mode = moved ? 'canonical-tool' : targetText === expectedForwarder ? 'legacy-forwarder' : 'byte-mirror';
    const contentMatches = moved ? sourceText === expectedForwarder && Boolean(targetText.trim()) && targetText !== compatibilityEntryPoint(item.targetPath, item.sourcePath) : targetText === expectedForwarder || sourceText === targetText;
    if (!contentMatches) {
      contentMismatches.push({
        sourcePath: item.sourcePath,
        targetPath: item.targetPath,
        expectedSha1: hashText(sourceText),
        actualSha1: hashText(targetText)
      });
    }

    presentTargets.push({
      sourcePath: item.sourcePath,
      targetPath: item.targetPath,
      targetCategory: item.targetCategory,
      sha1: hashText(targetText),
      contentMatches,
      mode
    });
  }

  return {
    plannedTargetCount: movePlan.length,
    presentTargetCount: presentTargets.length,
    missingTargetCount: missingTargets.length,
    contentMismatchCount: contentMismatches.length,
    toolMirrorComplete: movePlan.length > 0 &&
      missingTargets.length === 0 &&
      contentMismatches.length === 0,
    presentTargets,
    missingTargets,
    contentMismatches
  };
}

function groupDirectReferencesByScript(references) {
  const grouped = new Map();
  for (const reference of references) {
    const rows = grouped.get(reference.scriptPath) || [];
    rows.push(reference.file);
    grouped.set(reference.scriptPath, rows);
  }
  return new Map(Array.from(grouped.entries()).map(([scriptPath, files]) => [
    scriptPath,
    Array.from(new Set(files)).sort()
  ]));
}

function targetPathForScript(scriptPath, targetCategory) {
  const name = path.posix.basename(scriptPath);
  if (targetCategory === 'tools/seo') return `${seoTargetLane(name)}/${name}`;
  if (targetCategory === 'tools/data/institutions') return `${institutionDataTargetLane(name)}/${name}`;
  return `${targetCategory}/${name}`;
}

function seoTargetLane(name) {
  if (name.includes('sitemap')) return 'tools/seo/sitemap';
  if (name.startsWith('generate-')) return 'tools/seo/generate';
  if (name.includes('structured')) return 'tools/seo/structured-data';
  if (name.includes('validate') || name.includes('crawl') || name.includes('depth') || name.includes('health')) return 'tools/seo/validation';
  return 'tools/seo/publication';
}

function institutionDataTargetLane(name) {
  if (name.startsWith('import-') || name.startsWith('prepare-')) return 'tools/data/institutions/import';
  if (name.startsWith('validate-') || name.startsWith('detect-') || name.startsWith('check-') || name.startsWith('audit-') || name.startsWith('report-')) {
    return 'tools/data/institutions/validation';
  }
  if (name.includes('index') || name.includes('master') || name.includes('canonical')) return 'tools/data/institutions/index';
  if (name.includes('build-') || name.includes('run-') || name.includes('discover') || name.includes('enrich') || name.includes('queue') || name.includes('official-website')) {
    return 'tools/data/institutions/enrichment';
  }
  return 'tools/data/institutions/normalize';
}

function isSiteBuildScript(name) {
  return [
    'build-phase1-institution-site.mjs',
    'filter-public-institution-site.mjs',
    'generate-clean-public-pages.js',
    'polish-public-institution-pages.mjs'
  ].includes(name);
}

function isSiteValidationScript(name) {
  return name.includes('syntax')
    || name === 'validate-site.js'
    || name === 'validate-site.mjs'
    || name === 'validate-phase1-institution-site.mjs';
}

function wrapperKindForExtension(extension) {
  if (extension === '.sh') return 'bash-forwarder';
  if (extension === '.py') return 'python-runpy-forwarder';
  return 'node-esm-reexport';
}

function compatibilityWrapperInstruction(sourcePath, targetPath, extension) {
  if (extension === '.sh') return `${sourcePath} forwards argv to ${targetPath}`;
  if (extension === '.py') return `${sourcePath} runs ${targetPath} via runpy.run_path`;
  return `${sourcePath} re-exports from and imports ${targetPath}`;
}

function replaceScriptReferences(command, targetBySource) {
  let updated = command;
  for (const [sourcePath, targetPath] of targetBySource) {
    updated = updated
      .replaceAll(sourcePath, targetPath)
      .replaceAll(sourcePath.replaceAll('/', '\\'), targetPath.replaceAll('/', '\\'));
  }
  return updated;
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

function hashText(text) {
  return crypto.createHash('sha1').update(String(text || '')).digest('hex');
}

async function isFilePath(filePath) {
  try {
    const fs = await import('node:fs/promises');
    return (await fs.stat(filePath)).isFile();
  } catch {
    return false;
  }
}

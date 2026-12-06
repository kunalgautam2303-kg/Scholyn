#!/usr/bin/env node
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { PATHS, fromRoot, relativeToRoot } from '../../shared/paths.mjs';
import { exists, readText, walkFiles } from '../../shared/filesystem.mjs';
import { writeJson } from '../../shared/json.mjs';
import { error, errorList, info } from '../../shared/logger.mjs';

const migratedDocs = [
  ['PROJECT_CONTEXT.md', 'docs/project-context.md'],
  ['ROADMAP.md', 'docs/roadmap.md'],
  ['CHANGELOG.md', 'docs/changelog.md'],
  ['FIREBASE_SETUP.md', 'docs/firebase.md'],
  ['README_IMPLEMENTATION.md', 'docs/seo-implementation.md']
];

const requiredDocs = [
  'docs/architecture.md',
  'docs/migration-guide.md',
  'docs/repository-migration-status.md',
  'docs/data-model.md',
  'docs/institution-data-model.md',
  'docs/authentication.md',
  'docs/deployment.md',
  'docs/seo.md',
  'docs/contribution-guide.md'
];

const archivedLocalArtifacts = [
  ['.codex-qa/counselor-register-after.png', '.artifacts/archive/codex-qa/counselor-register-after.png'],
  ['.codex-qa/login-after.png', '.artifacts/archive/codex-qa/login-after.png'],
  ['.codex-qa/school-dashboard-mobile-after.png', '.artifacts/archive/codex-qa/school-dashboard-mobile-after.png'],
  ['.codex-qa/school-register-after.png', '.artifacts/archive/codex-qa/school-register-after.png'],
  ['.deployment/redeploy-2026-07-30.txt', '.artifacts/archive/deployment/redeploy-2026-07-30.txt']
];

const ignoredRoots = [
  '.artifacts/',
  '.codex-qa/',
  '.deployment/',
  '_site/'
];

const allowedRetiredDocReferenceFiles = new Set([
  'tools/validation/repository/validate-repository-architecture.mjs',
  'tools/validation/repository/validate-r2-documentation-artifacts.mjs',
  'data/national-official-page-enrichment-pack-18-audit.json'
]);

const errors = [];
const warnings = [];

const migratedDocState = await checkMigratedDocs();
const requiredDocState = await checkRequiredDocs();
const artifactState = await checkArchivedArtifacts();
const ignoreState = await checkIgnoreRules();
const trackedArtifactState = await checkTrackedArtifactRoots();
const retiredReferenceState = await checkRetiredDocReferences();

const report = {
  schemaVersion: 1,
  status: errors.length ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  phase: 'R2 documentation and generated/local artifact migration',
  policy: 'R2 moves documentation under docs/ and removes generated/local QA artifacts from tracked active roots without changing public routes, npm commands, Firebase behavior, SEO output or source data.',
  migratedDocState,
  requiredDocState,
  artifactState,
  ignoreState,
  trackedArtifactState,
  retiredReferenceState,
  errors,
  warnings
};

await writeJson(fromRoot('.artifacts', 'validation', 'r2-documentation-artifacts.json'), report);

if (errors.length) {
  error(`R2 documentation/artifact validation failed with ${errors.length} error(s).`);
  errorList(errors);
  process.exit(1);
}

info('R2 documentation/artifact validation passed.');
info(`Migrated docs: ${migratedDocState.migrated}; archived artifacts: ${artifactState.archived}; warnings: ${warnings.length}.`);
info('Report: .artifacts/validation/r2-documentation-artifacts.json');

async function checkMigratedDocs() {
  const items = [];
  for (const [oldPath, newPath] of migratedDocs) {
    const oldPresent = await exists(fromRoot(oldPath));
    const newPresent = await exists(fromRoot(newPath));
    items.push({ oldPath, newPath, oldPresent, newPresent });
    if (oldPresent) errors.push(`Retired root doc should be absent: ${oldPath}`);
    if (!newPresent) errors.push(`Migrated doc is missing: ${newPath}`);
  }
  return {
    total: migratedDocs.length,
    migrated: items.filter(item => !item.oldPresent && item.newPresent).length,
    items
  };
}

async function checkRequiredDocs() {
  const missing = [];
  for (const doc of requiredDocs) {
    if (!(await exists(fromRoot(doc)))) missing.push(doc);
  }
  for (const doc of missing) errors.push(`Required target documentation is missing: ${doc}`);
  return {
    total: requiredDocs.length,
    missing,
    present: requiredDocs.length - missing.length
  };
}

async function checkArchivedArtifacts() {
  const items = [];
  for (const [oldPath, archivePath] of archivedLocalArtifacts) {
    const oldPresent = await exists(fromRoot(oldPath));
    const archivePresent = await exists(fromRoot(archivePath));
    items.push({ oldPath, archivePath, oldPresent, archivePresent });
    if (oldPresent) errors.push(`Generated/local artifact should be removed from active tracked root: ${oldPath}`);
    if (!archivePresent) errors.push(`Archived local preservation copy is missing: ${archivePath}`);
  }
  return {
    total: archivedLocalArtifacts.length,
    archived: items.filter(item => !item.oldPresent && item.archivePresent).length,
    items
  };
}

async function checkIgnoreRules() {
  const gitignore = await readText(fromRoot('.gitignore'));
  const missing = [];
  for (const root of ignoredRoots) {
    if (!hasLine(gitignore, root)) missing.push(root);
  }
  for (const root of missing) errors.push(`.gitignore must ignore ${root}`);
  return {
    required: ignoredRoots,
    missing
  };
}

function hasLine(text, expectedLine) {
  return text.split(/\r?\n/).some(line => line.trim() === expectedLine);
}

async function checkTrackedArtifactRoots() {
  const roots = ['.codex-qa', '.deployment'];
  const state = {};
  for (const root of roots) {
    const tracked = gitLsFiles(root);
    const presentTracked = [];
    for (const file of tracked) {
      if (await exists(fromRoot(file))) presentTracked.push(file);
    }
    state[root] = {
      trackedCount: tracked.length,
      presentTrackedCount: presentTracked.length,
      pendingRemovalCount: tracked.length - presentTracked.length,
      presentTrackedFiles: presentTracked
    };
    if (presentTracked.length) {
      errors.push(`${root}/ still has ${presentTracked.length} present tracked generated/local artifact file(s).`);
    } else if (tracked.length) {
      warnings.push(`${root}/ has ${tracked.length} tracked generated/local artifact file(s) pending removal from Git.`);
    }
  }
  return state;
}

async function checkRetiredDocReferences() {
  const retiredNames = migratedDocs.map(([oldPath]) => oldPath);
  const candidates = await walkFiles(PATHS.root, {
    relativePath: relativeToRoot,
    shouldSkipDirectory: rel => rel === '.git'
      || rel === 'node_modules'
      || rel === '_site'
      || rel === '.artifacts'
      || rel === '.seo'
      || rel === 'tmp',
    includeFile: (filePath, rel) => isReferenceCandidate(filePath, rel)
  });

  const matches = [];
  for (const file of candidates) {
    const rel = relativeToRoot(file);
    const text = await readText(file);
    for (const retiredName of retiredNames) {
      if (text.includes(retiredName)) matches.push({ file: rel, retiredName });
    }
  }

  const unexpected = matches.filter(match => !allowedRetiredDocReferenceFiles.has(match.file));
  for (const match of unexpected) {
    errors.push(`Unexpected retired root-doc reference in ${match.file}: ${match.retiredName}`);
  }

  return {
    matches,
    unexpected
  };
}

function isReferenceCandidate(filePath, rel) {
  if (rel.startsWith('data/archive/')) return false;
  if (rel.startsWith('data/generated/')) return false;
  const ext = path.extname(filePath).toLowerCase();
  return ['.md', '.mjs', '.js', '.json', '.yml', '.yaml'].includes(ext);
}

function gitLsFiles(target) {
  const result = spawnSync('git', ['ls-files', target], {
    cwd: PATHS.root,
    encoding: 'utf8'
  });
  if (result.status !== 0) return [];
  return result.stdout.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
}

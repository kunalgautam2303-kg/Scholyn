#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fromRoot } from '../../shared/paths.mjs';
import { exists, readText } from '../../shared/filesystem.mjs';
import { readJson, sortObject, writeJson } from '../../shared/json.mjs';
import { error, errorList, info } from '../../shared/logger.mjs';

const root = path.resolve(process.env.SCHOLYN_R12_ROOT || fromRoot());

const requiredIgnorePatterns = [
  '_site/',
  '.artifacts/',
  '.codex-qa/',
  '.deployment/',
  'tmp/',
  'coverage/',
  'reports/generated/',
  '*.trace.json',
  'data/generated/institutions/universities.json',
  'data/**/*audit*.json',
  'data/**/coverage-report.json',
  'data/**/migration-report.json',
  'data/**/migration-conflicts.json'
];

const requiredPackageCommands = [
  'repo:r12',
  'repo:r11',
  'repo:surface',
  'generated:idempotence',
  'generated:assert-clean',
  'validate'
];

const currentGeneratedContractFiles = new Set([
  'data/generated/institutions/search-index.json',
  'data/generated/institutions/coverage-report.json',
  'data/generated/institutions/publication-index.json',
  'data/staging/institutions/aishe-enrichment-queue.json',
  'data/staging/institutions/aishe-enrichment-queue-summary.json',
  'data/staging/institutions/official-website-status-index.json',
  'data/staging/institutions/official-website-verification-summary.json',
  'data/staging/institutions/college-library-completion-audit.json',
  'data/generated/institutions/national-enrichment-index.json',
  'data/generated/institutions/national-enrichment-summary.json',
  'data/course-candidates.json',
  'data/course-candidate-summary.json',
  'data/generated/courses/discovery-index.json',
  '.seo/seo-manifest.json',
  '.seo/semantic-publication-audit.json'
]);

const seoAllowlistedReports = new Set([
  '.seo/seo-manifest.json',
  '.seo/semantic-publication-audit.json',
  '.seo/phase3-health.json'
]);

const errors = [];
const warnings = [];

const trackedFiles = await readTrackedFiles();
const ignoreState = await inspectIgnoreState();
const packageState = await inspectPackageCommands();
const stageScriptState = await inspectStageGeneratedScript();
const generatedTrackingState = inspectGeneratedTracking(trackedFiles);
const cleanupPlan = buildCleanupPlan(generatedTrackingState);

if (trackedFiles.error) errors.push(trackedFiles.error);
if (ignoreState.missing.length) errors.push(`R12 generated-output ignore policy is missing: ${ignoreState.missing.join(', ')}`);
if (packageState.missing.length) errors.push(`Required package command(s) missing before R12: ${packageState.missing.join(', ')}`);
if (!stageScriptState.stageScriptPresent) errors.push('Generated-output staging script is missing: scripts/stage-generated-output.sh');
if (generatedTrackingState.trackedBuildOutput.count) {
  errors.push(`Tracked production build output found under _site/: ${generatedTrackingState.trackedBuildOutput.sample.join(', ')}`);
}

if (generatedTrackingState.trackedLocalArtifacts.count) {
  warnings.push(`${generatedTrackingState.trackedLocalArtifacts.count} tracked local artifact file(s) should be untracked after owner-approved R12 cleanup.`);
}
if (generatedTrackingState.trackedGeneratedReports.count) {
  warnings.push(`${generatedTrackingState.trackedGeneratedReports.count} tracked generated audit/report file(s) should move to .artifacts/ or be untracked after ownership review.`);
}
if (generatedTrackingState.trackedSeoAllowlistedReports.count) {
  warnings.push(`${generatedTrackingState.trackedSeoAllowlistedReports.count} tracked .seo report file(s) remain allowlisted until SEO report consumers migrate to .artifacts/seo.`);
}
if (stageScriptState.gitAddAllUsages) {
  warnings.push(`Generated-output staging script still contains ${stageScriptState.gitAddAllUsages} git add -A usage(s); review during R13 governance cleanup before publishing changes.`);
}
if (generatedTrackingState.currentGeneratedContractTracked.count) {
  warnings.push(`${generatedTrackingState.currentGeneratedContractTracked.count} tracked generated contract file(s) are still part of the current build/publication workflow and require parity evidence before untracking.`);
}

const report = {
  schemaVersion: 1,
  status: errors.length ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  phase: 'R12 generated-file tracking inventory',
  policy: 'R12 inventories tracked generated output, local artifacts and generated reports, then plans owner-approved untracking or .artifacts/ migration without modifying the Git index.',
  compatibilityPolicy: {
    gitIndexChangedByThisGuard: false,
    productionFilesRemovedByThisGuard: false,
    publicGeneratedOutputUntrackedByThisGuard: false,
    generatedOutputParityRequiredBeforeUntrackingCurrentContracts: true,
    ownerApprovalRequiredForGitRmCached: true
  },
  ignoreState,
  packageState,
  stageScriptState,
  trackedFileState: {
    source: trackedFiles.source,
    totalTrackedFiles: trackedFiles.files.length
  },
  generatedTrackingState,
  cleanupPlan,
  errors,
  warnings
};

await writeJson(rootPath('.artifacts', 'validation', 'r12-generated-tracking-inventory.json'), report);

if (errors.length) {
  error(`R12 generated-file tracking inventory validation failed with ${errors.length} error(s).`);
  errorList(errors);
  process.exit(1);
}

info('R12 generated-file tracking inventory validation passed.');
info(`Tracked files: ${trackedFiles.files.length}; local artifacts: ${generatedTrackingState.trackedLocalArtifacts.count}; generated reports: ${generatedTrackingState.trackedGeneratedReports.count}.`);
info(`Current generated contracts: ${generatedTrackingState.currentGeneratedContractTracked.count}; planned cleanup candidates: ${cleanupPlan.summary.plannedCandidateCount}; warnings: ${warnings.length}.`);
info('Report: .artifacts/validation/r12-generated-tracking-inventory.json');

function rootPath(...segments) {
  return path.join(root, ...segments);
}

async function readTrackedFiles() {
  if (process.env.SCHOLYN_R12_TRACKED_FILE_LIST) {
    const text = await readText(process.env.SCHOLYN_R12_TRACKED_FILE_LIST);
    return {
      source: 'fixture-file-list',
      files: normalizeLines(text),
      error: ''
    };
  }

  const result = spawnSync('git', ['ls-files'], {
    cwd: root,
    encoding: 'utf8',
    windowsHide: true
  });

  if (result.status !== 0) {
    return {
      source: 'git-ls-files',
      files: [],
      error: `git ls-files failed: ${result.stderr || result.stdout || `exit ${result.status}`}`
    };
  }

  return {
    source: 'git-ls-files',
    files: normalizeLines(result.stdout),
    error: ''
  };
}

async function inspectIgnoreState() {
  const gitignorePath = rootPath('.gitignore');
  const text = await readText(gitignorePath);
  const lines = normalizeLines(text)
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('#'));
  const present = requiredIgnorePatterns.filter(pattern => lines.includes(pattern));
  const missing = requiredIgnorePatterns.filter(pattern => !lines.includes(pattern));
  return {
    filePresent: await exists(gitignorePath),
    required: requiredIgnorePatterns,
    present,
    missing,
    presentCount: present.length,
    requiredCount: requiredIgnorePatterns.length
  };
}

async function inspectPackageCommands() {
  const packageJson = await readJson(rootPath('package.json'), {});
  const scripts = packageJson.scripts || {};
  const missing = requiredPackageCommands.filter(name => !scripts[name]);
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

async function inspectStageGeneratedScript() {
  const stagePath = rootPath('scripts', 'stage-generated-output.sh');
  const assertPath = rootPath('scripts', 'assert-generated-output-clean.sh');
  const idempotencePath = rootPath('scripts', 'check-generated-output-idempotence.sh');
  const text = await readText(stagePath);
  const quotedPaths = unique([...text.matchAll(/"([^"]+)"/g)].map(match => match[1]))
    .filter(value => looksLikeRepositoryPath(value))
    .sort();
  return {
    stageScriptPresent: await exists(stagePath),
    assertCleanScriptPresent: await exists(assertPath),
    idempotenceScriptPresent: await exists(idempotencePath),
    gitAddAllUsages: countPattern(text, /\bgit\s+add\s+-A\b/g),
    quotedRepositoryPaths: quotedPaths,
    quotedRepositoryPathCount: quotedPaths.length,
    currentGeneratedContractReferences: quotedPaths.filter(value => currentGeneratedContractFiles.has(value))
  };
}

function inspectGeneratedTracking(trackedFiles) {
  const files = trackedFiles.files.map(normalizePath).filter(Boolean);
  const trackedBuildOutput = files.filter(file => file.startsWith('_site/'));
  const trackedLocalArtifacts = files.filter(isTrackedLocalArtifact);
  const trackedGeneratedReports = files.filter(isGeneratedReportPath);
  const trackedSeoAllowlistedReports = files.filter(file => seoAllowlistedReports.has(file));
  const currentGeneratedContractTracked = files.filter(file => currentGeneratedContractFiles.has(file));
  const generatedMasterTracked = files.filter(file => file === 'data/generated/institutions/universities.json');

  return {
    trackedBuildOutput: summarizePaths(trackedBuildOutput),
    trackedLocalArtifacts: summarizePaths(trackedLocalArtifacts),
    trackedGeneratedReports: summarizePaths(trackedGeneratedReports),
    trackedSeoAllowlistedReports: summarizePaths(trackedSeoAllowlistedReports),
    currentGeneratedContractTracked: summarizePaths(currentGeneratedContractTracked),
    generatedMasterTracked: summarizePaths(generatedMasterTracked),
    byCandidateKind: sortObject({
      buildOutput: trackedBuildOutput.length,
      localArtifacts: trackedLocalArtifacts.length,
      generatedReports: trackedGeneratedReports.length,
      seoAllowlistedReports: trackedSeoAllowlistedReports.length,
      currentGeneratedContracts: currentGeneratedContractTracked.length,
      ignoredGeneratedMasters: generatedMasterTracked.length
    }),
    byTopLevelRoot: summarizeTopLevelRoots([
      ...trackedBuildOutput,
      ...trackedLocalArtifacts,
      ...trackedGeneratedReports,
      ...trackedSeoAllowlistedReports,
      ...currentGeneratedContractTracked,
      ...generatedMasterTracked
    ])
  };
}

function buildCleanupPlan(state) {
  const candidates = unique([
    ...state.trackedLocalArtifacts.paths,
    ...state.trackedGeneratedReports.paths,
    ...state.generatedMasterTracked.paths
  ]);
  const plannedActions = candidates.map(file => ({
    sourceFile: file,
    candidateKind: cleanupCandidateKind(file),
    proposedAction: proposedActionForCandidate(file),
    targetArtifactPath: targetArtifactPathForCandidate(file),
    requiresOwnerApproval: true,
    action: 'plan-only'
  }));

  return {
    writeMode: false,
    gitIndexChanged: false,
    productionFilesDeleted: false,
    plannedActions,
    summary: {
      plannedCandidateCount: plannedActions.length,
      byCandidateKind: summarizeBy(plannedActions, 'candidateKind'),
      byProposedAction: summarizeBy(plannedActions, 'proposedAction'),
      ownerApprovalRequiredCount: plannedActions.filter(item => item.requiresOwnerApproval).length
    }
  };
}

function isTrackedLocalArtifact(file) {
  return [
    '.artifacts/',
    '.codex-qa/',
    '.deployment/',
    'tmp/',
    'coverage/',
    'reports/generated/',
    'post-deploy-qa/',
    'phase3-edge-qa/',
    'phase4-live-qa/'
  ].some(prefix => file.startsWith(prefix));
}

function isGeneratedReportPath(file) {
  const lower = file.toLowerCase();
  if (!lower.endsWith('.json')) return false;
  if (seoAllowlistedReports.has(file)) return true;
  if (!lower.startsWith('data/')) return false;
  return /audit/.test(lower) ||
    lower.endsWith('/coverage-report.json') ||
    lower.endsWith('/migration-report.json') ||
    lower.endsWith('/migration-conflicts.json') ||
    lower.endsWith('/validation-report.json');
}

function cleanupCandidateKind(file) {
  if (file.startsWith('_site/')) return 'build-output';
  if (isTrackedLocalArtifact(file)) return 'local-artifact';
  if (file === 'data/generated/institutions/universities.json') return 'ignored-generated-master';
  if (seoAllowlistedReports.has(file)) return 'seo-report';
  if (isGeneratedReportPath(file)) return 'generated-report';
  return 'generated-candidate';
}

function proposedActionForCandidate(file) {
  if (isTrackedLocalArtifact(file)) return 'untrack-after-archive-confirmation';
  if (file === 'data/generated/institutions/universities.json') return 'untrack-generated-master-after-parity';
  if (seoAllowlistedReports.has(file)) return 'migrate-to-artifacts-seo-after-consumer-parity';
  if (isGeneratedReportPath(file)) return 'migrate-to-artifacts-audits-after-owner-review';
  return 'review-before-untracking';
}

function targetArtifactPathForCandidate(file) {
  if (isTrackedLocalArtifact(file)) return `.artifacts/archive/${file}`;
  if (seoAllowlistedReports.has(file)) return `.artifacts/seo/${path.posix.basename(file)}`;
  if (isGeneratedReportPath(file)) return `.artifacts/audits/${file}`;
  return `.artifacts/reports/${file}`;
}

function summarizePaths(paths) {
  const sorted = unique(paths).sort();
  return {
    count: sorted.length,
    paths: sorted,
    sample: sorted.slice(0, 50)
  };
}

function summarizeTopLevelRoots(paths) {
  const counts = {};
  for (const file of unique(paths)) {
    const rootName = firstSegment(file);
    counts[rootName] = (counts[rootName] || 0) + 1;
  }
  return sortObject(counts);
}

function summarizeBy(items, key) {
  const counts = {};
  for (const item of items) {
    const value = item[key] || 'unknown';
    counts[value] = (counts[value] || 0) + 1;
  }
  return sortObject(counts);
}

function looksLikeRepositoryPath(value) {
  return /^[A-Za-z0-9._/-]+$/.test(value) &&
    /^(?:\.seo|_site|data|careers|exams|colleges|universities|courses|questions|compare|guides|sitemap)/.test(value);
}

function normalizeLines(text) {
  return String(text || '')
    .split(/\r?\n/)
    .map(value => value.trim())
    .filter(Boolean);
}

function normalizePath(file) {
  return String(file || '').replace(/\\/g, '/').replace(/^\.\//, '');
}

function firstSegment(file) {
  return String(file || '').split('/')[0] || 'root';
}

function countPattern(text, pattern) {
  return (String(text || '').match(pattern) || []).length;
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

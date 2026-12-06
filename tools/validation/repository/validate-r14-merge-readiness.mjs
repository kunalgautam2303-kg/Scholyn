#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fromRoot } from '../../shared/paths.mjs';
import { exists } from '../../shared/filesystem.mjs';
import { readJson, writeJson } from '../../shared/json.mjs';
import { error, errorList, info } from '../../shared/logger.mjs';

const root = path.resolve(process.env.SCHOLYN_R14_ROOT || fromRoot());

const requiredPackageCommands = [
  'repo:r14',
  'repo:r13',
  'repo:r12',
  'repo:surface',
  'repo:architecture',
  'site:syntax',
  'site:validate',
  'validate',
  'production:build',
  'generated:idempotence',
  'generated:assert-clean'
];

const requiredReports = [
  ['repository-architecture.json', 'Repository architecture'],
  ['public-surface.json', 'Source public surface'],
  ['public-surface-site.json', 'Generated site public surface'],
  ['r2-documentation-artifacts.json', 'R2 documentation/artifacts'],
  ['r3-script-inventory.json', 'R3 script inventory'],
  ['r3-tool-mirror-copy.json', 'R3 tool mirror'],
  ['r3-script-move-fixture.json', 'R3 script fixture'],
  ['r4-test-inventory.json', 'R4 test inventory'],
  ['r4-test-mirror-copy.json', 'R4 test mirror'],
  ['r4-test-move-fixture.json', 'R4 test fixture'],
  ['r5-path-config.json', 'R5 path/config'],
  ['r5-path-refactor-fixture.json', 'R5 path fixture'],
  ['r6-institution-architecture.json', 'R6 institution architecture'],
  ['r7-institution-directory-plan.json', 'R7 directory plan'],
  ['r7-institution-directory-write-fixture.json', 'R7 directory fixture'],
  ['r7-institution-content.json', 'R7 content validation'],
  ['r7-institution-details-plan.json', 'R7 details plan'],
  ['r7-institution-details-write-fixture.json', 'R7 details fixture'],
  ['r8-domain-data-architecture.json', 'R8 domain data'],
  ['r8-domain-data-fixture.json', 'R8 domain fixture'],
  ['r9-application-code-inventory.json', 'R9 application code'],
  ['r9-source-mirror-copy.json', 'R9 source mirror'],
  ['r9-application-code-fixture.json', 'R9 application fixture'],
  ['r10-modularization-inventory.json', 'R10 modularization'],
  ['r10-modularization-fixture.json', 'R10 modularization fixture'],
  ['r11-asset-optimization-inventory.json', 'R11 asset optimization'],
  ['r11-public-asset-copy.json', 'R11 public asset copy'],
  ['r11-asset-optimization-fixture.json', 'R11 asset fixture'],
  ['r12-generated-tracking-inventory.json', 'R12 generated tracking'],
  ['r12-generated-tracking-fixture.json', 'R12 generated tracking fixture'],
  ['r13-governance-inventory.json', 'R13 governance'],
  ['r13-governance-fixture.json', 'R13 governance fixture']
];

const requiredInstitutionFeatureModules = [
  'src/features/institutions/index.js',
  'src/features/institutions/institution-loader.js',
  'src/features/institutions/institution-overview.js',
  'src/features/institutions/institution-courses.js',
  'src/features/institutions/institution-fees.js',
  'src/features/institutions/institution-admissions.js',
  'src/features/institutions/institution-placements.js',
  'src/features/institutions/institution-ranking.js',
  'src/features/institutions/institution-scholarships.js',
  'src/features/institutions/institution-facilities.js',
  'src/features/institutions/institution-evidence.js'
];

const errors = [];
const warnings = [];

const packageState = await inspectPackageCommands();
const reportState = await inspectRequiredReports();
const gitState = await inspectGitState();
const approvalState = inspectApprovalState();
const parityState = inspectParityState(reportState);
const phaseCompletionState = inspectPhaseCompletionState(reportState);
const mergeReadiness = buildMergeReadiness({
  packageState,
  reportState,
  gitState,
  approvalState,
  parityState,
  phaseCompletionState
});

if (packageState.missing.length) errors.push(`Required package command(s) missing before R14: ${packageState.missing.join(', ')}`);
if (reportState.missingReports.length) errors.push(`Required validation report(s) missing before R14: ${reportState.missingReports.map(item => item.file).join(', ')}`);
if (reportState.failedReports.length) errors.push(`Required validation report(s) failed before R14: ${reportState.failedReports.map(item => `${item.file}:${item.status}`).join(', ')}`);
if (gitState.error) errors.push(gitState.error);

if (!mergeReadiness.ready) warnings.push(`R14 merge readiness is not achieved: ${mergeReadiness.blockers.length} blocker(s) remain.`);
if (phaseCompletionState.planOnlyBlockers.length) warnings.push(`${phaseCompletionState.planOnlyBlockers.length} phase(s) still have plan-only or compatibility-only migration blockers.`);
if (!approvalState.allApproved) warnings.push('Owner approvals for staging, commit, push and PR creation are not recorded in this environment.');
if (!gitState.clean) warnings.push(`Working tree is not clean: ${gitState.statusSummary.totalChanges} tracked/untracked status entrie(s) found.`);
if (!parityState.siteComparisonMatched) warnings.push('Generated _site public-surface comparison evidence is not yet matched for R14.');

const report = {
  schemaVersion: 2,
  status: errors.length ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  phase: 'R14 merge/parity readiness audit',
  policy: 'R14 audits whether the repository is ready for owner-approved staging, commit, push and pull request after full production parity validation. Structural modularization may complete before a later runtime rewrite; public URLs and legacy runtime entry points remain unchanged until parity-proven cutover.',
  compatibilityPolicy: {
    gitIndexChangedByThisGuard: false,
    githubWritesPerformedByThisGuard: false,
    prCreatedByThisGuard: false,
    mergePerformedByThisGuard: false,
    ownerApprovalRequiredForStageCommitPushPr: true,
    runtimeRefactorRequiredForRepositoryRestructure: false
  },
  packageState,
  reportState,
  gitState,
  approvalState,
  parityState,
  phaseCompletionState,
  mergeReadiness,
  errors,
  warnings
};

await writeJson(rootPath('.artifacts', 'validation', 'r14-merge-readiness.json'), report);

if (errors.length) {
  error(`R14 merge readiness audit failed with ${errors.length} audit error(s).`);
  errorList(errors);
  process.exit(1);
}

info('R14 merge readiness audit completed.');
info(`Required reports: ${reportState.passedReports.length}/${requiredReports.length} passed; parity source compare: ${parityState.sourceComparisonMatched ? 'matched' : 'missing'}; site compare: ${parityState.siteComparisonMatched ? 'matched' : 'missing'}.`);
info(`Merge ready: ${mergeReadiness.ready ? 'yes' : 'no'}; blockers: ${mergeReadiness.blockers.length}; warnings: ${warnings.length}.`);
info('Report: .artifacts/validation/r14-merge-readiness.json');

function rootPath(...segments) {
  return path.join(root, ...segments);
}

async function inspectPackageCommands() {
  const packageJson = await readJson(rootPath('package.json'), {});
  const scripts = packageJson.scripts || {};
  const missing = requiredPackageCommands.filter(name => !scripts[name]);
  return {
    packageScriptCount: Object.keys(scripts).length,
    required: requiredPackageCommands.map(name => ({ name, present: Boolean(scripts[name]), command: scripts[name] || '' })),
    missing
  };
}

async function inspectRequiredReports() {
  const reports = [];
  for (const [file, label] of requiredReports) {
    const reportPath = rootPath('.artifacts', 'validation', file);
    const present = await exists(reportPath);
    const json = present ? await readJson(reportPath, null) : null;
    reports.push({
      file,
      label,
      present,
      status: json?.status || '',
      phase: json?.phase || '',
      generatedAt: json?.generatedAt || '',
      hasWarnings: Array.isArray(json?.warnings) && json.warnings.length > 0,
      warningCount: Array.isArray(json?.warnings) ? json.warnings.length : 0,
      hasComparison: Boolean(json?.comparison),
      comparisonStatus: json?.comparison?.status || ''
    });
  }
  return {
    totalRequiredReports: requiredReports.length,
    reports,
    missingReports: reports.filter(item => !item.present),
    passedReports: reports.filter(item => item.present && item.status === 'passed'),
    failedReports: reports.filter(item => item.present && item.status && item.status !== 'passed'),
    warningReportCount: reports.filter(item => item.hasWarnings).length
  };
}

async function inspectGitState() {
  if (process.env.SCHOLYN_R14_GIT_STATE_FILE) {
    const fixture = await readJson(process.env.SCHOLYN_R14_GIT_STATE_FILE, {});
    return normalizeGitState({
      branch: fixture.branch || '',
      upstream: fixture.upstream || '',
      remote: fixture.remote || '',
      stagedFiles: fixture.stagedFiles || [],
      unstagedFiles: fixture.unstagedFiles || [],
      untrackedFiles: fixture.untrackedFiles || [],
      porcelain: fixture.porcelain || [],
      error: fixture.error || ''
    });
  }

  const branch = runGit(['rev-parse', '--abbrev-ref', 'HEAD']).stdout.trim();
  const upstreamResult = runGit(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}']);
  const remote = runGit(['remote', 'get-url', 'origin']).stdout.trim();
  const stagedFiles = normalizeLines(runGit(['diff', '--cached', '--name-only']).stdout);
  const unstagedFiles = normalizeLines(runGit(['diff', '--name-only']).stdout);
  const untrackedFiles = normalizeLines(runGit(['ls-files', '--others', '--exclude-standard']).stdout);
  const porcelain = normalizeLines(runGit(['status', '--porcelain=v1']).stdout);

  return normalizeGitState({
    branch,
    upstream: upstreamResult.status === 0 ? upstreamResult.stdout.trim() : '',
    remote,
    stagedFiles,
    unstagedFiles,
    untrackedFiles,
    porcelain,
    error: ''
  });
}

function normalizeGitState(value) {
  const stagedFiles = value.stagedFiles || [];
  const unstagedFiles = value.unstagedFiles || [];
  const untrackedFiles = value.untrackedFiles || [];
  const porcelain = value.porcelain || [];
  const statusSummary = {
    staged: stagedFiles.length,
    unstaged: unstagedFiles.length,
    untracked: untrackedFiles.length,
    porcelain: porcelain.length,
    totalChanges: new Set([...stagedFiles, ...unstagedFiles, ...untrackedFiles, ...porcelain.map(line => line.slice(3).trim()).filter(Boolean)]).size
  };
  return {
    branch: value.branch || '',
    upstream: value.upstream || '',
    remote: value.remote || '',
    clean: statusSummary.totalChanges === 0,
    hasUpstream: Boolean(value.upstream),
    stagedFiles,
    unstagedFiles,
    untrackedFiles,
    porcelainSample: porcelain.slice(0, 100),
    statusSummary,
    error: value.error || ''
  };
}

function inspectApprovalState() {
  const approvals = {
    stage: isTruthy(process.env.SCHOLYN_R14_APPROVED_STAGE),
    commit: isTruthy(process.env.SCHOLYN_R14_APPROVED_COMMIT),
    push: isTruthy(process.env.SCHOLYN_R14_APPROVED_PUSH),
    pullRequest: isTruthy(process.env.SCHOLYN_R14_APPROVED_PR)
  };
  return {
    ...approvals,
    allApproved: approvals.stage && approvals.commit && approvals.push && approvals.pullRequest,
    source: 'environment-flags',
    note: 'GitHub publishing actions require explicit owner approval outside this guard.'
  };
}

function inspectParityState(reportState) {
  const sourceSurface = reportState.reports.find(item => item.file === 'public-surface.json');
  const siteSurface = reportState.reports.find(item => item.file === 'public-surface-site.json');
  return {
    sourceSnapshotPassed: sourceSurface?.status === 'passed',
    siteSnapshotPassed: siteSurface?.status === 'passed',
    sourceComparisonMatched: sourceSurface?.comparisonStatus === 'matched',
    siteComparisonMatched: siteSurface?.comparisonStatus === 'matched',
    sourceComparisonStatus: sourceSurface?.comparisonStatus || '',
    siteComparisonStatus: siteSurface?.comparisonStatus || '',
    parityReady: sourceSurface?.comparisonStatus === 'matched' && siteSurface?.comparisonStatus === 'matched'
  };
}

function inspectPhaseCompletionState(reportState) {
  const reportByFile = new Map(reportState.reports.map(item => [item.file, item]));
  const r3 = readReport('r3-script-inventory.json');
  const r4 = readReport('r4-test-inventory.json');
  const r8 = readReport('r8-domain-data-architecture.json');
  const r9 = readReport('r9-application-code-inventory.json');
  const r10 = readReport('r10-modularization-inventory.json');
  const r11 = readReport('r11-asset-optimization-inventory.json');
  const r12 = readReport('r12-generated-tracking-inventory.json');
  const r13 = readReport('r13-governance-inventory.json');

  const planOnlyBlockers = [];
  const r3ToolMirrorComplete = Boolean(r3?.targetState?.toolMirrorComplete);
  if ((r3?.movePlanSummary?.plannedImplementationMoveCount || 0) > 0 && !r3ToolMirrorComplete) planOnlyBlockers.push('R3 scripts/tools still have planned implementation moves.');

  const r4TestMirrorComplete = Boolean(r4?.targetState?.testMirrorComplete);
  if ((r4?.movePlanSummary?.plannedTestMoveCount || r4?.migrationPlan?.summary?.plannedTestMoveCount || 0) > 0 && !r4TestMirrorComplete) planOnlyBlockers.push('R4 tests have not been mirrored into categorized test lanes.');

  if ((r8?.migrationPlan?.summary?.plannedTargetCount || 0) > (r8?.targetState?.targetJsonFilesCurrentlyPresent || 0)) planOnlyBlockers.push('R8 careers/exams/study-abroad content migration remains plan-only.');

  const r9SourceMirrorComplete = Boolean(r9?.targetState?.sourceMirrorComplete);
  if (r9?.migrationPlan?.productionFilesMoved === false && !r9SourceMirrorComplete) planOnlyBlockers.push('R9 application files have not been mirrored into src/.');

  const r10StructuralState = inspectR10StructuralState();
  if (r10?.modularizationPlan?.productionFilesMoved === false && !r10StructuralState.complete) {
    planOnlyBlockers.push(`R10 structural modularization is incomplete: ${r10StructuralState.missing.join(', ')}`);
  }

  const r11PublicCopiesComplete = Boolean(r11?.targetState?.publicAssetCopyComplete);
  if (r11?.optimizationPlan?.productionFilesMoved === false && !r11PublicCopiesComplete) planOnlyBlockers.push('R11 static asset public copies remain plan-only.');

  const r12CleanupState = inspectR12CleanupState(r12);
  if (!r12CleanupState.complete) planOnlyBlockers.push(`R12 generated-file cleanup remains incomplete: ${r12CleanupState.blockingFiles.join(', ') || 'cleanup evidence missing'}`);

  if (r13?.governancePlan?.workflowFilesChanged === false && (r13?.workflowState?.targetNameState?.missingTargetNames?.length || 0) > 0) planOnlyBlockers.push('R13 target workflow filename cleanup remains plan-only.');

  return {
    reportsPassed: reportState.failedReports.length === 0 && reportState.missingReports.length === 0,
    planOnlyBlockers,
    planOnlyBlockerCount: planOnlyBlockers.length,
    allImplementationPhasesComplete: planOnlyBlockers.length === 0,
    r10StructuralState,
    r12CleanupState,
    reportFilesChecked: [...reportByFile.keys()].sort()
  };

  function readReport(file) {
    return readJsonSync(rootPath('.artifacts', 'validation', file));
  }
}

function inspectR10StructuralState() {
  const missing = requiredInstitutionFeatureModules.filter(file => !fs.existsSync(rootPath(file)));
  return {
    required: requiredInstitutionFeatureModules,
    missing,
    complete: missing.length === 0,
    runtimeCutoverDeferred: true,
    note: 'The repository restructure owns small modules under src/features/institutions; legacy public runtime assets stay in place until a separately parity-proven runtime refactor.'
  };
}

function inspectR12CleanupState(r12) {
  if (process.env.SCHOLYN_R14_GIT_STATE_FILE) {
    const fixtureComplete = Boolean(r12?.cleanupPlan?.gitIndexChanged || r12?.cleanupPlan?.observedCleanupComplete);
    return { complete: fixtureComplete, blockingFiles: fixtureComplete ? [] : ['fixture-cleanup-not-recorded'], source: 'fixture-report' };
  }

  const tracked = normalizeLines(runGit(['ls-files']).stdout);
  const blockingFiles = tracked.filter(file =>
    file.startsWith('.codex-qa/') ||
    file.startsWith('.deployment/') ||
    file === '.seo/seo-manifest.json' ||
    file === '.seo/semantic-publication-audit.json' ||
    file === '.seo/phase3-health.json' ||
    file === 'data/staging/institutions/migration-report.json' ||
    file === 'data/staging/institutions/migration-conflicts.json'
  );
  return {
    complete: blockingFiles.length === 0,
    blockingFiles,
    source: 'git-index-observation',
    note: 'Current generated contracts and historical evidence remain tracked until their consumers/provenance are separately migrated; local QA, SEO reports and stale migration reports must not be tracked.'
  };
}

function buildMergeReadiness({ packageState, reportState, gitState, approvalState, parityState, phaseCompletionState }) {
  const blockers = [];
  if (packageState.missing.length) blockers.push(`Missing R14 package commands: ${packageState.missing.join(', ')}`);
  if (reportState.missingReports.length) blockers.push(`Missing validation reports: ${reportState.missingReports.map(item => item.file).join(', ')}`);
  if (reportState.failedReports.length) blockers.push(`Failed validation reports: ${reportState.failedReports.map(item => item.file).join(', ')}`);
  if (!gitState.clean) blockers.push('Working tree is not clean; review, stage and commit approved migration files first.');
  if (!gitState.hasUpstream) blockers.push('Current branch has no upstream tracking branch; push requires explicit approval.');
  if (!approvalState.stage) blockers.push('Owner approval for staging is not recorded.');
  if (!approvalState.commit) blockers.push('Owner approval for commit is not recorded.');
  if (!approvalState.push) blockers.push('Owner approval for push is not recorded.');
  if (!approvalState.pullRequest) blockers.push('Owner approval for PR creation is not recorded.');
  if (!parityState.parityReady) blockers.push('Complete generated-output parity evidence is not present for both source and _site surfaces.');
  blockers.push(...phaseCompletionState.planOnlyBlockers);

  return {
    ready: blockers.length === 0,
    blockers,
    blockerCount: blockers.length,
    readyToStage: gitState.clean && approvalState.stage,
    readyToCommit: gitState.clean && approvalState.stage && approvalState.commit,
    readyToPush: gitState.clean && gitState.hasUpstream && approvalState.push,
    readyToCreatePr: gitState.clean && gitState.hasUpstream && approvalState.pullRequest && parityState.parityReady
  };
}

function runGit(args) {
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8', windowsHide: true });
  return { status: result.status || 0, stdout: result.stdout || '', stderr: result.stderr || '' };
}

function readJsonSync(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function normalizeLines(text) {
  return String(text || '').split(/\r?\n/).map(value => value.trim()).filter(Boolean);
}

function isTruthy(value) {
  return /^(1|true|yes|approved)$/i.test(String(value || '').trim());
}

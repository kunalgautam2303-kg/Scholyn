#!/usr/bin/env node
import path from 'node:path';
import { fromRoot } from '../../shared/paths.mjs';
import { exists, readText, walkFiles } from '../../shared/filesystem.mjs';
import { readJson, sortObject, writeJson } from '../../shared/json.mjs';
import { error, errorList, info } from '../../shared/logger.mjs';

const root = path.resolve(process.env.SCHOLYN_R13_ROOT || fromRoot());

const requiredPackageCommands = [
  'repo:r13',
  'repo:r12',
  'repo:architecture',
  'repo:surface',
  'site:syntax',
  'validate'
];

const requiredGovernanceFiles = [
  '.github/PULL_REQUEST_TEMPLATE.md',
  '.github/CODEOWNERS',
  '.github/ISSUE_TEMPLATE/config.yml',
  '.github/ISSUE_TEMPLATE/bug_report.md',
  '.github/ISSUE_TEMPLATE/data_quality.md',
  '.github/ISSUE_TEMPLATE/repository_migration.md'
];

const targetWorkflowLanes = [
  'pr-quality',
  'data-validation',
  'security-validation',
  'seo-validation',
  'build',
  'firebase-preview',
  'firebase-production',
  'post-deploy-smoke'
];

const targetWorkflowNames = [
  'pr-quality.yml',
  'data-validation.yml',
  'security-validation.yml',
  'seo-validation.yml',
  'build.yml',
  'firebase-preview.yml',
  'firebase-production.yml',
  'post-deploy-smoke.yml'
];

const errors = [];
const warnings = [];

const governanceState = await inspectGovernanceFiles();
const packageState = await inspectPackageCommands();
const workflowState = await inspectWorkflowSurface();
const coverageState = inspectWorkflowCoverage(workflowState.workflows);
const governancePlan = buildGovernancePlan(governanceState, workflowState, coverageState);

if (packageState.missing.length) errors.push(`Required package command(s) missing before R13: ${packageState.missing.join(', ')}`);
if (governanceState.missing.length) errors.push(`Required R13 governance file(s) missing: ${governanceState.missing.join(', ')}`);
if (!workflowState.workflowCount) errors.push('No GitHub workflow files found under .github/workflows.');
if (workflowState.invalidWorkflows.length) {
  errors.push(`Workflow files missing basic name/on/jobs structure: ${workflowState.invalidWorkflows.map(item => item.file).join(', ')}`);
}
if (coverageState.missingLanes.length) errors.push(`Required workflow coverage lane(s) missing: ${coverageState.missingLanes.join(', ')}`);
if (!governanceState.codeownersState.ownerEntries.length) errors.push('CODEOWNERS does not include any owner entries.');

if (workflowState.targetNameState.missingTargetNames.length) {
  warnings.push(`${workflowState.targetNameState.missingTargetNames.length} target workflow filename(s) are not present yet; existing workflows cover the lanes but can be renamed or split after parity review.`);
}
if (workflowState.workflowWritePermissionFiles.length) {
  warnings.push(`${workflowState.workflowWritePermissionFiles.length} workflow(s) request contents: write; keep this limited to approved automation.`);
}
if (workflowState.gitPushFiles.length) {
  warnings.push(`${workflowState.gitPushFiles.length} workflow(s) can push to GitHub; confirm this remains only generated-output synchronization.`);
}
if (workflowState.ghIssueCommentFiles.length) {
  warnings.push(`${workflowState.ghIssueCommentFiles.length} workflow(s) post issue comments; verify issue targets during governance cleanup.`);
}
if (workflowState.unpinnedActionReferences.length) {
  warnings.push(`${workflowState.unpinnedActionReferences.length} action reference(s) use version tags rather than immutable SHAs; review pinning policy during R13.`);
}
if (workflowState.workflowsWithoutConcurrency.length) {
  warnings.push(`${workflowState.workflowsWithoutConcurrency.length} workflow(s) have no concurrency block.`);
}
if (workflowState.workflowsWithoutExplicitPermissions.length) {
  warnings.push(`${workflowState.workflowsWithoutExplicitPermissions.length} workflow(s) have no explicit permissions block.`);
}
if (!governanceState.pullRequestTemplateState.hasArchitectureChecklist) {
  warnings.push('Pull request template does not mention repository architecture guards.');
}

const report = {
  schemaVersion: 1,
  status: errors.length ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  phase: 'R13 CI and repository governance inventory',
  policy: 'R13 inventories GitHub workflows, ownership files, issue templates and PR checklist coverage without changing workflow behavior or publishing GitHub changes.',
  compatibilityPolicy: {
    workflowBehaviorChangedByThisGuard: false,
    githubWritesPerformedByThisGuard: false,
    ownerApprovalRequiredForWorkflowRenames: true,
    ownerApprovalRequiredForPushOrPr: true
  },
  governanceState,
  packageState,
  workflowState,
  coverageState,
  governancePlan,
  errors,
  warnings
};

await writeJson(rootPath('.artifacts', 'validation', 'r13-governance-inventory.json'), report);

if (errors.length) {
  error(`R13 governance inventory validation failed with ${errors.length} error(s).`);
  errorList(errors);
  process.exit(1);
}

info('R13 governance inventory validation passed.');
info(`Workflows: ${workflowState.workflowCount}; coverage lanes: ${coverageState.coveredLanes.length}/${targetWorkflowLanes.length}; governance files: ${governanceState.present.length}/${requiredGovernanceFiles.length}.`);
info(`Write-permission workflows: ${workflowState.workflowWritePermissionFiles.length}; target workflow filename gaps: ${workflowState.targetNameState.missingTargetNames.length}; warnings: ${warnings.length}.`);
info('Report: .artifacts/validation/r13-governance-inventory.json');

function rootPath(...segments) {
  return path.join(root, ...segments);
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

async function inspectGovernanceFiles() {
  const present = [];
  const missing = [];
  for (const file of requiredGovernanceFiles) {
    if (await exists(rootPath(file))) present.push(file);
    else missing.push(file);
  }

  const codeownersText = await readText(rootPath('.github', 'CODEOWNERS'));
  const prTemplateText = await readText(rootPath('.github', 'PULL_REQUEST_TEMPLATE.md'));
  const issueTemplates = [];
  const issueTemplatePaths = await walkFiles(rootPath('.github', 'ISSUE_TEMPLATE'), {
    relativePath: relativeToMigrationRoot,
    includeFile: filePath => ['.md', '.yml', '.yaml'].includes(path.extname(filePath).toLowerCase())
  });
  for (const filePath of issueTemplatePaths) {
    const rel = relativeToMigrationRoot(filePath);
    const text = await readText(filePath);
    issueTemplates.push({
      file: rel,
      bytes: Buffer.byteLength(text),
      hasFrontmatter: /^---\s*[\s\S]*?---/m.test(text) || path.extname(rel).toLowerCase() !== '.md',
      labels: extractFrontmatterValue(text, 'labels'),
      assignees: extractFrontmatterValue(text, 'assignees')
    });
  }

  return {
    required: requiredGovernanceFiles,
    present,
    missing,
    codeownersState: inspectCodeowners(codeownersText),
    pullRequestTemplateState: inspectPullRequestTemplate(prTemplateText),
    issueTemplateState: {
      templateCount: issueTemplates.length,
      templates: issueTemplates.sort((first, second) => first.file.localeCompare(second.file)),
      markdownTemplates: issueTemplates.filter(item => item.file.endsWith('.md')).length,
      configPresent: issueTemplates.some(item => item.file.endsWith('config.yml') || item.file.endsWith('config.yaml'))
    }
  };
}

async function inspectWorkflowSurface() {
  const workflowPaths = await walkFiles(rootPath('.github', 'workflows'), {
    relativePath: relativeToMigrationRoot,
    includeFile: filePath => ['.yml', '.yaml'].includes(path.extname(filePath).toLowerCase())
  });
  const workflows = [];
  for (const filePath of workflowPaths) {
    const rel = relativeToMigrationRoot(filePath);
    const text = await readText(filePath);
    const workflow = describeWorkflow(rel, text);
    workflows.push(workflow);
  }

  const sorted = workflows.sort((first, second) => first.file.localeCompare(second.file));
  return {
    workflowCount: sorted.length,
    workflows: sorted,
    byTrigger: summarizeMulti(sorted, 'triggers'),
    byCommand: summarizeMulti(sorted, 'packageCommands'),
    invalidWorkflows: sorted.filter(item => !item.hasName || !item.hasOn || !item.hasJobs),
    workflowWritePermissionFiles: sorted.filter(item => item.permissions.includes('contents: write')).map(item => item.file),
    workflowsWithoutExplicitPermissions: sorted.filter(item => !item.hasPermissions).map(item => item.file),
    workflowsWithoutConcurrency: sorted.filter(item => !item.hasConcurrency).map(item => item.file),
    gitPushFiles: sorted.filter(item => item.hasGitPush).map(item => item.file),
    ghIssueCommentFiles: sorted.filter(item => item.hasGhIssueComment).map(item => item.file),
    firebaseFiles: sorted.filter(item => item.hasFirebase).map(item => item.file),
    liveSmokeFiles: sorted.filter(item => item.hasLiveSmoke).map(item => item.file),
    unpinnedActionReferences: sorted.flatMap(item => item.actionReferences
      .filter(ref => isVersionTagAction(ref.reference))
      .map(ref => ({ file: item.file, reference: ref.reference }))),
    targetNameState: {
      targetNames: targetWorkflowNames,
      presentTargetNames: targetWorkflowNames.filter(name => sorted.some(item => path.basename(item.file) === name)),
      missingTargetNames: targetWorkflowNames.filter(name => !sorted.some(item => path.basename(item.file) === name))
    }
  };
}

function describeWorkflow(file, text) {
  const normalized = String(text || '');
  const packageCommands = unique([...normalized.matchAll(/npm\s+run\s+([A-Za-z0-9:_-]+)/g)].map(match => match[1])).sort();
  const actionReferences = [...normalized.matchAll(/uses:\s*([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+@[^\s#]+)/g)]
    .map(match => ({ reference: match[1] }))
    .sort((first, second) => first.reference.localeCompare(second.reference));
  const permissions = extractPermissions(normalized);
  return {
    file,
    name: extractWorkflowName(normalized),
    bytes: Buffer.byteLength(normalized),
    hasName: /^name:\s*\S+/m.test(normalized),
    hasOn: /^on:\s*|^on\s*:/m.test(normalized),
    hasJobs: /^jobs:\s*$/m.test(normalized),
    hasPermissions: /^permissions:\s*$/m.test(normalized),
    hasConcurrency: /^concurrency:\s*$/m.test(normalized),
    triggers: detectTriggers(normalized),
    packageCommands,
    actionReferences,
    permissions,
    nodeVersions: unique([...normalized.matchAll(/node-version:\s*['"]?([0-9.]+)/g)].map(match => match[1])).sort(),
    hasGitPush: /\bgit\s+push\b/.test(normalized),
    hasGitCommit: /\bgit\s+commit\b/.test(normalized),
    hasGhIssueComment: /\bgh\s+issue\s+comment\b/.test(normalized),
    hasFirebase: /FirebaseExtended\/action-hosting-deploy|firebase-tools|firebaseServiceAccount|FIREBASE_SERVICE_ACCOUNT/i.test(normalized),
    hasLiveSmoke: /curl\b[\s\S]*scholyn\.in|deployment-manifest\.json/.test(normalized),
    hasGeneratedSync: /stage-generated-output|generated:idempotence|generated:assert-clean/.test(normalized),
    hasSameRepoPrGuard: /head\.repo\.full_name\s*==\s*github\.repository/.test(normalized)
  };
}

function inspectWorkflowCoverage(workflows) {
  const laneMatches = Object.fromEntries(targetWorkflowLanes.map(lane => [lane, []]));
  for (const workflow of workflows) {
    const text = `${workflow.file}\n${workflow.name}\n${workflow.packageCommands.join('\n')}`;
    if (workflow.triggers.includes('pull_request') && (workflow.packageCommands.includes('validate') || workflow.file.includes('site-quality'))) laneMatches['pr-quality'].push(workflow.file);
    if (/data:|generated:assert-clean|generated:idempotence|validate/.test(text)) laneMatches['data-validation'].push(workflow.file);
    if (/security|firestore|firebase|headers|rules/i.test(text) || workflow.hasFirebase) laneMatches['security-validation'].push(workflow.file);
    if (/seo|sitemap|structured/i.test(text)) laneMatches['seo-validation'].push(workflow.file);
    if (workflow.packageCommands.some(command => ['build', 'production:build', 'generate'].includes(command))) laneMatches.build.push(workflow.file);
    if (workflow.triggers.includes('pull_request') && workflow.hasFirebase) laneMatches['firebase-preview'].push(workflow.file);
    if (workflow.triggers.includes('push') && workflow.hasFirebase) laneMatches['firebase-production'].push(workflow.file);
    if (workflow.hasLiveSmoke) laneMatches['post-deploy-smoke'].push(workflow.file);
  }
  const coveredLanes = targetWorkflowLanes.filter(lane => laneMatches[lane].length);
  const missingLanes = targetWorkflowLanes.filter(lane => !laneMatches[lane].length);
  return {
    targetLanes: targetWorkflowLanes,
    coveredLanes,
    missingLanes,
    laneMatches: sortObject(Object.fromEntries(Object.entries(laneMatches).map(([lane, files]) => [lane, unique(files).sort()])))
  };
}

function buildGovernancePlan(governanceState, workflowState, coverageState) {
  const plannedActions = [];
  for (const file of governanceState.missing) {
    plannedActions.push({
      source: file,
      action: 'create-governance-file',
      priority: 'high',
      writeMode: false
    });
  }
  for (const name of workflowState.targetNameState.missingTargetNames) {
    plannedActions.push({
      source: `.github/workflows/${name}`,
      action: 'plan-workflow-lane-rename-or-split-after-parity',
      priority: 'medium',
      writeMode: false
    });
  }
  for (const lane of coverageState.missingLanes) {
    plannedActions.push({
      source: lane,
      action: 'plan-missing-workflow-lane',
      priority: 'high',
      writeMode: false
    });
  }
  for (const file of workflowState.workflowWritePermissionFiles) {
    plannedActions.push({
      source: file,
      action: 'review-write-permissions',
      priority: 'medium',
      writeMode: false
    });
  }
  for (const file of workflowState.workflowsWithoutConcurrency) {
    plannedActions.push({
      source: file,
      action: 'consider-concurrency-block',
      priority: 'low',
      writeMode: false
    });
  }
  return {
    writeMode: false,
    workflowFilesChanged: false,
    githubWritesPerformed: false,
    plannedActions,
    summary: {
      plannedActionCount: plannedActions.length,
      byAction: summarizeBy(plannedActions, 'action'),
      byPriority: summarizeBy(plannedActions, 'priority')
    }
  };
}

function inspectCodeowners(text) {
  const entries = normalizeLines(text)
    .filter(line => !line.startsWith('#'))
    .map(line => {
      const parts = line.split(/\s+/);
      return {
        pattern: parts[0] || '',
        owners: parts.slice(1)
      };
    })
    .filter(item => item.pattern && item.owners.length);
  return {
    entryCount: entries.length,
    ownerEntries: unique(entries.flatMap(item => item.owners)).sort(),
    coversGithub: entries.some(item => item.pattern.includes('.github')),
    coversContent: entries.some(item => item.pattern.includes('content') || item.pattern.includes('data')),
    entries
  };
}

function inspectPullRequestTemplate(text) {
  return {
    present: Boolean(text.trim()),
    checkboxCount: countPattern(text, /- \[[ x]\]/gi),
    mentionsPublicUrls: /public URLs|canonical URLs/i.test(text),
    mentionsFirebase: /Firebase/i.test(text),
    mentionsGeneratedParity: /generated-output parity|surface comparison|repo:surface/i.test(text),
    hasArchitectureChecklist: /repo:architecture|repository architecture/i.test(text),
    mentionsOwnerApproval: /approval/i.test(text)
  };
}

function extractWorkflowName(text) {
  const match = text.match(/^name:\s*(.+)$/m);
  return match ? match[1].trim().replace(/^['"]|['"]$/g, '') : '';
}

function detectTriggers(text) {
  const triggers = [];
  for (const trigger of ['pull_request', 'push', 'workflow_dispatch', 'schedule', 'workflow_run']) {
    if (new RegExp(`(^|\\n)\\s*${trigger}:|on:\\s*${trigger}\\b`, 'm').test(text)) triggers.push(trigger);
  }
  return triggers.sort();
}

function extractPermissions(text) {
  const permissions = [];
  const lines = String(text || '').split(/\r?\n/);
  let inPermissions = false;
  let baseIndent = 0;
  for (const line of lines) {
    if (/^permissions:\s*$/.test(line)) {
      inPermissions = true;
      baseIndent = 0;
      continue;
    }
    if (!inPermissions) continue;
    if (/^\S/.test(line) && line.trim()) break;
    const match = line.match(/^(\s+)([A-Za-z-]+):\s*([A-Za-z-]+)/);
    if (match) {
      if (!baseIndent) baseIndent = match[1].length;
      if (match[1].length >= baseIndent) permissions.push(`${match[2]}: ${match[3]}`);
    }
  }
  return unique(permissions).sort();
}

function extractFrontmatterValue(text, key) {
  const match = String(text || '').match(new RegExp(`^${key}:\\s*(.+)$`, 'm'));
  return match ? match[1].trim() : '';
}

function isVersionTagAction(reference) {
  const suffix = String(reference || '').split('@')[1] || '';
  return /^v?\d+(?:\.\d+)?(?:\.\d+)?$/.test(suffix);
}

function summarizeMulti(items, key) {
  const counts = {};
  for (const item of items) {
    for (const value of item[key] || []) {
      counts[value] = (counts[value] || 0) + 1;
    }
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

function relativeToMigrationRoot(value) {
  return path.relative(root, value).replace(/\\/g, '/');
}

function normalizeLines(text) {
  return String(text || '')
    .split(/\r?\n/)
    .map(value => value.trim())
    .filter(Boolean);
}

function countPattern(text, pattern) {
  return (String(text || '').match(pattern) || []).length;
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

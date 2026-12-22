#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fromRoot } from '../../shared/paths.mjs';
import { ensureDir, exists, readText } from '../../shared/filesystem.mjs';
import { readJson, writeJson } from '../../shared/json.mjs';
import { error, errorList, info } from '../../shared/logger.mjs';
import { CANONICAL_TOOL_MOVES, compatibilityEntryPoint } from '../../shared/core-tool-ownership.mjs';

const root = path.resolve(process.env.SCHOLYN_R3_ROOT || fromRoot());
const inventoryPath = rootPath('.artifacts', 'validation', 'r3-script-inventory.json');
const mirrorReportPath = rootPath('.artifacts', 'validation', 'r3-tool-mirror-copy.json');
const errors = [];

await ensureFreshPlan();

const inventory = await readJson(inventoryPath, null);
if (!inventory || inventory.status !== 'passed') {
  errors.push('R3 script inventory is missing or failed; run npm run repo:r3 before writing tool mirrors.');
}

const movePlan = inventory?.migrationMovePlan || [];
if (!movePlan.length) {
  errors.push('R3 script inventory has no planned tool mirror targets.');
}

const copiedTargets = [];
const missingSources = [];
const contentMismatches = [];

if (!errors.length) {
  for (const item of movePlan) {
    const sourcePath = rootPath(item.sourcePath);
    const targetPath = rootPath(item.targetPath);
    if (!(await exists(sourcePath))) {
      missingSources.push(item.sourcePath);
      continue;
    }

    const sourceText = await readText(sourcePath);
    const moved = CANONICAL_TOOL_MOVES[item.sourcePath] === item.targetPath;
    const expected = compatibilityEntryPoint(item.targetPath, item.sourcePath);
    if (!(await exists(targetPath))) {
      if (moved) { contentMismatches.push(item.targetPath); continue; }
      // Missing target entries are intentionally left unmaterialized; no new duplicate files.
      continue;
    }
    // This command now verifies ownership only. Never overwrite either implementation.
    const targetText = await readText(targetPath);
    if (moved ? sourceText !== compatibilityEntryPoint(item.sourcePath,item.targetPath) : targetText !== expected && targetText !== sourceText) {
      contentMismatches.push(item.targetPath);
    }

    copiedTargets.push({
      sourcePath: item.sourcePath,
      targetPath: item.targetPath,
      targetCategory: item.targetCategory,
      sourceSha1: hashText(sourceText),
      targetSha1: hashText(targetText),
      packageScriptsPreserved: true,
      scriptsEntryPointPreserved: true
    });
  }
}

if (missingSources.length) errors.push(`R3 tool mirror missing source script file(s): ${missingSources.join(', ')}`);
if (contentMismatches.length) errors.push(`R3 tool mirror content mismatch(es): ${contentMismatches.join(', ')}`);

const report = {
  schemaVersion: 1,
  status: errors.length ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  phase: 'R3 scripts/tools mirror',
  policy: 'Verifies existing aliases and canonical tool ownership; never writes duplicate implementations or overwrites source.',
  sourceReport: '.artifacts/validation/r3-script-inventory.json',
  plannedTargetCount: movePlan.length,
  copiedTargetCount: copiedTargets.length,
  missingSourceCount: missingSources.length,
  contentMismatchCount: contentMismatches.length,
  copiedTargets,
  missingSources,
  contentMismatches,
  compatibilityPolicy: {
    sourceScriptsRemoved: false,
    sourceScriptsRewritten: false,
    packageCommandsChanged: false,
    workflowCommandsChanged: false,
    npmCommandNamesPreserved: true,
    targetOwnershipChecked: true,
    implementationsOverwritten: false
  },
  errors
};

await writeJson(mirrorReportPath, report);

if (errors.length) {
  error(`R3 scripts/tools mirror failed with ${errors.length} error(s).`);
  errorList(errors);
  process.exit(1);
}

info('R3 scripts/tools mirror completed.');
info(`Verified existing tool targets: ${copiedTargets.length}/${movePlan.length}; content mismatches: ${contentMismatches.length}.`);
info('Report: .artifacts/validation/r3-tool-mirror-copy.json');

function rootPath(...segments) {
  return path.join(root, ...segments);
}

async function ensureFreshPlan() {
  const validator = fromRoot('tools', 'validation', 'repository', 'validate-r3-script-inventory.mjs');
  const result = spawnSync(process.execPath, [validator], {
    cwd: root,
    env: {
      ...process.env,
      SCHOLYN_R3_ROOT: root
    },
    encoding: 'utf8',
    windowsHide: true
  });

  if (result.status !== 0) {
    errors.push(`R3 script inventory failed before mirror: ${result.stderr || result.stdout || `exit ${result.status}`}`);
  }
}

function hashText(text) {
  return crypto.createHash('sha1').update(String(text || '')).digest('hex');
}

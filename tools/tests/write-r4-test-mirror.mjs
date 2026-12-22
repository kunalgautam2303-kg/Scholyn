#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fromRoot } from '../shared/paths.mjs';
import { ensureDir, exists, readText } from '../shared/filesystem.mjs';
import { readJson, writeJson } from '../shared/json.mjs';
import { error, errorList, info } from '../shared/logger.mjs';
import { categorizedTestEntryPoint } from '../shared/core-tool-ownership.mjs';

const root = path.resolve(process.env.SCHOLYN_R4_ROOT || fromRoot());
const inventoryPath = rootPath('.artifacts', 'validation', 'r4-test-inventory.json');
const mirrorReportPath = rootPath('.artifacts', 'validation', 'r4-test-mirror-copy.json');
const errors = [];

await ensureFreshPlan();

const inventory = await readJson(inventoryPath, null);
if (!inventory || inventory.status !== 'passed') {
  errors.push('R4 test inventory is missing or failed; run npm run repo:r4 before writing categorized test mirrors.');
}

const testMovePlan = inventory?.testMovePlan || [];
if (!testMovePlan.length) {
  errors.push('R4 test inventory has no planned test mirror targets.');
}

const copiedTargets = [];
const missingSources = [];
const contentMismatches = [];

if (!errors.length) {
  for (const item of testMovePlan) {
    const sourcePath = rootPath(item.sourcePath);
    const targetPath = rootPath(item.targetPath);
    if (!(await exists(sourcePath))) {
      missingSources.push(item.sourcePath);
      continue;
    }

    const sourceText = await readText(sourcePath);
    const expectedText = rewriteTestContent(sourceText, item);
    // Existing category entries are verified; never generate another suite copy.
    if (!(await exists(targetPath))) continue;
    const targetText = await readText(targetPath);
    if (targetText !== expectedText && targetText !== categorizedTestEntryPoint(item.targetPath, item.sourcePath)) {
      contentMismatches.push(item.targetPath);
    }

    copiedTargets.push({
      sourcePath: item.sourcePath,
      targetPath: item.targetPath,
      targetCategory: item.targetCategory,
      sourceSha1: hashText(sourceText),
      targetSha1: hashText(targetText),
      rewrittenRelativeScriptReferences: item.relativeScriptReferenceRewrites?.length || 0
    });
  }
}

if (missingSources.length) errors.push(`R4 test mirror missing source test file(s): ${missingSources.join(', ')}`);
if (contentMismatches.length) errors.push(`R4 test mirror content mismatch(es): ${contentMismatches.join(', ')}`);

const report = {
  schemaVersion: 1,
  status: errors.length ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  phase: 'R4 categorized test mirror',
  policy: 'Verifies existing category aliases and legacy mirrors without writing duplicate suites. Root suite behavior and npm test remain unchanged.',
  sourceReport: '.artifacts/validation/r4-test-inventory.json',
  plannedTargetCount: testMovePlan.length,
  copiedTargetCount: copiedTargets.length,
  missingSourceCount: missingSources.length,
  contentMismatchCount: contentMismatches.length,
  copiedTargets,
  missingSources,
  contentMismatches,
  compatibilityPolicy: {
    rootTestsRemoved: false,
    npmTestCommandChanged: false,
    sourceTestsPreserved: true,
    categoryOwnershipChecked: true,
    testSuitesOverwritten: false
  },
  errors
};

await writeJson(mirrorReportPath, report);

if (errors.length) {
  error(`R4 categorized test mirror failed with ${errors.length} error(s).`);
  errorList(errors);
  process.exit(1);
}

info('R4 categorized test mirror completed.');
info(`Verified categorized test targets: ${copiedTargets.length}/${testMovePlan.length}; content mismatches: ${contentMismatches.length}.`);
info('Report: .artifacts/validation/r4-test-mirror-copy.json');

function rootPath(...segments) {
  return path.join(root, ...segments);
}

async function ensureFreshPlan() {
  const validator = fromRoot('tools', 'validation', 'repository', 'validate-r4-test-inventory.mjs');
  const result = spawnSync(process.execPath, [validator], {
    cwd: root,
    env: {
      ...process.env,
      SCHOLYN_R4_ROOT: root
    },
    encoding: 'utf8',
    windowsHide: true
  });

  if (result.status !== 0) {
    errors.push(`R4 test inventory failed before mirror: ${result.stderr || result.stdout || `exit ${result.status}`}`);
  }
}

function rewriteTestContent(text, item) {
  let output = String(text || '');
  for (const record of item.relativeScriptReferenceRewrites || []) {
    output = output.replaceAll(`../${record.scriptPath}`, record.plannedSpecifier);
  }
  return output;
}

function hashText(text) {
  return crypto.createHash('sha1').update(String(text || '')).digest('hex');
}

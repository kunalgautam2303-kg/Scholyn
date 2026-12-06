#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fromRoot } from '../shared/paths.mjs';
import { ensureDir, exists } from '../shared/filesystem.mjs';
import { readJson, writeJson } from '../shared/json.mjs';
import { error, errorList, info } from '../shared/logger.mjs';

const root = path.resolve(process.env.SCHOLYN_R9_ROOT || fromRoot());
const inventoryPath = rootPath('.artifacts', 'validation', 'r9-application-code-inventory.json');
const mirrorReportPath = rootPath('.artifacts', 'validation', 'r9-source-mirror-copy.json');
const errors = [];

await ensureFreshPlan();

const inventory = await readJson(inventoryPath, null);
if (!inventory || inventory.status !== 'passed') {
  errors.push('R9 application-code inventory is missing or failed; run npm run repo:r9 before mirroring source files.');
}

const plannedTargets = inventory?.migrationPlan?.plannedTargets || [];
if (!plannedTargets.length) {
  errors.push('R9 application-code inventory has no planned source targets to mirror.');
}

const copiedTargets = [];
const missingSources = [];
const hashMismatches = [];

if (!errors.length) {
  for (const target of plannedTargets) {
    const sourcePath = rootPath(target.sourceFile);
    const targetPath = rootPath(target.targetPath);
    if (!(await exists(sourcePath))) {
      missingSources.push(target.sourceFile);
      continue;
    }

    await ensureDir(path.dirname(targetPath));
    await fs.copyFile(sourcePath, targetPath);

    const sourceHash = await hashFile(sourcePath);
    const targetHash = await hashFile(targetPath);
    if (sourceHash !== targetHash) {
      hashMismatches.push({
        sourceFile: target.sourceFile,
        targetPath: target.targetPath,
        sourceHash,
        targetHash
      });
    }

    copiedTargets.push({
      sourceFile: target.sourceFile,
      targetPath: target.targetPath,
      sourceKind: target.sourceKind,
      targetLane: target.targetLane,
      sha1: targetHash
    });
  }
}

if (missingSources.length) errors.push(`R9 source mirror missing source file(s): ${missingSources.join(', ')}`);
if (hashMismatches.length) errors.push(`R9 source mirror hash mismatch(es): ${hashMismatches.map(item => item.targetPath).join(', ')}`);

const report = {
  schemaVersion: 1,
  status: errors.length ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  phase: 'R9 application source mirror',
  policy: 'Copies planned source-root HTML, JavaScript and CSS into src/ ownership lanes as byte-identical mirror files while preserving source-root public files, asset URLs and generated output behavior.',
  sourceReport: '.artifacts/validation/r9-application-code-inventory.json',
  plannedTargetCount: plannedTargets.length,
  copiedTargetCount: copiedTargets.length,
  missingSourceCount: missingSources.length,
  hashMismatchCount: hashMismatches.length,
  copiedTargets,
  missingSources,
  hashMismatches,
  compatibilityPolicy: {
    sourceRootFilesRemoved: false,
    publicUrlsChanged: false,
    assetUrlsChanged: false,
    productionReadersChanged: false,
    byteIdenticalCopies: hashMismatches.length === 0
  },
  errors
};

await writeJson(mirrorReportPath, report);

if (errors.length) {
  error(`R9 source mirror failed with ${errors.length} error(s).`);
  errorList(errors);
  process.exit(1);
}

info('R9 source mirror completed.');
info(`Copied source targets: ${copiedTargets.length}/${plannedTargets.length}; hash mismatches: ${hashMismatches.length}.`);
info('Report: .artifacts/validation/r9-source-mirror-copy.json');

function rootPath(...segments) {
  return path.join(root, ...segments);
}

async function ensureFreshPlan() {
  const validator = fromRoot('tools', 'validation', 'repository', 'validate-r9-application-code-inventory.mjs');
  const result = spawnSync(process.execPath, [validator], {
    cwd: root,
    env: {
      ...process.env,
      SCHOLYN_R9_ROOT: root
    },
    encoding: 'utf8',
    windowsHide: true
  });

  if (result.status !== 0) {
    errors.push(`R9 application-code inventory failed before mirror: ${result.stderr || result.stdout || `exit ${result.status}`}`);
  }
}

async function hashFile(filePath) {
  const data = await fs.readFile(filePath);
  return crypto.createHash('sha1').update(data).digest('hex');
}

#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fromRoot } from '../../shared/paths.mjs';
import { ensureDir, exists } from '../../shared/filesystem.mjs';
import { readJson, writeJson } from '../../shared/json.mjs';
import { error, errorList, info } from '../../shared/logger.mjs';

const root = path.resolve(process.env.SCHOLYN_R11_ROOT || fromRoot());
const inventoryPath = rootPath('.artifacts', 'validation', 'r11-asset-optimization-inventory.json');
const copyReportPath = rootPath('.artifacts', 'validation', 'r11-public-asset-copy.json');
const errors = [];

await ensureFreshPlan();

const inventory = await readJson(inventoryPath, null);
if (!inventory || inventory.status !== 'passed') {
  errors.push('R11 asset inventory is missing or failed; run npm run repo:r11 before copying public assets.');
}

const plannedTargets = inventory?.optimizationPlan?.plannedTargets || [];
if (!plannedTargets.length) {
  errors.push('R11 asset inventory has no planned public targets to copy.');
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
      action: target.action,
      sha1: targetHash
    });
  }
}

if (missingSources.length) errors.push(`R11 public asset copy source file(s) missing: ${missingSources.join(', ')}`);
if (hashMismatches.length) errors.push(`R11 public asset copy hash mismatch(es): ${hashMismatches.map(item => item.targetPath).join(', ')}`);

const report = {
  schemaVersion: 1,
  status: errors.length ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  phase: 'R11 public asset copy',
  policy: 'Copies planned static assets into public/ as byte-identical parity targets while preserving existing assets/, root manifest, current public URLs and all asset references.',
  sourceReport: '.artifacts/validation/r11-asset-optimization-inventory.json',
  plannedTargetCount: plannedTargets.length,
  copiedTargetCount: copiedTargets.length,
  missingSourceCount: missingSources.length,
  hashMismatchCount: hashMismatches.length,
  copiedTargets,
  missingSources,
  hashMismatches,
  compatibilityPolicy: {
    legacyAssetsRemoved: false,
    currentAssetUrlsChanged: false,
    assetReferencesRewritten: false,
    byteIdenticalCopies: hashMismatches.length === 0
  },
  errors
};

await writeJson(copyReportPath, report);

if (errors.length) {
  error(`R11 public asset copy failed with ${errors.length} error(s).`);
  errorList(errors);
  process.exit(1);
}

info('R11 public asset copy completed.');
info(`Copied public targets: ${copiedTargets.length}/${plannedTargets.length}; hash mismatches: ${hashMismatches.length}.`);
info('Report: .artifacts/validation/r11-public-asset-copy.json');

function rootPath(...segments) {
  return path.join(root, ...segments);
}

async function ensureFreshPlan() {
  const validator = fromRoot('tools', 'validation', 'repository', 'validate-r11-asset-optimization-inventory.mjs');
  const result = spawnSync(process.execPath, [validator], {
    cwd: root,
    env: {
      ...process.env,
      SCHOLYN_R11_ROOT: root
    },
    encoding: 'utf8',
    windowsHide: true
  });

  if (result.status !== 0) {
    errors.push(`R11 asset inventory failed before copy: ${result.stderr || result.stdout || `exit ${result.status}`}`);
  }
}

async function hashFile(filePath) {
  const data = await fs.readFile(filePath);
  return crypto.createHash('sha1').update(data).digest('hex');
}

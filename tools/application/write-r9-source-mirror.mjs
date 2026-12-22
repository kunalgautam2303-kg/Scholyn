#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fromRoot } from '../shared/paths.mjs';
import { readJson, writeJson } from '../shared/json.mjs';

const root = path.resolve(process.env.SCHOLYN_R9_ROOT || fromRoot());
const inventoryPath = path.join(root, '.artifacts/validation/r9-application-code-inventory.json');
const reportPath = path.join(root, '.artifacts/validation/r9-source-mirror-copy.json');
const result = spawnSync(process.execPath, [fromRoot('tools/validation/repository/validate-r9-application-code-inventory.mjs')], {
  cwd: root, env: { ...process.env, SCHOLYN_R9_ROOT: root }, encoding: 'utf8'
});
const inventory = await readJson(inventoryPath, {});
const passed = result.status === 0 && inventory.status === 'passed' &&
  inventory.targetState?.sourceOwnershipVerified === true;
const errors = passed ? [] : [result.stderr || result.stdout || 'R9 source ownership validation failed.'];
const verified = inventory.targetState?.presentTargets || [];
await writeJson(reportPath, {
  schemaVersion: 2,
  status: passed ? 'passed' : 'failed',
  generatedAt: new Date().toISOString(),
  phase: 'R9 application source ownership verification',
  policy: 'Verification only: never create, overwrite or restore redundant mirrors.',
  plannedTargetCount: inventory.migrationPlan?.plannedTargets?.length || 0,
  copiedTargetCount: 0,
  verifiedTargetCount: verified.length,
  missingSourceCount: 0,
  hashMismatchCount: inventory.targetState?.hashMismatchCount ?? 0,
  verifiedTargets: verified,
  compatibilityPolicy: { sourceRootFilesRemoved: false, publicUrlsChanged: false,
    assetUrlsChanged: false, productionReadersChanged: false, mirrorsWritten: false },
  errors
});
if (!passed) { console.error(errors.join('\n')); process.exit(1); }
console.log(`R9 verified ${verified.length} referenced parity copies. No mirror files created or overwritten.`);

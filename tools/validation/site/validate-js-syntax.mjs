#!/usr/bin/env node
import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ignored = new Set(['.git', '.seo', 'node_modules']);
const files = walk(root).filter((file) => /\.(?:js|mjs|cjs)$/.test(file));
const failures = [];

for (const file of files) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) failures.push({
    file: path.relative(root, file).replace(/\\/g, '/'),
    message: String(result.stderr || result.stdout || '').trim()
  });
}

if (failures.length) {
  console.error(`JavaScript syntax validation failed for ${failures.length} files:`);
  for (const failure of failures) console.error(`- ${failure.file}\n${failure.message}`);
  process.exit(1);
}

console.log(`JavaScript syntax validation passed for ${files.length} files.`);

function walk(dir, output = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory() && ignored.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, output);
    else output.push(full);
  }
  return output;
}

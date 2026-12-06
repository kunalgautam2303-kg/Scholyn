import fs from 'node:fs/promises';
import path from 'node:path';

export function resolveProjectRoot(options = {}) {
  return path.resolve(options.root || options.projectRoot || process.cwd());
}

export async function readJsonFile(filePath, fallback = null) {
  try {
    return JSON.parse(await fs.readFile(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

export async function listJsonFilesRecursive(root) {
  const output = [];
  await walk(root, output);
  return output.sort();
}

export async function findJsonByBasename(root, basename) {
  const files = await listJsonFilesRecursive(root);
  return files.find(file => path.basename(file) === basename) || '';
}

export function toProjectPath(root, filePath) {
  return path.relative(root, filePath).replace(/\\/g, '/');
}

export function safeSlug(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-') || 'item';
}

export function asArray(value) {
  return Array.isArray(value) ? value : [];
}

async function walk(dir, output) {
  let entries = [];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await walk(fullPath, output);
    } else if (entry.isFile() && entry.name.endsWith('.json')) {
      output.push(fullPath);
    }
  }
}

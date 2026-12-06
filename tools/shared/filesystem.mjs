import fs from 'node:fs/promises';
import path from 'node:path';

export async function exists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function isDirectory(filePath) {
  try {
    return (await fs.stat(filePath)).isDirectory();
  } catch {
    return false;
  }
}

export async function ensureDir(dirPath) {
  await fs.mkdir(dirPath, { recursive: true });
}

export async function readText(filePath, fallback = '') {
  try {
    return await fs.readFile(filePath, 'utf8');
  } catch {
    return fallback;
  }
}

export async function writeText(filePath, content) {
  await ensureDir(path.dirname(filePath));
  await fs.writeFile(filePath, content, 'utf8');
}

export async function fileSize(filePath) {
  try {
    return (await fs.stat(filePath)).size;
  } catch {
    return 0;
  }
}

export async function walkFiles(root, options = {}, output = []) {
  const {
    relativePath = value => value,
    shouldSkipDirectory = () => false,
    includeFile = () => true
  } = options;

  let entries = [];
  try {
    entries = await fs.readdir(root, { withFileTypes: true });
  } catch {
    return output;
  }

  for (const entry of entries) {
    const fullPath = path.join(root, entry.name);
    const rel = relativePath(fullPath);
    if (entry.isDirectory()) {
      if (!shouldSkipDirectory(rel, fullPath, entry)) {
        await walkFiles(fullPath, options, output);
      }
    } else if (includeFile(fullPath, rel, entry)) {
      output.push(fullPath);
    }
  }

  return output;
}

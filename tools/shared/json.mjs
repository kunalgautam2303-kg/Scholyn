import path from 'node:path';
import { readText, writeText } from './filesystem.mjs';

export async function readJson(filePath, fallback = null) {
  try {
    return JSON.parse(await readText(filePath));
  } catch {
    return fallback;
  }
}

export async function writeJson(filePath, value) {
  await writeText(filePath, `${JSON.stringify(value, null, 2)}\n`);
}

export function sortObject(value) {
  return Object.fromEntries(Object.entries(value).sort(([first], [second]) => first.localeCompare(second)));
}

export function fileExtension(filePath) {
  return path.extname(filePath).toLowerCase();
}

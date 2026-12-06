import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';

const defaultAttempts = process.platform === 'win32' ? 12 : 6;

export async function writeTextWithRetry(filePath, content, options = {}) {
  const { attempts = defaultAttempts, makeDirectory = false } = options;
  if (makeDirectory) await fsp.mkdir(path.dirname(filePath), { recursive: true });
  try {
    if (typeof content === 'string' && await fsp.readFile(filePath, 'utf8') === content) return;
  } catch { /* An optional comparison must not change write/retry error handling. */ }
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const tempPath = `${filePath}.${process.pid}.${Date.now()}.${attempt}.tmp`;
    try {
      await fsp.writeFile(tempPath, content, 'utf8');
      await fsp.rename(tempPath, filePath);
      return;
    } catch (error) {
      lastError = error;
      await fsp.rm(tempPath, { force: true }).catch(() => {});
      if (attempt === attempts) break;
      await new Promise(resolve => setTimeout(resolve, 250 * attempt));
    }
  }
  throw lastError;
}

export async function writeJsonWithRetry(filePath, value, options = {}) {
  await writeTextWithRetry(filePath, `${JSON.stringify(value, null, 2)}\n`, options);
}

export function writeTextSyncWithRetry(filePath, content, options = {}) {
  const { attempts = defaultAttempts, makeDirectory = false } = options;
  if (makeDirectory) fs.mkdirSync(path.dirname(filePath), { recursive: true });
  try {
    if (typeof content === 'string' && fs.readFileSync(filePath, 'utf8') === content) return;
  } catch { /* An optional comparison must not change write/retry error handling. */ }
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const tempPath = `${filePath}.${process.pid}.${Date.now()}.${attempt}.tmp`;
    try {
      fs.writeFileSync(tempPath, content, 'utf8');
      fs.renameSync(tempPath, filePath);
      return;
    } catch (error) {
      lastError = error;
      try { fs.rmSync(tempPath, { force: true }); } catch {}
      if (attempt === attempts) break;
      const end = Date.now() + 250 * attempt;
      while (Date.now() < end) {}
    }
  }
  throw lastError;
}

export function writeJsonSyncWithRetry(filePath, value, options = {}) {
  writeTextSyncWithRetry(filePath, `${JSON.stringify(value, null, 2)}\n`, options);
}

import assert from 'node:assert/strict';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { spawn } from 'node:child_process';
import { writeTextWithRetry, writeTextSyncWithRetry, writeJsonWithRetry, writeJsonSyncWithRetry } from '../scripts/write-file-retry.mjs';

function fixture(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'scholyn-write-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const file = path.join(directory, 'output.json');
  fs.writeFileSync(file, 'previous');
  return { directory, file };
}

test('async writer retries a locked replacement and publishes complete JSON', async t => {
  const { directory, file } = fixture(t);
  const rename = fsp.rename.bind(fsp);
  let calls = 0;
  t.mock.method(fsp, 'rename', async (...args) => {
    calls += 1;
    if (calls === 1) throw Object.assign(new Error('File is busy'), { code: 'EBUSY' });
    return rename(...args);
  });
  await writeJsonWithRetry(file, { ready: true }, { attempts: 2 });
  assert.equal(calls, 2);
  assert.equal(fs.readFileSync(file, 'utf8'), '{\n  "ready": true\n}\n');
  assert.deepEqual(fs.readdirSync(directory), ['output.json']);
});

test('async writer preserves existing content if replacement fails permanently', async t => {
  const { directory, file } = fixture(t);
  t.mock.method(fsp, 'rename', async () => { throw new Error('Cannot replace'); });
  await assert.rejects(writeTextWithRetry(file, 'new', { attempts: 1 }), /Cannot replace/);
  assert.equal(fs.readFileSync(file, 'utf8'), 'previous');
  assert.deepEqual(fs.readdirSync(directory), ['output.json']);
});

test('sync writer replaces existing files and creates requested directories', t => {
  const { directory, file } = fixture(t);
  writeTextSyncWithRetry(file, 'new');
  assert.equal(fs.readFileSync(file, 'utf8'), 'new');
  const nested = path.join(directory, 'nested', 'output.json');
  writeJsonSyncWithRetry(nested, { ready: true }, { makeDirectory: true });
  assert.deepEqual(JSON.parse(fs.readFileSync(nested, 'utf8')), { ready: true });
});

test('sync writer preserves existing content if replacement fails permanently', t => {
  const { directory, file } = fixture(t);
  t.mock.method(fs, 'renameSync', () => { throw new Error('Cannot replace'); });
  assert.throws(() => writeTextSyncWithRetry(file, 'new', { attempts: 1 }), /Cannot replace/);
  assert.equal(fs.readFileSync(file, 'utf8'), 'previous');
  assert.deepEqual(fs.readdirSync(directory), ['output.json']);
});

test('unchanged generated content preserves the existing file and modification time', async t => {
  const { directory, file } = fixture(t);
  const stamp = new Date('2000-01-01T00:00:00Z');
  fs.utimesSync(file, stamp, stamp);
  const before = fs.statSync(file);
  await writeTextWithRetry(file, 'previous');
  assert.equal(fs.statSync(file).mtimeMs, before.mtimeMs);
  writeTextSyncWithRetry(file, 'previous');
  assert.equal(fs.statSync(file).mtimeMs, before.mtimeMs);
  assert.equal(fs.readFileSync(file, 'utf8'), 'previous');
  assert.deepEqual(fs.readdirSync(directory), ['output.json']);
});

test('Windows writer survives a real replacement lock longer than the former retry window', { skip: process.platform !== 'win32', timeout: 30000 }, async t => {
  const { directory, file } = fixture(t);
  const command = "$stream = [System.IO.File]::Open($env:SCHOLYN_LOCK_TEST_PATH, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::Read); try { [Console]::Out.WriteLine('LOCKED'); [Console]::Out.Flush(); Start-Sleep -Milliseconds 5200 } finally { $stream.Dispose() }";
  const holder = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], {
    env: { ...process.env, SCHOLYN_LOCK_TEST_PATH: file },
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let stderr = '';
  holder.stderr.on('data', chunk => { stderr += chunk; });
  const closed = new Promise(resolve => holder.once('close', resolve));
  const locked = new Promise((resolve, reject) => {
    let acknowledged = false;
    holder.stdout.on('data', chunk => {
      if (chunk.toString().includes('LOCKED')) { acknowledged = true; resolve(); }
    });
    holder.once('error', reject);
    holder.once('close', code => { if (!acknowledged) reject(new Error(`Lock fixture exited ${code}: ${stderr}`)); });
  });
  try {
    await locked;
    const write = writeTextWithRetry(file, 'replacement');
    assert.equal(fs.readFileSync(file, 'utf8'), 'previous');
    await write;
    assert.equal(await closed, 0, stderr);
    assert.equal(fs.readFileSync(file, 'utf8'), 'replacement');
    assert.deepEqual(fs.readdirSync(directory), ['output.json']);
  } finally {
    if (holder.exitCode === null) holder.kill();
    await closed;
  }
});

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const scriptPath = new URL('../../../scripts/polish-public-institution-pages.mjs', import.meta.url);

test('production polish removes warning-heavy institution copy and injects the clean stylesheet', async () => {
  const output = await fs.mkdtemp(path.join(os.tmpdir(), 'scholyn-polish-'));
  const directory = path.join(output, 'institutions');
  await fs.mkdir(directory, { recursive: true });
  await fs.writeFile(path.join(directory, 'index.html'), `<!doctype html><html><head></head><body>
    <div class="library-source-note"><strong>Evidence boundary.</strong> Internal warning.</div>
    <p>Registry-only profiles are clearly labelled and never create unsupported claims.</p>
    <aside class="uni-detail-card"><h2>Evidence boundary</h2><p>Warning</p></aside>
    <section class="library-section"><div class="library-safeguard"><strong>Decision safeguard:</strong> Verify current details on official pages.</div></section>
  </body></html>`, 'utf8');

  const result = spawnSync(process.execPath, [fileURLToPath(scriptPath)], {
    encoding: 'utf8',
    env: { ...process.env, SCHOLYN_PHASE1_OUTPUT: output }
  });

  assert.equal(result.status, 0, result.stderr || result.stdout);
  const html = await fs.readFile(path.join(directory, 'index.html'), 'utf8');
  assert.doesNotMatch(html, /Evidence boundary/);
  assert.doesNotMatch(html, /Registry-only profiles are clearly labelled/);
  assert.doesNotMatch(html, /class="library-safeguard"/);
  assert.match(html, /class="library-decision-note"/);
  assert.match(html, /Decision safeguard:/);
  assert.match(html, /institution-public-polish\.css/);

  await fs.rm(output, { recursive: true, force: true });
});

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

const cssPath = new URL('../assets/css/aishe-registry.css', import.meta.url);

test('institution directory does not display the evidence boundary warning', async () => {
  const css = await fs.readFile(cssPath, 'utf8');

  assert.match(
    css,
    /\.uni-search-panel\s*>\s*\.library-source-note\s*\{[^}]*display:\s*none\s*!important;/s
  );
});

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

const publicUiFiles = [
  'scripts/build-phase1-institution-site.mjs',
  'assets/js/aishe-registry-search.js'
];

const forbiddenPublicPhrases = [
  'AISHE identity metadata',
  'Website candidate status',
  'AISHE-listed website candidate',
  'AISHE-listed website',
  'AISHE Registry-only identity',
  'Open AISHE directory',
  'AISHE code, district',
  'AISHE ID'
];

test('college library public UI hides AISHE registry scaffolding', async () => {
  for (const file of publicUiFiles) {
    const text = await fs.readFile(file, 'utf8');

    for (const phrase of forbiddenPublicPhrases) {
      assert.equal(
        text.includes(phrase),
        false,
        `${file} still contains public registry phrase: ${phrase}`
      );
    }
  }
});

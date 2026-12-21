import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const number = /href="tel:\+918791062303"/g;
const read = file => readFile(new URL('../' + file, import.meta.url), 'utf8');

test('public footers publish the approved phone, preserving the authoring mirrors', async () => {
  for (const [page, source] of [
    ['index.html', 'src/pages/public/home/index.source.html'],
    ['careers/index.html', 'src/pages/careers/directory/careers/index.source.html']
  ]) {
    const [html, mirror] = await Promise.all([read(page), read(source)]);
    assert.equal(html, mirror);
    assert.equal((html.match(number) || []).length, 1);
    const footer = html.match(/<footer\b[\s\S]*?<\/footer>/i)?.[0] || '';
    assert.match(footer, /href="tel:\+918791062303">Contact Scholyn: \+91 8791062303<\/a>/);
  }
  const about = await read('about/index.html');
  const contact = about.match(/<section id="contact"[\s\S]*?<\/section>/i)?.[0] || '';
  assert.match(contact, number);
  assert.match(contact, /Issues are public/);
  assert.doesNotMatch(contact, /mailto:|wa\.me/);
});

test('generated editorial footers get a single contact link, including when already polished', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'scholyn-footer-'));
  try {
    await mkdir(join(dir, '.seo'));
    await writeFile(join(dir, 'fresh.html'), '<!doctype html><html><head></head><body></body></html>');
    await writeFile(join(dir, 'existing.html'), '<!doctype html><html><head></head><body><footer data-scholyn-public-shell="footer"><div class="scholyn-public-footer-bottom">Accuracy note</div></footer></body></html>');
    await writeFile(join(dir, '.seo', 'seo-manifest.json'), JSON.stringify({ pages: ['fresh.html', 'existing.html'].map(outputFile => ({ outputFile, type: 'questions' })) }));
    const script = fileURLToPath(new URL('../scripts/polish-public-seo-ui.mjs', import.meta.url));
    const polish = () => {
      const run = spawnSync(process.execPath, [script], { cwd: dir, encoding: 'utf8' });
      assert.equal(run.status, 0, run.stderr);
    };
    polish();
    const fresh = await readFile(join(dir, 'fresh.html'), 'utf8');
    const existing = await readFile(join(dir, 'existing.html'), 'utf8');
    assert.equal((fresh.match(number) || []).length, 1);
    assert.equal((existing.match(number) || []).length, 1);
    assert.match(existing, /Accuracy note<br><a href="tel:\+918791062303"/);
    polish();
    assert.equal(await readFile(join(dir, 'fresh.html'), 'utf8'), fresh);
    assert.equal(await readFile(join(dir, 'existing.html'), 'utf8'), existing);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

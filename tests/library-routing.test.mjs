import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { withDocumentLineEndings } from '../scripts/scholyn-seo/utils.mjs';

const read = (path) => fs.readFileSync(path, 'utf8');

test('generated discovery blocks preserve both Windows and Unix document line endings', () => {
  for (const newline of ['\r\n', '\n']) {
    const document = ['<html>', '<main>PLACEHOLDER</main>', '</html>'].join(newline);
    const fragment = '<!-- START -->\n<article>Career</article>\r\n<!-- END -->';
    const block = withDocumentLineEndings(fragment, document);
    const expected = ['<!-- START -->', '<article>Career</article>', '<!-- END -->'].join(newline);
    assert.equal(block, expected);
    assert.equal(withDocumentLineEndings(block, document), expected);
    const updated = document.replace('PLACEHOLDER', block);
    assert.equal(updated.split(newline).join('\n'), updated.replace(/\r\n/g, '\n'));
    assert.equal(updated.includes('\r\r\n'), false);
  }
});

test('Career Library routes stay inside careers and courses', () => {
  const runtimeJs = read('assets/js/career-flow-unification.js');
  const mirrorJs = read('src/pages/careers/career-flow-unification.js');
  const careerIndex = read('careers/index.html');
  const careerMirror = read('src/pages/careers/directory/careers/index.source.html');

  assert.equal(mirrorJs, runtimeJs, 'Career routing source mirror must match the runtime file.');
  assert.equal(careerMirror, careerIndex, 'Career directory source mirror must match the runtime page.');

  assert.match(runtimeJs, /new URL\("\/courses\/", window\.location\.origin\)/);
  assert.doesNotMatch(runtimeJs, /new URL\("\/universities\//);
  assert.doesNotMatch(runtimeJs, /collegeLibraryUrl/);
  assert.doesNotMatch(careerIndex, /href="\/universities\//);
  assert.doesNotMatch(careerIndex, /College (?:&|&amp;) University Library/i);
});

test('Course Library keeps government institutions as a separate directory', () => {
  // Resolve the published path under both hosting roots before comparing routes.
  const source = read('courses/index.html');
  const courseIndex = source.replace(/href="(\.\.\/[^"]*)"/g, (_, href) => {
    const path = new URL(href, 'https://scholyn.in/courses/').pathname;
    const preview = new URL(href, 'https://example.github.io/Scholyn/courses/').pathname;
    assert.equal(preview, '/Scholyn' + path);
    return 'href="' + path + '"';
  });
  const polishScript = read('scripts/polish-public-seo-ui.mjs');

  assert.match(courseIndex, /href="\/institutions\/".*Government Colleges/i);
  assert.match(courseIndex, /href="\/courses\//);
  assert.doesNotMatch(courseIndex, /href="\/universities\/">Colleges/i);

  assert.match(polishScript, /type === 'courses' \? '<a href="\/institutions\/">Government Colleges<\/a>'/);
  assert.doesNotMatch(polishScript, /<a href="\/universities\/">Colleges<\/a>/);
});

test('Legacy Career-to-University URLs are redirected back to Course Library', () => {
  const legacyDirectory = read('universities/index.html');
  assert.match(legacyDirectory, /params\.get\("from"\) !== "career-library"/);
  assert.match(legacyDirectory, /new URL\("\/courses\/", window\.location\.origin\)/);
});

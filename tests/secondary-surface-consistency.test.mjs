import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

test('Career Planning Tools uses the shared compact Scholyn shell and balanced planning hero', async () => {
  const [built, source] = await Promise.all([
    fs.readFile('careers/guides.html', 'utf8'),
    fs.readFile('src/pages/careers/guides/careers/guides.source.html', 'utf8')
  ]);

  for (const html of [built, source]) {
    assert.match(html, /scholyn-public-header/);
    assert.match(html, /planning-tools-page/);
    assert.match(html, /career-hero-main/);
    assert.match(html, /planning-search-panel/);
    assert.match(html, /Choose one tool and work through it properly/);
    assert.doesNotMatch(html, /persistent signed-in session stays active/i);
    assert.doesNotMatch(html, /<header class="header">/);
  }
});

test('Student FAQ uses the shared public shell instead of the legacy oversized-logo header', async () => {
  const [built, source] = await Promise.all([
    fs.readFile('faq/index.html', 'utf8'),
    fs.readFile('src/pages/public/search/faq/index.source.html', 'utf8')
  ]);

  for (const html of [built, source]) {
    assert.match(html, /scholyn-public-header/);
    assert.match(html, /scholyn-public-brand/);
    assert.match(html, /public-editorial\.css/);
    assert.match(html, /faq-page/);
    assert.match(html, /Clear answers for the questions students actually ask/);
    assert.doesNotMatch(html, /class="header faq-header"/);
    assert.doesNotMatch(html, /Career Discovery Platform/);
  }
});

test('planning and FAQ page CSS enforce readable compact product surfaces', async () => {
  const [careerCss, faqCss] = await Promise.all([
    fs.readFile('assets/css/career-library.css', 'utf8'),
    fs.readFile('assets/css/faq.css', 'utf8')
  ]);

  assert.match(careerCss, /Planning Tools consistency pass/);
  assert.match(careerCss, /grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(faqCss, /FAQ editorial consistency pass/);
  assert.match(faqCss, /scholyn-public-brand img/);
  assert.match(faqCss, /width:40px!important/);
});

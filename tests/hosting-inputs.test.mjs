import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { includeHostingInput } from '../tools/build/hosting-inputs.mjs';

test('Hosting copies published routes and runtime assets without authoring mirrors', () => {
  for (const file of ['src/pages/public/home/index.source.html', 'tools/build/example.mjs',
    'data/archive/example.json', 'data/staging/sample.json', 'content/institutions/example.json',
    'public/images/brand/logo.png', 'firebase.json', 'firebase.emulators.json', 'package-lock.json',
    '.artifacts/validation/example.json', 'config/example.json', 'artifacts/github-pages/index.html']) {
    assert.equal(includeHostingInput(file), false, file);
  }
  for (const file of ['index.html', 'assets/images/logo.png', 'assets/js/campus.js',
    'universities/data/legacy.json', 'data/generated/public-search-index.json',
    'career-guidance/index.html', 'schools/index.html', 'auth/login.html', 'sitemap-static.xml']) {
    assert.equal(includeHostingInput(file), true, file);
  }
});

test('every published question directory belongs to the current catalogue', () => {
  const questions = JSON.parse(readFileSync('data/questions.json', 'utf8')).questions;
  const expected = questions.map(row => row.slug).sort();
  const actual = readdirSync('questions', { withFileTypes: true })
    .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
  assert.deepEqual(actual, expected);
});

test('one institution directory and distinct public introductions to interactive tools', () => {
  const read = file => readFileSync(file, 'utf8');
  assert.match(read('planning/index.html'), /href="\.\.\/pathways\/"/);
  assert.ok(read('career-assessment/index.html').includes('next=%2Fassessment%2F'));
  assert.ok(read('assessment/index.html').includes('data-auth-gate="protected"'));
  for (const file of ['assets/js/dashboard-suite.js','assets/js/phase4-discovery.js','scripts/build-phase1-institution-site.mjs']) {
    assert.ok(!read(file).includes('university-connect/index.html'), file);
    assert.ok(read(file).includes('/universities/'), file);
  }
  assert.doesNotMatch(read('university-connect/index.html'), /<script|data-auth-gate|<form/i);
});

test('retired question redirects never shadow active questions or the directory', () => {
  const { hosting } = JSON.parse(readFileSync('firebase.json', 'utf8'));
  const redirects = hosting.redirects.filter(rule => rule.destination === '/questions/');
  const current = JSON.parse(readFileSync('data/questions.json', 'utf8')).questions;
  const seen = new Set();
  for (const { regex, type } of redirects) {
    assert.equal(type, 301);
    const pattern = new RegExp(regex);
    const group = regex.match(/^\^\/questions\/\(([a-z0-9|-]+)\)/);
    assert.ok(group);
    for (const slug of group[1].split('|')) {
      assert.ok(!seen.has(slug), slug);
      seen.add(slug);
      for (const suffix of ['', '/', '/index.html']) assert.ok(pattern.test('/questions/' + slug + suffix));
    }
    for (const { slug } of current) assert.ok(!pattern.test('/questions/' + slug + '/'), slug);
    assert.ok(!pattern.test('/questions/'));
  }
  assert.equal(seen.size, 188);
});

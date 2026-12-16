import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createRewriter, prepareHtml, prepareAuthGate } from '../tools/build/build-github-pages-preview.mjs';

const rewrite = createRewriter(['assets', 'study-abroad', 'data', 'skills', 'index.html']);
test('preview links, generated templates and fetch URLs retain the repository base path', () => {
  const urls = '<a href="/study-abroad/countries/">country</a><img src="/assets/logo.png"><a href="/">Home</a>';
  assert.equal(rewrite(urls), '<a href="/Scholyn/study-abroad/countries/">country</a><img src="/Scholyn/assets/logo.png"><a href="/Scholyn/">Home</a>');
  assert.equal(rewrite("fetch('/data/file.json'); location.href = `/skills/?q=${q}`;"), "fetch('/Scholyn/data/file.json'); location.href = `/Scholyn/skills/?q=${q}`;");
  assert.equal(rewrite('url(/assets/img.png)'), 'url(/Scholyn/assets/img.png)');
  assert.equal(rewrite('url(/Scholyn/assets/img.png)'), 'url(/Scholyn/assets/img.png)');
});
test('external, pre-prefixed and relative URLs are not mangled', () => {
  const text = `<a href="https://example.org/study-abroad/" data-url="//example.org/a" src="../assets/a.png" href="/Scholyn/skills/">`;
  assert.equal(rewrite(text), text);
  assert.equal(rewrite('path.split("/"); const pattern = /study-abroad/;'), 'path.split("/"); const pattern = /study-abroad/;');
});
test('preview HTML is noindex and blocks cross-origin connections and forms', () => {
  const html = prepareHtml('<html><head><meta name="robots" content="index,follow"><meta name="googlebot" content="index,follow"></head><body></body></html>', rewrite);
  assert.doesNotMatch(html, /content="index,follow"/);
  assert.match(html, /noindex,nofollow,noarchive/);
  assert.match(html, /connect-src 'self'; form-action 'self'/);
});
test('preview auth resolves roles, login, next and dashboard under the Pages base path', () => {
  const source = readFileSync(new URL('../assets/js/auth-gate.js', import.meta.url), 'utf8');
  const location = new URL('https://preview.example/Scholyn/student/dashboard.html');
  const context = { URL, location, document: { readyState: 'loading', addEventListener() {} }, window: { addEventListener() {} } };
  vm.runInNewContext(prepareAuthGate(source), context);
  assert.equal(context.modeFromPath(), 'protected');
  assert.deepEqual([...context.rolesForPath(location.pathname)], ['student', 'admin']);
  assert.equal(context.dashboardFor('student'), location.href);
  const login = new URL(context.loginUrl());
  assert.equal(login.pathname, '/Scholyn/auth/login.html');
  assert.equal(login.searchParams.get('next'), location.href);
  location.pathname = '/Scholyn/';
  assert.equal(context.modeFromPath(), 'home');
});

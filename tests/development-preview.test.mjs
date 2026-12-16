import test from 'node:test';
import assert from 'node:assert/strict';
import { createRewriter, prepareHtml } from '../tools/build/build-github-pages-preview.mjs';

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

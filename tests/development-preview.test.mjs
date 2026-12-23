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

test('legacy directory roots converge on the new Pages routes and preserve search terms', () => {
  const html = '<html><head></head><body>Fallback</body></html>';
  for (const [folder,type] of [['careers','Career'],['courses','Course'],['exams','Exam']]) {
    const prepared = prepareHtml(html, rewrite, folder + '/index.html');
    const script = prepared.match(/<script>([\s\S]+?)<\/script>/)[1];
    for (const [suffix,expected] of [['',''],['?search=art%20%26%20design','&q=art+%26+design'],['?q=M.Sc.','&q=M.Sc.'],['?domain=engineering',null],['#specialisation',null]]) {
      const location = new URL('https://preview.example/Scholyn/'+folder+'/'+suffix);
      let target = null;
      location.replace = url => {target=url;};
      vm.runInNewContext(script, {URL,URLSearchParams,location});
      assert.equal(target,expected===null ? null : location.origin+'/Scholyn/discover/?type='+type+expected);
    }
    assert.equal(prepareHtml(html,rewrite,folder+'/a-guide/index.html'),prepareHtml(html,rewrite));
  }
  assert.doesNotMatch(prepareHtml(html,rewrite,'discover/index.html'),/location\.replace/);
});

test('nested review pages get the Scholyn favicon exactly once',()=>{
  for (const original of ['', '<link rel="icon" href="../assets/images/logo.png">']) {
    const html = prepareHtml('<html><head>'+original+'</head><body></body></html>', rewrite, 'courses/example/index.html');
    assert.equal(html.match(/rel="icon"/g)?.length,1);
    assert.ok(html.includes(original || 'href="/Scholyn/assets/images/logo.png"'));
  }
});

test('all Discover headers and sign-in screens use the homepage mark',()=>{
  const read = path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
  const logo = /<img\b[^>]*src="\.\.\/assets\/images\/logo\.png"/g;
  const discover = read('discover/index.html');
  assert.equal(discover.match(logo)?.length,2);
  assert.doesNotMatch(discover,/data-icon="shield"/);
  for (const page of ['login','forgot-password','role-selection','welcome','register-school','register-student','register-counselor']) {
    const html=read('auth/'+page+'.html');
    assert.equal(html.match(logo)?.length,1,page);
    const source=read('src/features/authentication/auth/'+page+'.source.html');
    const mark=/<div class="brand-(?:logo|icon)">.*?<\/div>/s;
    assert.equal(html.match(mark)?.[0],source.match(mark)?.[0],page);
  }
  assert.doesNotMatch(read('assets/css/auth.css'),/\.brand-(?:logo|icon)::before/);
});

test('The campus root stays in place and old profile URLs use the current library',async()=>{
  const {campusProfiles,legacyCampusPage} = await import('../tools/build/campus-pages.mjs');
  const html = prepareHtml('<head></head>',rewrite,'universities/index.html');
  assert.doesNotMatch(html,/location.replace/);
  const profiles = await campusProfiles('.');
  assert.equal(profiles.size,JSON.parse(readFileSync('assets/directory-institutions.json')).length);
  for(const [file,content] of profiles) {
    assert.ok(content.includes('../#/universities/'+file.split('/')[1]));
    const json = JSON.parse(content.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
    assert.equal(json['@type'],'CollegeOrUniversity');
    assert.ok(json.name && json.url);
    const links=[...content.matchAll(/<a href="([^"]+)"/g)].map(match=>match[1]);
    assert.equal(links.length,new Set(links).size,file);
  }
  assert.match(legacyCampusPage('universities/aishe-u-0786/index.html',''),/universities\/\?id=aishe-u-0786/);
});

test('Study Abroad preview links to live privacy details without enabling account access', () => {
  const source = readFileSync(new URL('../study-abroad/index.html', import.meta.url), 'utf8');
  const preview = prepareHtml(source, rewrite, 'study-abroad/index.html');
  assert.match(source, /href="\.\.\/auth\/student-guide-privacy\.html">Privacy<\/a>/);
  assert.match(preview, /href="https:\/\/scholyn\.in\/auth\/student-guide-privacy\.html">Privacy \(live site\)<\/a>/);
  assert.match(preview, /connect-src 'self'; form-action 'self'/);
  assert.doesNotMatch(preview, /href="\.\.\/auth\/student-guide-privacy\.html"/);
});

test('the development privacy fallback never collects credentials', () => {
  const html = readFileSync(new URL('../auth/student-guide-privacy.html', import.meta.url), 'utf8');
  assert.match(html, /noindex,nofollow/);
  assert.match(html, /https:\/\/scholyn\.in\/auth\/student-guide-privacy\.html/);
  assert.doesNotMatch(html, /<(?:form|input|script)\b/i);
});

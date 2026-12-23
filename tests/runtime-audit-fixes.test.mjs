import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { readFileSync, existsSync } from 'node:fs';
const read = path => readFileSync(path, 'utf8');

test('tracked homepage index includes published course and exam routes', () => {
    const data = JSON.parse(read('data/generated/public-search-index.json'));
    assert.equal(data.source, 'published-seo-collections');
    for (const [kind, directory] of [['Career','careers'], ['Course','courses'], ['Exam','exams']]) {
        const matches = data.records.filter(item => item.kind === kind && !item.directory);
        assert(matches.length > 0, kind);
        const map = read('sitemap-' + directory + '.xml');
        for (const item of matches) {
            assert.match(item.href, /^\/(?:careers|courses|exams)\/[a-z0-9-]+\/$/);
            assert(existsSync(item.href.slice(1) + 'index.html'), item.href);
            assert(map.includes('https://scholyn.in' + item.href + '</loc>'), item.href);
        }
    }
});

test('homepage search accepts canonical and repository-prefixed routes only', () => {
    const fn = read('assets/js/app-home.js').match(/function normalizePublicSearchHref\(href\) \{[\s\S]+?\n\}/)[0];
    for (const base of ['/', '/Scholyn/']) {
        const context = { homepageSearchBasePath: base };
        vm.runInNewContext(fn, context);
        assert.equal(context.normalizePublicSearchHref('/courses/test-course/'), base + 'courses/test-course/');
        assert.equal(context.normalizePublicSearchHref(base + 'exams/test-exam/'), base + 'exams/test-exam/');
        assert.equal(context.normalizePublicSearchHref('//elsewhere.example/courses/example/'), '');
        assert.equal(context.normalizePublicSearchHref('/dashboard/example/'), '');
    }
});

test('approved public sitemap hubs stay separate from noindex and auth routes', () => {
    const map = read('sitemap-static.xml');
    assert.match(map, /scholyn\.in\/planning\//);
    for (const route of ['assessment', 'counselor-academy', 'university-connect']) assert(!map.includes('/' + route + '/'));
});

test('directory reflects the public guidance profile and does not read the expired staging audit', () => {
    const profiles = JSON.parse(read('data/counselors.json')).counselors;
    assert.equal(profiles.length, 1);
    for (const key of ['name','credential','photo','contact']) assert.ok(read('career-guidance/index.html').includes(profiles[0][key]));
    assert.match(read('assets/js/experts.js'), /profile\?\.verified === true/);
    assert.doesNotMatch(read('assets/js/admin-phase4.js'), /data\/staging\//);
    assert.match(read('campus/index.html'), /url=\.\.\/universities\//);
    assert.match(read('university-connect/index.html'), /noindex,follow/);
});

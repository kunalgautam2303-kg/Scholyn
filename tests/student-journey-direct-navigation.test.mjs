import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { renderEntityPage } from '../scripts/scholyn-seo/renderers.mjs';
import { resolveCareerReturn } from '../assets/js/course-guide-library.js';

const root = new URL('../', import.meta.url);
const rootPath = fileURLToPath(root);
const read = relative => fs.readFileSync(new URL(relative, root), 'utf8');

test('all public Career Library View Career links point to actual specific pages', () => {
  const html = read('careers/index.html');
  const matches = [...html.matchAll(/<a href="(\/careers\/[a-z0-9-]+\/)">View Career/g)];
  assert.ok(matches.length >= 250, 'expected hundreds of published career detail links');
  assert.equal(new Set(matches.map(match => match[1])).size, matches.length, 'career links must be unique');
  for (const [, href] of matches) {
    assert.ok(fs.existsSync(path.join(rootPath, href.slice(1), 'index.html')), `Missing detail page: ${href}`);
  }
});

test('every public career card opens its own named profile', () => {
  const html = read('careers/index.html');
  const cards = [...html.matchAll(/<article class="career-card library-item"[\s\S]*?<\/article>/g)];
  assert.ok(cards.length >= 250);
  for (const match of cards) {
    const card = match[0];
    const title = /<h3>([^<]+)<\/h3>/.exec(card)?.[1];
    const slug = /href="\/careers\/([a-z0-9-]+)\/">View Career/.exec(card)?.[1];
    assert.ok(title && slug, 'career card needs its own title and URL');
    const detail = read('careers/' + slug + '/index.html');
    assert.ok(detail.includes('<h1>' + title + '</h1>'), 'Career mismatch: ' + title + ' -> ' + slug);
  }
});

test('all 229 approved course profile paths and every current discovery card remain present', () => {
  const courses = JSON.parse(read('data/courses.json')).courses || [];
  assert.equal(courses.length, 229);
  for (const course of courses) {
    const slug = course.slug || course.id;
    assert.ok(slug && fs.existsSync(path.join(rootPath, 'courses', slug, 'index.html')), 'Missing course: ' + slug);
  }
  const html=read('courses/index.html');
  const held = read('docs/course-review-queue.csv').trim().split(/\r?\n/).slice(1).map(row=>row.split(',')[0]);
  // Three duplicate B.Tech titles already have a single card per programme.
  assert.equal((html.match(/data-course-title=/g) || []).length + held.length, 226);
  for (const id of held) assert.ok(!html.includes('/courses/'+id+'/'));
});

test('all 150 public exam detail paths remain present', () => {
  const dirs = fs.readdirSync(path.join(rootPath, 'exams'), { withFileTypes: true })
    .filter(entry => entry.isDirectory() && fs.existsSync(path.join(rootPath, 'exams', entry.name, 'index.html')));
  assert.ok(dirs.length >= 150, 'The published exam set must retain at least 150 detail routes');
});

test('Career Library client has canonical ownership and keeps source mirror identical', () => {
  const library = read('assets/js/career-library.js');
  assert.equal(library, read('src/pages/careers/career-library.js'));
  assert.match(library, /CANONICAL_CAREER_DOMAINS/);
  assert.match(library, /const byId = new Map\(\)/);
});

test('homepage searches open the exact published career, course or exam rather than generic search', () => {
  const home = read('assets/js/app-home.js');
  assert.equal(home, read('src/pages/public/app-home.js'));
  assert.match(home, /matches\.length === 1/);
  assert.match(home, /window\.location\.href = matches\[0\]/);
  assert.match(home, /data\/generated\/public-search-index\.json/);
  assert.match(home, /href: \`\/careers\/\$\{encodeURIComponent\(career\.id\)\}\/\`/);
  assert.doesNotMatch(home, /href: \`careers\/details\.html\?domain=/);
});

test('career-card clicks, title links and course bridges support canonical profile URLs', () => {
  const runtime = read('assets/js/career-flow-unification.js');
  assert.equal(runtime, read('src/pages/careers/career-flow-unification.js'));
  assert.match(runtime, /const profileHref = `\/careers\/\$\{encodeURIComponent\(identity\.careerId\)\}\/\`/);
  assert.match(runtime, /heading\.replaceChildren\(titleLink\)/);
  assert.match(runtime, /window\.location\.assign\(profileHref\)/);
  assert.match(runtime, /const canonical = \//);
  assert.match(runtime, /careerLibraryState\.careers/);
  assert.match(runtime, /event\.target\.closest\?\.\("a, button, input, label, select, textarea, summary"\)/);
});

test('career detail is about the clicked career and gives next actions with disclosed evidence boundaries', () => {
  const career = {
    title: 'Test Research Designer',
    slug: 'test-research-designer',
    domain: { id: 'design' },
    overview: 'The work of a test research designer includes observing users, interviewing people and testing product concepts.',
    _relatedLinks: [
      { label: 'B.Des Fashion Design', href: '/courses/b-des-fashion-design/', relationship: 'relatedCourses' },
      { label: 'Unverified Similar Course', href: '/courses/random-unverified/', relationship: 'automatic-context' }
    ]
  };
  const html = renderEntityPage('careers', career, { careers: [career], courses: [], exams: [] });
  assert.match(html, /Career profile/);
  assert.match(html, /Next steps for Test Research Designer/);
  assert.match(html, /Course: B\.Des Fashion Design/);
  assert.match(html, /\/courses\/b-des-fashion-design\//);
  assert.doesNotMatch(html, /random-unverified/);
  assert.match(html, /\/universities\//);
  assert.match(html, /\/careers\//);
});

test('a career without exact course links offers scoped discovery instead of pretending an exact match', () => {
  const career = { title: 'Test Career', slug: 'test-career', domain: { id: 'engineering' }, overview: 'Test career overview' };
  const html = renderEntityPage('careers', career, { careers: [career], courses: [], exams: [] });
  assert.match(html, /careerDomain=engineering/);
  assert.match(html, /An exact course-to-career qualification link is not yet verified/);
  assert.match(html, /Explore related study areas/);
});

test('career-to-course discovery preserves the selected role and offers a direct return', () => {
  const career = {
    title: 'Graphic Designer',
    slug: 'graphic-designer',
    domain: { id: 'design' },
    overview: 'A graphic designer communicates information using typography, image and composition.'
  };
  const careerHtml = renderEntityPage('careers', career, { careers: [career], courses: [], exams: [] });
  assert.match(careerHtml, /careerDomain=design/);
  assert.match(careerHtml, /career=graphic-designer/);
  const course = read('assets/js/course-guide-library.js');
  assert.match(course, /href.searchParams.set\('fromCareer', sourceCareer\)/);
  assert.match(course, /showCareerReturn\(detail\)/);
  assert.match(course, /back.href = '\/careers\/' \+ encodeURIComponent\(sourceCareer\)/);
  const courseHtml = renderEntityPage('courses', { title: 'B.Des', slug: 'b-des' }, { careers: [], courses: [], exams: [] });
  assert.match(courseHtml, /<script type="module" src="\/assets\/js\/course-guide-library.js"><\/script>/);
});


test('related course links in a career sidebar preserve the exact source career', () => {
  const career = {
    title: 'Graphic Designer', slug: 'graphic-designer', domain: { id: 'design' },
    overview: 'Visual communication with type and images.',
    _relatedLinks: [
      { label: 'B.Des Fashion Design', href: '/courses/b-des-fashion-design/', relationship: 'relatedCourses' }
    ]
  };
  const course = { title: 'B.Des Fashion Design', slug: 'b-des-fashion-design' };
  const html = renderEntityPage('careers', career, { careers: [career], courses: [course], exams: [] });
  const sidebar = html.split('<aside class="seo-card" aria-label="Related Scholyn links">')[1] || '';
  assert.ok(sidebar, 'Career sidebar must be rendered');
  assert.match(sidebar, /href="\/courses\/b-des-fashion-design\/\?fromCareer=graphic-designer&amp;fromCareerName=Graphic\+Designer"/);
  assert.equal((sidebar.match(/fromCareer=graphic-designer/g) || []).length, 1);
});

test('course return navigation recovers explicit context and same-origin career referrals', () => {
  const origin = 'https://scholyn.in';
  assert.deepEqual(
    resolveCareerReturn('?fromCareer=graphic-designer&fromCareerName=Graphic%20Designer', '', origin),
    { slug: 'graphic-designer', name: 'Graphic Designer' }
  );
  assert.deepEqual(
    resolveCareerReturn('', origin + '/careers/graphic-designer/', origin),
    { slug: 'graphic-designer', name: 'Graphic Designer' }
  );
  assert.deepEqual(
    resolveCareerReturn('', origin + '/courses/?career=graphic-designer&careerName=Graphic%20Designer', origin),
    { slug: 'graphic-designer', name: 'Graphic Designer' }
  );
  assert.equal(resolveCareerReturn('', 'https://example.org/careers/graphic-designer/', origin), null);
  assert.equal(resolveCareerReturn('', origin + '/careers/', origin), null);
  assert.equal(resolveCareerReturn('', '', origin), null);
});

test('course and exam pages provide direct next-step navigation', () => {
  const course = renderEntityPage('courses', { title: 'Test Course', slug: 'test-course', subjects: ['Practice'] }, { courses: [], careers: [], exams: [] });
  const exam = renderEntityPage('exams', { title: 'Test Exam', slug: 'test-exam', overview: 'Entrance examination' }, { courses: [], careers: [], exams: [] });
  assert.match(course, /Plan beyond Test Course/);
  assert.match(course, /href="#course-colleges"/);
  assert.match(exam, /What can this exam connect to/);
  assert.match(exam, /href="\/careers\/"/);
});

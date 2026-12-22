import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const file = relative => new URL('../' + relative, import.meta.url);
const read = relative => readFile(file(relative), 'utf8');

test('general public signup goes straight to the no-code account, and admin entry is homepage-only', async () => {
  for (const path of ['index.html', 'src/pages/public/home/index.source.html']) {
    const html = await read(path);
    assert.match(html, /href="\.\/auth\/student-guide-signup\.html" data-guest>Create your free account/);
    assert.match(html, /href="\.\/auth\/student-guide-signup\.html">Create student account/);
    assert.doesNotMatch(html, /href="\.\/auth\/register-student\.html"/);
    const [header, rest] = html.split('</header>');
    assert.equal((header.match(/href="\.\/auth\/login\.html\?mode=admin"/g) || []).length, 2,
      'homepage desktop header and mobile menu carry the admin link');
    assert.doesNotMatch(rest, /mode=admin/);
  }
  for (const path of ['auth/login.html', 'auth/welcome.html', 'faq/index.html']) {
    const html = await read(path);
    assert.match(html, /href="(?:\.\.\/auth\/)?student-guide-signup\.html"/);
    assert.doesNotMatch(html, /href="[^"]*(?:mode=admin|role-selection\.html)"/);
  }
  for (const path of ['auth/role-selection.html', 'src/features/authentication/auth/role-selection.source.html']) {
    const html = await read(path);
    assert.match(html, /http-equiv="refresh" content="0;url=student-guide-signup\.html"/);
    assert.match(html, /href="student-guide-signup\.html">Continue to student signup/);
    assert.doesNotMatch(html, /role-card|register-(?:school|counselor|student)|mode=admin/);
  }
  const signup = await read('auth/student-guide-signup.html');
  for (const id of ['guideStudentName', 'guideStudentClass', 'guideStudentPhone', 'email']) {
    assert.match(signup, new RegExp('id="' + id + '"'));
  }
  assert.doesNotMatch(signup, /id="(?:schoolCode|associatedSchoolName)"/);
});

test('school gateway keeps code enrolment and its required school field', async () => {
  const schools = await read('schools/index.html');
  assert.match(schools, /href="\.\.\/auth\/login\.html\?mode=school"/);
  assert.match(schools, /href="\.\.\/auth\/register-school\.html"/);
  assert.match(schools, /href="\.\.\/auth\/register-counselor\.html"/);
  assert.doesNotMatch(schools, /mode=admin|student-guide-signup\.html/);
  assert.match(schools, /data-school-apply href="\.\.\/auth\/register-student\.html">New student/);
  assert.match(schools, /href="\.\.\/auth\/register-student\.html">Join with a school code/);
  assert.match(await read('auth/register-student.html'), /id="schoolCode"[^>]+required/);
});

test('subscription tool onboarding starts at Schools without changing the protected sign-in', async () => {
  const assessment = await read('career-assessment/index.html');
  assert.match(assessment, /href="\/auth\/login\.html\?next=%2Fassessment%2F">Sign in to start/);
  assert.match(assessment, /href="\/schools\/\?from=assessment">Join through your school/);
  assert.doesNotMatch(assessment, /href="[^"]*register-student\.html/);
  assert.equal(await read('tools/seo/publication/renderers.mjs'), "#!/usr/bin/env node\n// Compatibility entry point; edit the canonical implementation instead.\nexport * from \"../../../scripts/scholyn-seo/renderers.mjs\";\n");
  for (const path of ['scripts/scholyn-seo/renderers.mjs']) {
    const source = await read(path);
    assert.match(source, new RegExp('/schools/\\?\\$\\{params\\.toString\\(\\)\\}'));
    assert.match(source, /Join through your school/);
    assert.doesNotMatch(source, /\/auth\/register-student\.html\?/);
  }
  const gateway = await read('assets/js/school-gateway.js');
  assert.match(gateway, /get\('from'\) === 'assessment'/);
  assert.match(gateway, /searchParams\.set\('next', new URL\('\.\.\/assessment\/', location\.href\)\.href\)/);
});

test('public polish creates and repairs generic student footer signups without modifying school links', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'scholyn-signup-'));
  try {
    await mkdir(join(directory, '.seo'));
    const existing = '<footer data-scholyn-public-shell="footer"><a href="/auth/register-student.html">Create student account</a><a href="/auth/register-student.html">Join with a school code</a></footer><p>Create a student account to save careers, exams and planning notes.</p><a class="seo-chip" data-discovery-cta="account-creation" href="/auth/register-student.html?utm_campaign=account-creation">Create student account</a>';
    await writeFile(join(directory, 'new.html'), '<html><head></head><body></body></html>');
    await writeFile(join(directory, 'existing.html'), '<html><head></head><body>' + existing + '</body></html>');
    await writeFile(join(directory, '.seo', 'seo-manifest.json'), JSON.stringify({ pages: [
      { type: 'questions', outputFile: 'new.html' }, { type: 'questions', outputFile: 'existing.html' }
    ] }));
    const run = spawnSync(process.execPath, [fileURLToPath(file('scripts/polish-public-seo-ui.mjs'))],
      { cwd: directory, encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    for (const name of ['new.html', 'existing.html']) {
      const html = await readFile(join(directory, name), 'utf8');
      assert.match(html, /href="\/auth\/student-guide-signup\.html">Create student account/);
      assert.doesNotMatch(html, /href="\/auth\/register-student\.html">Create student account/);
      if (name === 'existing.html') assert.match(html, /href="\/auth\/register-student\.html">Join with a school code/);
      if (name === 'existing.html') {
        assert.match(html, /href="\/schools\/\?utm_campaign=account-creation">Join through your school/);
        assert.doesNotMatch(html, /register-student\.html\?utm_campaign=account-creation/);
      }
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

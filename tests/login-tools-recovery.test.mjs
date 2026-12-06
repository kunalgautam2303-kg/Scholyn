import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

const read = relative => fs.readFile(new URL(`../${relative}`, import.meta.url), 'utf8');

test('assessment, planning and counselor workspace use the unified Firebase auth gate', async () => {
  for (const file of ['assessment/index.html','assessment/report.html','careers/guides.html','careers/guide.html','counselor-academy/index.html','counselor-academy/topic.html']) {
    const html = await read(file);
    assert.match(html, /data-auth-gate="protected"/i, `${file} must be a protected route`);
    assert.match(html, /firebase-service\.js/i, `${file} must load the Firebase service`);
    assert.match(html, /auth-gate\.js/i, `${file} must use the canonical auth gate`);
    assert.doesNotMatch(html, /auth-guard\.js/i, `${file} must not use the legacy auth guard`);
  }
});

test('login checks Firebase before redirecting an existing browser session', async () => {
  const source = await read('assets/js/login-session-redirect.js');
  assert.match(source, /backend\.getCurrentSession\(\)/);
  assert.match(source, /clearCachedSession/);
  assert.match(source, /Your saved session was not cleared/);
  assert.doesNotMatch(source, /JSON\.parse\(localStorage\.getItem\("scholynPrototypeSession"/);
});

test('successful login can return directly to the originally requested Scholyn tool', async () => {
  const login = await read('auth/login.html');
  const returnRoute = await read('assets/js/login-return-route.js');
  assert.match(login, /login-return-route\.js/);
  assert.match(returnRoute, /url\.origin === location\.origin/);
  assert.match(returnRoute, /new URLSearchParams\(location\.search\)\.get\("next"\)/);
  assert.doesNotMatch(returnRoute, /isAccountActive/);
});

test('protected tools fail closed until school entitlement is active', async () => {
  const gate = await read('assets/js/auth-gate.js');
  assert.match(gate, /paidToolPaths/);
  assert.match(gate, /isPaidToolPath/);
  assert.match(gate, /profile\.entitlementActive !== true/);
  assert.match(gate, /dashboardFor\(role\)/);
  for (const path of ['/assessment/', '/careers/guides.html', '/counselor-academy/']) {
    assert.match(gate, new RegExp(path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
});

test('role dashboards consume the canonical verified auth session without starting a second session read', async () => {
  const gate = await read('assets/js/auth-gate.js');
  const dashboard = await read('assets/js/role-dashboard.js');
  const recovery = await read('assets/js/role-dashboard-recovery.js');
  assert.match(gate, /window\.ScholynVerifiedSession = session \|\| null/);
  assert.match(gate, /scholyn-auth-ready/);
  assert.match(dashboard, /waitForVerifiedAuthSession/);
  assert.match(dashboard, /window\.ScholynVerifiedSession/);
  assert.match(dashboard, /scholyn-auth-ready/);
  assert.match(dashboard, /scholyn-workspace-ready/);
  assert.doesNotMatch(dashboard, /readVerifiedSession/);
  assert.doesNotMatch(dashboard, /getCurrentSession\(\)/);
  assert.match(recovery, /scholyn-auth-ready/);
  assert.match(recovery, /startWorkspaceWatchdog/);
  assert.doesNotMatch(recovery, /}, 12000\)/);
});

test('dashboard renderer is module-scoped so auth gate globals cannot block it with lexical redeclaration', async () => {
  for (const file of ['student/dashboard.html', 'school/dashboard.html', 'counselor/dashboard.html']) {
    const html = await read(file);
    assert.match(html, /<script type="module" src="\.\.\/assets\/js\/role-dashboard\.js"><\/script>/i, `${file} must load the renderer as a module`);
  }
  const gate = await read('assets/js/auth-gate.js');
  const dashboard = await read('assets/js/role-dashboard.js');
  assert.match(gate, /^const SESSION_KEY/m);
  assert.match(dashboard, /^const SESSION_KEY/m);
});

test('Career Assessment and Career Planning remain separate product surfaces', async () => {
  const assessment = await read('assessment/index.html');
  const report = await read('assessment/report.html');
  const planning = await read('careers/guides.html');
  const guide = await read('careers/guide.html');
  assert.doesNotMatch(assessment, /careers\/guides\.html/i);
  assert.doesNotMatch(report, /careers\/guides\.html/i);
  assert.doesNotMatch(planning, /assessment\/index\.html/i);
  assert.doesNotMatch(guide, /assessment\/index\.html/i);
  assert.match(assessment, /Career Assessment/);
  assert.match(planning, /Career Planning Tools/);
});

test('homepage exposes direct protected tools and Career Counselor Workspace', async () => {
  const home = await read('index.html');
  assert.match(home, /href="assessment\/index\.html"/i);
  assert.match(home, /href="careers\/guides\.html"/i);
  assert.match(home, /Career Counselor Workspace/i);
  assert.match(home, /href="counselor-academy\/index\.html"/i);
  assert.match(home, /data-scholyn-logout/);
  assert.match(home, /home-session-ui\.js/);
});

test('private tools never start as an unexplained empty screen', async () => {
  const assessment = await read('assessment/index.html');
  const report = await read('assessment/report.html');
  const workspace = await read('counselor-academy/index.html');
  const fallback = await read('assets/js/tool-load-fallback.js');
  assert.match(assessment, /Loading Career Assessment/);
  assert.match(report, /Loading your report/);
  assert.match(workspace, /Loading school-linked students/);
  assert.match(fallback, /Retry Tool/);
  assert.match(fallback, /unhandledrejection/);
});

test('career counselor learning content remains available inside counselor workspace', async () => {
  const dashboard = await read('assets/js/role-dashboard-recovery.js');
  const workspacePage = await read('counselor-academy/index.html');
  const academyData = JSON.parse(await read('data/counselor-academy.json'));
  assert.match(dashboard, /Career Counselor Workspace/);
  assert.match(dashboard, /counselor-academy\/index\.html/);
  assert.match(dashboard, /Career Planning Tools/);
  assert.match(dashboard, /Career Assessment/);
  assert.match(workspacePage, /Counseling Knowledge & Practice/);
  assert.match(workspacePage, /Career Counselor Learning Modules/);
  assert.ok(Array.isArray(academyData.modules) && academyData.modules.length > 0);
  const topicTitles = academyData.modules.flatMap(module => module.topics || []).map(topic => topic.title);
  assert.ok(topicTitles.includes('STEM and Non-STEM Pathways'));
  assert.ok(topicTitles.includes('Introduction to Career Coaching'));
});

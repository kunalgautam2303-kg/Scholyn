import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const requireTool = process.env.SCHOLYN_PLAYWRIGHT_ROOT
  ? createRequire(resolve(process.env.SCHOLYN_PLAYWRIGHT_ROOT, 'package.json'))
  : createRequire(import.meta.url);
const { chromium } = requireTool('playwright');
const base = process.env.SCHOLYN_QA_ORIGIN || 'http://127.0.0.1:8178';
const signup = '/auth/student-guide-signup.html';
const admin = '/auth/login.html?mode=admin';
const school = '/auth/login.html?mode=school';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });

async function context(width) {
  const c = await browser.newContext({ viewport: { width, height: 820 }, reducedMotion: 'reduce' });
  await c.route('**/*', route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== base || req.method() !== 'GET') return route.abort();
    if (url.pathname === '/assets/js/auth-persistence.js') {
      return route.fulfill({ contentType: 'application/javascript', body: 'window.ScholynAuthPersistenceReady = Promise.resolve();' });
    }
    if (url.pathname === '/assets/js/firebase-service.js') {
      return route.fulfill({ contentType: 'application/javascript', body:
        'window.ScholynFirebase = { getCurrentSession: async () => null }; window.dispatchEvent(new Event("scholyn-firebase-ready"));'
      });
    }
    return route.continue();
  });
  return c;
}

try {
  for (const width of [390, 1024, 1440]) {
    const c = await context(width);
    const p = await c.newPage();
    await p.goto(base + '/');
    if (width < 901) await p.locator('.scholyn-public-menu summary').click();
    const nav = p.getByRole('navigation', { name: width < 901 ? 'Mobile navigation' : 'Primary navigation', exact: true });
    await nav.getByRole('link', { name: 'Admin Sign In', exact: true }).click();
    await p.waitForURL(base + admin);
    await p.getByRole('heading', { name: 'Admin sign-in', exact: true }).waitFor();
    assert.equal(await p.getByRole('link', { name: /create .*account/i }).count(), 0);
    assert.equal(await p.locator('a[href*="mode=admin"]').count(), 0);
    await p.goto(base + '/');
    if (width < 901) await p.locator('.scholyn-public-menu summary').click();
    await nav.getByRole('link', { name: 'Sign In', exact: true }).click();
    await p.waitForURL(base + '/auth/login.html');
    assert.equal(await p.locator('a[href*="mode=admin"]').count(), 0);
    await p.getByRole('link', { name: 'Create an account', exact: true }).click();
    await p.waitForURL(base + signup);
    await p.locator('#guideStudentName').waitFor();
    assert.equal(await p.locator('#schoolCode').count(), 0);
    await p.goto(base + '/');
    await p.getByRole('link', { name: 'Create student account', exact: true }).click();
    await p.waitForURL(base + signup);
    await p.goto(base + '/auth/role-selection.html');
    await p.waitForURL(base + signup);
    await c.close();
  }

  const c = await context(1280);
  const p = await c.newPage();
  await p.goto(base + '/schools/');
  assert.equal(await p.locator('a[href*="mode=admin"]').count(), 0);
  for (const [role, text, href] of [
    ['Counsellor', 'Join a school', '../auth/register-counselor.html'],
    ['Principal', 'Register a school', '../auth/register-school.html'],
    ['Student', 'New student', '../auth/register-student.html']
  ]) {
    await p.getByRole('tab', { name: role, exact: true }).click();
    const panel = p.getByRole('tabpanel');
    assert.equal(await panel.getByRole('link', { name: text, exact: true }).getAttribute('href'), href);
    assert.ok(await panel.locator('a[href="../auth/login.html?mode=school"]').count());
  }
  await p.getByRole('tabpanel').getByRole('link', { name: 'New student', exact: true }).click();
  const code = p.getByRole('tabpanel').frameLocator('iframe').locator('#schoolCode');
  await code.waitFor();
  assert.equal(await code.getAttribute('required'), '');
  await p.goto(base + '/career-assessment/');
  assert.equal(await p.getByRole('link', { name: 'Sign in to start' }).getAttribute('href'), '/auth/login.html?next=%2Fassessment%2F');
  assert.equal(await p.locator('a[href*="register-student.html"]').count(), 0);
  await p.getByRole('link', { name: 'Join through your school', exact: true }).click();
  await p.waitForURL(base + '/schools/?from=assessment');
  const assessSignIn = p.getByRole('tabpanel').getByRole('link', { name: 'Sign in to your dashboard' });
  const assessReturn = new URL(await assessSignIn.getAttribute('href'), base);
  assert.equal(assessReturn.searchParams.get('mode'), 'school');
  assert.equal(assessReturn.searchParams.get('next'), base + '/assessment/');
  await p.goto(base + school);
  await p.getByRole('heading', { name: 'School Dashboard sign-in', exact: true }).waitFor();
  await p.getByRole('link', { name: 'Back to the School Dashboard', exact: true }).waitFor();
  assert.equal(await p.locator('a[href="student-guide-signup.html"]:visible, a[href*="mode=admin"]').count(), 0);
  await c.close();
  console.log('Verified homepage-only admin entry, direct no-code signup, legacy redirect and separate school registration at three widths.');
} finally {
  await browser.close();
}

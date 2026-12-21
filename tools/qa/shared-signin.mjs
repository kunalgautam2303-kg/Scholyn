import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const qaModules = process.env.SCHOLYN_PLAYWRIGHT_ROOT
  ? createRequire(resolve(process.env.SCHOLYN_PLAYWRIGHT_ROOT, 'package.json'))
  : createRequire(import.meta.url);
const { chromium } = qaModules('playwright');
const base = process.env.SCHOLYN_QA_ORIGIN || 'http://127.0.0.1:8178';
const output = process.env.SCHOLYN_QA_OUTPUT || 'artifacts/shared-signin-qa';
const signedIn = (role, provider = 'firebase', profile = {}) => ({
  uid: 'fictional-user', role, provider,
  profile: { accountStatus: 'active', entitlementActive: true, emailVerified: true, schoolLinkStatus: 'verified', ...profile }
});
const login = '/auth/login.html';
const admin = login + '?mode=admin';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
await mkdir(output, { recursive: true });

async function fixture({ width = 1280, initial = null, response = null, claim = false, fail = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 820 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const errors = [], external = [], posts = [];
  page.on('pageerror', error => errors.push(error.message));
  await context.route('**/*', route => {
    const req = route.request(), url = new URL(req.url());
    if (url.origin !== base) { external.push(url.origin); return route.abort(); }
    if (req.method() !== 'GET') { posts.push(req.method()); return route.abort(); }
    if (url.pathname === '/assets/js/auth-persistence.js') {
      return route.fulfill({ contentType: 'application/javascript', body: 'window.ScholynAuthPersistenceReady = Promise.resolve();' });
    }
    if (url.pathname === '/assets/js/firebase-service.js') {
      // Auth backend fixture. Never call production Firebase or use real credentials.
      return route.fulfill({ contentType: 'application/javascript', body: `
        window.ScholynFirebase = {
          async getCurrentSession() { return ${JSON.stringify(initial)}; },
          async signIn({email, password}) {
            if (email !== 'fictional@example.invalid' || password !== 'fictional-password' || ${fail}) {
              throw Error('Check your email and password.');
            }
            return ${JSON.stringify(response)};
          },
          async hasCurrentAdminAccess(uid) { return uid === 'fictional-user' && ${claim}; },
          async saveRecord() {}
        };
        window.dispatchEvent(new Event('scholyn-firebase-ready'));
      ` });
    }
    if (req.isNavigationRequest() && ![login, '/'].includes(url.pathname)) {
      return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Destination reached (fixture)</title>' });
    }
    return route.continue();
  });
  return { context, page, errors, external, posts };
}

async function open(f, url = login) {
  await f.page.goto(base + url);
  await f.page.locator('html:not(.scholyn-login-checking)').waitFor();
}

async function submit(f, name = 'Sign in') {
  const email = f.page.getByLabel('Registered email');
  await email.fill('fictional@example.invalid');
  await f.page.getByLabel('Password', { exact: true }).fill('fictional-password');
  await f.page.getByRole('button', { name, exact: true }).click();
}

async function close(f) {
  assert.deepEqual(f.errors, []);
  assert.deepEqual(f.external, []);
  assert.deepEqual(f.posts, []);
  await f.context.close();
}

try {
  for (const width of [320, 375, 768, 1024, 1440]) {
    const f = await fixture({ width, response: signedIn('student') });
    await open(f);
    const page = f.page;
    await page.getByRole('heading', { name: 'Sign in', exact: true }).waitFor();
    assert.equal(await page.getByRole('link', { name: 'Forgot password?' }).getAttribute('href'), 'forgot-password.html');
    assert.equal(await page.getByRole('link', { name: 'Create an account' }).getAttribute('href'), 'role-selection.html');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.ok(await page.locator('.login-brand img').evaluate(img => img.complete && img.naturalWidth > 0));
    await page.screenshot({ path: `${output}/account-${width}.png` });
    const mode = page.getByRole('link', { name: 'Admin sign-in', exact: true });
    await mode.focus();
    assert.ok(await mode.evaluate(node => document.activeElement === node));
    await mode.press('Enter');
    await page.getByRole('heading', { name: 'Admin sign-in', exact: true }).waitFor();
    assert.equal(await page.getByRole('link', { name: 'Admin sign-in', exact: true }).getAttribute('aria-current'), 'page');
    assert.equal(await page.getByRole('link', { name: 'Create an account' }).count(), 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.screenshot({ path: `${output}/admin-${width}.png` });
    await submit(f, 'Sign in as admin');
    await page.getByRole('alert').getByText(/doesn’t have Scholyn admin access/).waitFor();
    assert.equal(new URL(page.url()).pathname, login);
    if (width === 375) await page.screenshot({ path: `${output}/admin-denied-375.png` });
    await close(f);
    console.log(width + 'px: responsive sign-in, keyboard admin navigation, and non-admin denial');
  }

  for (const [role, destination] of Object.entries({
    school: '/school/dashboard.html', counselor: '/counselor/dashboard.html', student: '/student/dashboard.html',
    admin: '/dashboard/dashboard.html', 'career-guide': '/careers/stream-guide.html'
  })) {
    const f = await fixture({ response: signedIn(role) });
    await open(f);
    await submit(f);
    await f.page.waitForURL(base + destination);
    await close(f);
  }

  const target = encodeURIComponent(base + '/assessment/index.html?view=report#summary');
  for (const next of [login + '?next=' + target, login + '?next=https%3A%2F%2Fexample.invalid%2F']) {
    const f = await fixture({ response: signedIn('student') });
    await open(f, next);
    await submit(f);
    await f.page.waitForURL(base + (next.includes('assessment') ? '/assessment/index.html?view=report#summary' : '/student/dashboard.html'));
    await close(f);
  }

  for (const [role, useExistingSession, profile] of [
    ['student', false, { entitlementActive: false }],
    ['school', true, { accountStatus: 'pending_approval', entitlementActive: false }],
    ['counselor', false, { schoolLinkStatus: 'pending_school_approval' }]
  ]) {
    const account = signedIn(role, 'firebase', profile);
    const f = await fixture(useExistingSession ? { initial: account } : { response: account });
    if (useExistingSession) await f.page.goto(base + login + '?next=' + target);
    else {
      await open(f, login + '?next=' + target);
      await submit(f);
    }
    await f.page.waitForURL(base + '/' + role + '/dashboard.html');
    await close(f);
  }

  const deep = login + '?next=' + encodeURIComponent(base + '/dashboard/school-approvals.html#pending');
  for (const options of [
    { initial: signedIn('admin'), claim: true, entry: deep, destination: '/dashboard/school-approvals.html#pending' },
    { response: signedIn('admin'), claim: true, entry: admin, destination: '/dashboard/dashboard.html' },
    { initial: signedIn('student'), claim: true, entry: deep },
    { initial: signedIn('admin'), claim: false, entry: admin },
    { response: signedIn('admin', 'local-test'), claim: true, entry: admin }
  ]) {
    const f = await fixture(options);
    if (options.initial && options.destination) {
      await f.page.goto(base + options.entry);
    } else {
      await open(f, options.entry);
      if (options.response) await submit(f, 'Sign in as admin');
    }
    if (options.destination) await f.page.waitForURL(base + options.destination);
    else {
      await f.page.getByText(/doesn’t have Scholyn admin access/).waitFor();
      assert.equal(new URL(f.page.url()).pathname, login);
    }
    await close(f);
  }

  const invalid = await fixture({ fail: true });
  await open(invalid);
  await submit(invalid);
  await invalid.page.getByRole('alert').getByText('Check your email and password.').waitFor();
  await close(invalid);
  console.log('Verified regular destinations, original tool return, external-return rejection, fresh/existing admin sessions, and failed sign-in.');
} finally {
  await browser.close();
}

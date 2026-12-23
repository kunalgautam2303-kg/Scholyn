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

async function fixture({ width = 1280, height = 820, reducedMotion = 'reduce', initial = null, response = null, claim = false, fail = false, guide = null, forbidGuideCheck = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion });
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
          async getCareerGuideSession() {
            if (${forbidGuideCheck}) throw Error('An institutional account must not use the guide fallback.');
            return ${JSON.stringify(guide)};
          },
          async hasCurrentAdminAccess(uid) { return uid === 'fictional-user' && ${claim}; },
          async saveRecord() {}
        };
        window.dispatchEvent(new Event('scholyn-firebase-ready'));
      ` });
    }
    if (req.isNavigationRequest() && ![login, '/', '/auth/student-guide-signup.html'].includes(url.pathname)) {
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
  const motion = await fixture({ width: 1366, height: 650, reducedMotion: 'no-preference' });
  await open(motion);
  assert.ok(await motion.page.getByRole('link', { name: 'Create an account', exact: true })
    .evaluate(node => Number(getComputedStyle(node).fontWeight) >= 700 && parseFloat(getComputedStyle(node).fontSize) >= 14));
  const desktop = await motion.page.evaluate(() => {
    const box = selector => document.querySelector(selector).getBoundingClientRect();
    const column = box('.login-column'), form = box('.login-card'), art = box('.login-blueprint');
    return {
      centered: Math.abs(form.left + form.width / 2 - (column.left + column.width / 2)) < 2,
      inView: box('.login-submit').bottom < innerHeight && box('.login-recovery').bottom < innerHeight,
      headerClear: form.top >= box('.login-header').bottom,
      footerClear: form.bottom <= box('.login-footer').top + 1,
      artSeparate: art.left >= column.right - 1
    };
  });
  assert.ok(Object.values(desktop).every(Boolean), JSON.stringify(desktop));
  await motion.page.screenshot({ path: `${output}/account-1366x650.png` });
  await close(motion);

  const calm = await fixture({ width: 1366, height: 650 });
  await open(calm);
  const staticArt = await calm.page.evaluate(() => {
    const path = document.querySelector('.login-route-draw');
    return {
      count: document.querySelector('.login-blueprint').getAnimations({ subtree: true }).length,
      offset: parseFloat(getComputedStyle(path).strokeDashoffset)
    };
  });
  assert.deepEqual(staticArt, { count: 0, offset: 0 });
  await close(calm);
  for (const route of [login, '/auth/student-guide-signup.html']) {
    const f = await fixture({ width: 1366, height: 650, reducedMotion: 'no-preference' });
    await open(f, route);
    const art = f.page.locator('.auth-motion-area');
    const state = await art.evaluate(el => el.getAnimations({ subtree: true }).map(a => ({
      loops: a.effect.getTiming().iterations === Infinity, state: a.playState
    })));
    assert.ok(state.length >= 3 && state.every(a => a.loops && a.state === 'running'), JSON.stringify(state));
    const pause = f.page.getByRole('checkbox', { name: 'Pause animation', exact: true });
    await pause.focus();
    await pause.press('Space');
    assert.ok(await pause.isChecked());
    await f.page.waitForFunction(() => document.querySelector('.auth-motion-area')
      .getAnimations({ subtree: true }).every(a => a.playState === 'paused'));
    await pause.press('Space');
    await f.page.waitForFunction(() => document.querySelector('.auth-motion-area')
      .getAnimations({ subtree: true }).every(a => a.playState === 'running'));
    await close(f);

    const reduced = await fixture({ width: 1366, height: 650 });
    await open(reduced, route);
    assert.equal(await reduced.page.locator('.auth-motion-area')
      .evaluate(el => el.getAnimations({ subtree: true }).length), 0);
    assert.equal(await reduced.page.getByRole('checkbox', { name: 'Pause animation', exact: true }).count(), 0);
    await close(reduced);
  }
  console.log('Both forms loop, pause/resume by keyboard, and respect reduced motion.');

  for (const width of [320, 375, 768, 1024, 1440]) {
    const f = await fixture({ width, response: signedIn('student') });
    await open(f);
    const page = f.page;
    await page.getByRole('heading', { name: 'Sign in', exact: true }).waitFor();
    assert.equal(await page.getByRole('link', { name: 'Forgot password?' }).getAttribute('href'), 'forgot-password.html');
    assert.equal(await page.getByRole('link', { name: 'Create an account' }).getAttribute('href'), 'student-guide-signup.html');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.ok(await page.locator('.login-brand img').evaluate(img => img.complete && img.naturalWidth > 0));
    await page.screenshot({ path: `${output}/account-${width}.png` });
    assert.equal(await page.locator('a[href*="mode=admin"]').count(), 0);
    await open(f, admin);
    await page.getByRole('heading', { name: 'Admin sign-in', exact: true }).waitFor();
    assert.equal(await page.locator('a[href*="mode=admin"]').count(), 0);
    assert.equal(await page.getByRole('link', { name: 'Create an account' }).count(), 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.screenshot({ path: `${output}/admin-${width}.png` });
    await submit(f, 'Sign in as admin');
    await page.getByRole('alert').getByText(/doesn’t have Scholyn admin access/).waitFor();
    assert.equal(new URL(page.url()).pathname, login);
    if (width === 375) await page.screenshot({ path: `${output}/admin-denied-375.png` });
    await close(f);
    console.log(width + 'px: responsive sign-in, separate admin entry, and non-admin denial');
  }

  for (const [role, destination] of Object.entries({
    school: '/school/dashboard.html', counselor: '/counselor/dashboard.html', student: '/student/dashboard.html',
    admin: '/dashboard/dashboard.html'
  })) {
    const f = await fixture({ response: signedIn(role), forbidGuideCheck: true });
    await open(f);
    await submit(f);
    await f.page.waitForURL(base + destination);
    await close(f);
  }

  const target = encodeURIComponent(base + '/careers/guides.html?view=report#summary');
  for (const next of [login + '?next=' + target, login + '?next=https%3A%2F%2Fexample.invalid%2F']) {
    const f = await fixture({ response: signedIn('student') });
    await open(f, next);
    await submit(f);
    await f.page.waitForURL(base + (next.includes('careers') ? '/careers/guides.html?view=report#summary' : '/student/dashboard.html'));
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

  const roleless = { uid: 'fictional-user', role: '', provider: 'firebase', profile: {}, needsProfile: true };
  const verifiedGuide = { uid: 'fictional-user', role: 'career-guide', provider: 'firebase' };
  const protectedNext = login + '?next=' + encodeURIComponent(base + '/careers/guides.html');
  for (const [label, opts, entry, destination] of [
    ['fresh no-code account', { response: roleless, guide: verifiedGuide }, login, '/careers/stream-guide.html'],
    ['restored no-code account', { initial: roleless, guide: verifiedGuide }, login, '/careers/stream-guide.html'],
    ['school planning return rejected for guide', { response: roleless, guide: verifiedGuide }, protectedNext, '/careers/stream-guide.html'],
    ['unverified account', { response: roleless, guide: { emailPending: true } }, login, '/auth/student-guide-login.html'],
    ['incomplete restored account', { initial: roleless }, login, '/auth/student-guide-login.html'],
    ['unmatched guide identity', { response: roleless, guide: { ...verifiedGuide, uid: 'another-fictional-user' } }, protectedNext, '/auth/student-guide-login.html'],
    ['local record has no authority', { response: { ...roleless, provider: 'local-test' }, guide: verifiedGuide }, login, '/auth/student-guide-login.html']
  ]) {
    const f = await fixture(opts);
    if (opts.response) {
      await open(f, entry);
      await submit(f);
    } else await f.page.goto(base + entry);
    await f.page.waitForURL(base + destination);
    assert.equal(f.page.url(), base + destination, label + ' must not retain a protected return parameter');
    await close(f);
  }

  for (const [opts, managedEntry, message, button] of [
    [{ response: roleless, guide: verifiedGuide, forbidGuideCheck: true }, admin, /doesn’t have Scholyn admin access/, 'Sign in as admin'],
    [{ response: roleless, guide: verifiedGuide, forbidGuideCheck: true }, login + '?mode=school', /does not include School Dashboard access/, 'Sign in'],
    [{ initial: roleless, guide: verifiedGuide, forbidGuideCheck: true }, login + '?next=' + encodeURIComponent(base + '/school/dashboard.html'), /does not include School Dashboard access/, null]
  ]) {
    const f = await fixture(opts);
    await open(f, managedEntry);
    if (button) await submit(f, button);
    await f.page.getByText(message).waitFor();
    assert.equal(new URL(f.page.url()).pathname, login);
    await close(f);
  }
  console.log('Verified role-less guide sign-in and restored sessions; denied admin and school access; suppressed protected next URLs.');

  const invalid = await fixture({ fail: true });
  await open(invalid);
  await submit(invalid);
  await invalid.page.getByRole('alert').getByText('Check your email and password.').waitFor();
  await close(invalid);
  console.log('Verified regular destinations, original tool return, external-return rejection, fresh/existing admin sessions, and failed sign-in.');
} finally {
  await browser.close();
}

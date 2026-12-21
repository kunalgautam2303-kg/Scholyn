import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const read = relative => fs.readFile(new URL(`../${relative}`, import.meta.url), 'utf8');

test('forgot password is discoverable and sends Firebase reset email for an email address', async () => {
  const [login, page, reset, firebase] = await Promise.all([
    read('auth/login.html'),
    read('auth/forgot-password.html'),
    read('assets/js/password-reset.js'),
    read('assets/js/firebase-service.js')
  ]);

  assert.match(login, /href="forgot-password\.html"[^>]*>Forgot password\?<\/a>/i);
  assert.match(page, /id="forgotPasswordForm"/);
  assert.match(page, /type="email"[^>]*id="resetIdentifier"/i);
  assert.match(page, /password-reset\.js/);
  assert.doesNotMatch(page, /Email Address or Mobile Number/i);
  assert.doesNotMatch(page, /Enter email or mobile/i);
  assert.match(reset, /backend\.sendPasswordReset\(email\)/);
  assert.match(reset, /isValidEmail/);
  assert.match(reset, /scholyn-firebase-ready/);
  assert.match(firebase, /sendPasswordResetEmail\(auth, identifier\)/);
});

test('email sign-in uses the original safe same-origin next route', async () => {
  const source = await read('assets/js/login-return-route.js');
  assert.match(source, /new URLSearchParams\(location\.search\)\.get\("next"\)/);
  assert.match(source, /url\.origin === location\.origin/);
  assert.match(source, /\/auth\/login\.html/);

  const location = {
    origin: 'https://scholyn.in',
    href: 'https://scholyn.in/auth/login.html',
    search: '?next=%2Fassessment%2Findex.html'
  };
  const context = vm.createContext({
    window: { addEventListener() {} },
    document: {},
    location,
    localStorage: { getItem() { return null; }, setItem() {} },
    URL,
    URLSearchParams,
    MutationObserver: class {},
    console,
    Promise,
    setTimeout,
    clearTimeout
  });

  vm.runInContext(source, context, { filename: 'login-return-route.js' });
  assert.equal(
    vm.runInContext('window.getRedirectUrl({ role: "student", profile: { accountStatus: "active", entitlementActive: true, emailVerified: true } })', context),
    'https://scholyn.in/assessment/index.html'
  );

  location.search = '?next=https%3A%2F%2Fevil.example%2Fsteal';
  assert.equal(
    vm.runInContext('window.getRedirectUrl({ role: "student" })', context),
    '../student/dashboard.html',
    'external next destinations must be rejected'
  );

  location.search = '?next=%2Fauth%2Flogin.html';
  assert.equal(
    vm.runInContext('window.getRedirectUrl({ role: "student" })', context),
    '../student/dashboard.html',
    'login must not redirect back into itself'
  );
});

test('Counselor Academy keeps its existing signed-in learning access while staff data remains separately protected', async () => {
  const [gate, accessMode] = await Promise.all([
    read('assets/js/auth-gate.js'),
    read('assets/js/counselor-access-mode.js')
  ]);
  assert.match(gate, /\{ match: "\/counselor-academy\/", roles: \[\] \}/);
  assert.match(accessMode, /STAFF_ROLES = new Set\(\["counselor", "school", "admin"\]\)/);
  assert.match(accessMode, /element\.hidden = !isStaff/);
});

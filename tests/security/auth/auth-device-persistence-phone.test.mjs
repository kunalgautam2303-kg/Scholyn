import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

async function read(path) {
  return fs.readFile(new URL(`../${path}`, import.meta.url), 'utf8');
}

test('private auth gate restores production sessions through Firebase and evaluates account integrity', async () => {
  const source = await read('assets/js/auth-gate.js');
  assert.match(source, /waitBackend/);
  assert.match(source, /getCurrentSession/);
  assert.match(source, /requiredIntegrityRoute/);
  assert.match(source, /mobileVerified !== true/);
  assert.match(source, /profile\.entitlementActive !== true/);
  assert.match(source, /accountStatus === "deletion_requested"/);
  assert.match(source, /if \(isLocalDevelopment\(\)\)/);
  assert.match(source, /String\(local\.provider \|\| ""\)\.includes\("local"\)/);
  assert.match(source, /if \(!isLocalDevelopment\(\)\) return null/);
});

test('Firebase browser-local persistence is initialized independently before session consumers', async () => {
  const source = await read('assets/js/auth-persistence.js');
  assert.match(source, /setPersistence\(auth, authModule\.browserLocalPersistence\)/);
  assert.match(source, /initializeApp\(config\)/);
  assert.match(source, /auth\.authStateReady/);
  assert.doesNotMatch(source, /waitForFirebaseInitialization/);
});

test('login uses email/password with persistent sessions only', async () => {
  const html = await read('auth/login.html');
  assert.match(html, /id="loginForm"/);
  assert.match(html, /type="email"[^>]*autocomplete="username"/);
  assert.match(html, /type="password"[^>]*autocomplete="current-password"/);
  assert.match(html, /login-session-redirect\.js/);
  assert.match(html, /stays signed in/i);
  assert.ok(html.indexOf('auth-persistence.js') < html.indexOf('firebase-service.js'));
  assert.doesNotMatch(html, /OTP|type="tel"|phone-auth\.js/i);
});

test('homepage keeps authenticated device state and exposes explicit logout', async () => {
  const html = await read('index.html');
  const homeUi = await read('assets/js/home-session-ui.js');
  assert.match(html, /auth-persistence\.js/);
  assert.match(html, /logout-persistence\.js/);
  assert.match(html, /data-scholyn-logout/);
  assert.ok(html.indexOf('auth-persistence.js') < html.indexOf('firebase-service.js'));
  assert.match(homeUi, /scholyn-auth-ready/);
  assert.match(homeUi, /button\.hidden = !signedIn/);
});

test('protected dashboards and tools initialize persistence before Firebase service', async () => {
  for (const file of [
    'student/dashboard.html', 'school/dashboard.html', 'counselor/dashboard.html',
    'assessment/index.html', 'assessment/report.html',
    'careers/guides.html', 'careers/guide.html',
    'counselor-academy/index.html', 'counselor-academy/topic.html'
  ]) {
    const html = await read(file);
    assert.ok(html.indexOf('auth-persistence.js') >= 0, `${file} must load auth persistence`);
    assert.ok(html.indexOf('firebase-service.js') >= 0, `${file} must load Firebase service`);
    assert.ok(html.indexOf('auth-persistence.js') < html.indexOf('firebase-service.js'), `${file} must establish persistence before Firebase service`);
  }
});

test('student, school and counsellor registration collect a contact number only', async () => {
  for (const role of ['student', 'school', 'counselor']) {
    const html = await read(`auth/register-${role}.html`);
    assert.match(html, /id="mobile"[^>]*required/);
    assert.doesNotMatch(html, /mobile OTP|phone-auth\.js/);
  }
  const html = await read('student/dashboard.html');
  const service = await read('assets/js/firebase-service.js');
  assert.match(html, /logout-persistence\.js/);
  assert.doesNotMatch(html, /phone-auth\.js/);
  assert.match(service, /sendEmailVerification\(user\)/);
  assert.match(service, /getIdTokenResult\(true\)/);
});

test('explicit logout clears both Firebase auth and the device session', async () => {
  const source = await read('assets/js/logout-persistence.js');
  assert.match(source, /backend\?\.signOut\?\.\(\)/);
  assert.match(source, /localStorage\.removeItem\(SCHOLYN_DEVICE_SESSION_KEY\)/);
});

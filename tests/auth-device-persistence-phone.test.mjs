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

test('login page exposes persistent mobile OTP login', async () => {
  const html = await read('auth/login.html');
  assert.match(html, /login-session-redirect\.js/);
  assert.match(html, /auth-persistence\.js/);
  assert.match(html, /phone-auth\.js/);
  assert.match(html, /id="sendPhoneOtpBtn"/);
  assert.match(html, /id="verifyPhoneOtpBtn"/);
  assert.match(html, /stays signed in/i);
  assert.ok(html.indexOf('auth-persistence.js') < html.indexOf('firebase-service.js'));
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

test('student registration requires own mobile and explicitly requires OTP activation', async () => {
  const html = await read('auth/register-student.html');
  const profilePatch = await read('assets/js/auth-profile-patch.js');
  const auth = await read('assets/js/auth.js');
  assert.doesNotMatch(html, /Parent Mobile/i);
  assert.doesNotMatch(html, /id="parentMobile"/);
  assert.doesNotMatch(profilePatch, /parentMobile/);
  assert.doesNotMatch(auth, /parentMobile/);
  assert.match(html, /id="mobile"[^>]*required/);
  assert.match(html, /mobile OTP and school approval are then required/i);
  assert.match(profilePatch, /pending_mobile_verification/);
});

test('student dashboard wires Firebase config, persistent logout and mandatory phone verification', async () => {
  const html = await read('student/dashboard.html');
  const phone = await read('assets/js/phone-auth.js');
  assert.match(html, /firebase-config\.js/);
  assert.match(html, /auth-persistence\.js/);
  assert.match(html, /logout-persistence\.js/);
  assert.match(html, /phone-auth\.js/);
  assert.match(phone, /setWorkspaceLocked\(container, true\)/);
  assert.match(phone, /accountStatus:\s*"active"/);
  assert.match(phone, /mobileVerified:\s*true/);
});

test('mobile OTP login reads the Firebase phone UID and isolates password linking', async () => {
  const source = await read('assets/js/phone-auth.js');
  assert.match(source, /signInWithPhoneNumber/);
  assert.match(source, /linkWithPhoneNumber/);
  assert.match(source, /getProfileForSignedInUid/);
  assert.match(source, /getDoc\(context\.firestoreModule\.doc\(context\.db, "users", uid\)\)/);
  assert.match(source, /otpDashboardDenial/);
  assert.match(source, /initializeAuth\(app, \{ persistence: authModule\.inMemoryPersistence \}\)/);
  assert.doesNotMatch(source, /where\(fieldName, "in"/);
  const html = await read('auth/login.html');
  assert.doesNotMatch(html, /id="loginForm"/);
  assert.match(html, /First time using OTP/);
});

test('explicit logout clears both Firebase auth and the device session', async () => {
  const source = await read('assets/js/logout-persistence.js');
  assert.match(source, /backend\?\.signOut\?\.\(\)/);
  assert.match(source, /localStorage\.removeItem\(SCHOLYN_DEVICE_SESSION_KEY\)/);
});

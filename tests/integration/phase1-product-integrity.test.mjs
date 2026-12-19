import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

async function read(path) { return fs.readFile(path, 'utf8'); }

test('institution-first libraries are absent from the homepage journey', async () => {
  const html = await read('index.html');
  assert.doesNotMatch(html, /University Directory/);
  assert.doesNotMatch(html, /College Library/);
  assert.doesNotMatch(html, /Browse University Directory/);
  assert.match(html, /Figure out what to study,[\s\S]*where to study[\s\S]*how to get there/i);
  assert.match(html, />Course</);
});

test('public admin registration is absent and admin approval is private', async () => {
  await assert.rejects(fs.access('auth/register-admin.html'));
  const [page, script, gate] = await Promise.all([
    read('dashboard/school-approvals.html'),
    read('assets/js/admin-school-approvals.js'),
    read('assets/js/auth-gate.js')
  ]);
  assert.match(page, /data-auth-gate="protected"/);
  assert.match(script, /token\.claims\.admin !== true/);
  assert.match(script, /Approve School Identity/);
  assert.match(script, /Activate 1-Year Subscription/);
  assert.match(gate, /\{ match: "\/dashboard\/", roles: \["admin"\] \}/);
});

test('student activation is mandatory before protected tools', async () => {
  const [registration, phone, gate] = await Promise.all([
    read('auth/register-student.html'),
    read('assets/js/phone-auth.js'),
    read('assets/js/auth-gate.js')
  ]);
  assert.match(registration, /mobile OTP and school approval are then required before paid school tools unlock/i);
  assert.match(phone, /setWorkspaceLocked\(container, true\)/);
  assert.match(phone, /mobileVerified:\s*true/);
  assert.match(phone, /accountStatus:\s*"active"/);
  assert.match(gate, /profile\.mobileVerified !== true \|\| profile\.accountStatus !== "active"/);
});

test('counselor membership fails closed without an approved school code', async () => {
  const [registration, firebase, profilePatch] = await Promise.all([
    read('auth/register-counselor.html'),
    read('assets/js/firebase-service.js'),
    read('assets/js/auth-profile-patch.js')
  ]);
  assert.match(registration, /Counselor accounts are invitation-only/);
  assert.match(registration, /Counselor Invitation Code/);
  assert.match(registration, /id="staffInviteCode"[^>]*required/);
  assert.match(firebase, /resolveCounselorInvitation/);
  assert.match(firebase, /resolveEnrollableSchool/);
  assert.match(firebase, /school\.active !== true/);
  assert.doesNotMatch(profilePatch, /status:\s*"active"/);
});

test('dashboard school linking calls the secure Firebase membership API', async () => {
  const dashboard = await read('assets/js/role-dashboard.js');
  assert.match(dashboard, /backend\.listSchoolMemberships/);
  assert.match(dashboard, /backend\.reviewSchoolMembership/);
  assert.match(dashboard, /backend\.createCounselorInvitation/);
  assert.doesNotMatch(dashboard, /profile\.schoolCode\s*=\s*document\.getElementById/);
});

test('production release changes Hosting only and then verifies the public site', async () => {
  const workflow = await read('scripts/deploy-production-local.mjs');
  const deployIndex = workflow.indexOf("'deploy', '--only', 'hosting'");
  const hostingIndex = workflow.indexOf('if (!(await verifyLive(manifest)))');
  assert.ok(deployIndex > 0, 'Hosting-only deployment missing.');
  assert.doesNotMatch(workflow, /'deploy'[^\n]*firestore/);
  assert.ok(hostingIndex > deployIndex, 'Live verification must run after Firebase deploy.');
  assert.match(workflow, /FIREBASE_VERSION\s*=\s*'14\.15\.2'/);
  assert.match(workflow, /firebase-tools@\$\{FIREBASE_VERSION\}/);
  assert.match(workflow, /deployment-manifest\.json/);
  assert.match(workflow, /courseData/);
  assert.match(workflow, /government\/public-only/);
});

test('account deletion flow is visible and request-based', async () => {
  const [page, script, service, rules] = await Promise.all([
    read('auth/account.html'),
    read('assets/js/account-integrity.js'),
    read('assets/js/firebase-service.js'),
    read('firestore.rules')
  ]);
  assert.match(page, /Request account and data deletion|Account & Privacy/);
  assert.match(script, /requestAccountDeletion/);
  assert.match(service, /deletion_requested/);
  assert.match(rules, /accountDeletionRequests/);
});

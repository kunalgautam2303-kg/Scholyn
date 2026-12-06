import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

async function read(path) { return fs.readFile(path, 'utf8'); }

test('institution-first libraries are absent from the homepage journey', async () => {
  const html = await read('index.html');
  assert.doesNotMatch(html, /University Directory/);
  assert.doesNotMatch(html, /College Library/);
  assert.doesNotMatch(html, /Browse University Directory/);
  assert.match(html, /Search Careers, Courses and Exams/);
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
  assert.match(script, /Approve & Activate/);
  assert.match(gate, /\{ match: "\/dashboard\/", roles: \["admin"\] \}/);
});

test('student activation is mandatory before protected tools', async () => {
  const [registration, phone, gate] = await Promise.all([
    read('auth/register-student.html'),
    read('assets/js/phone-auth.js'),
    read('assets/js/auth-gate.js')
  ]);
  assert.match(registration, /mandatory before the private Student Workspace/i);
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
  assert.match(registration, /Approved Scholyn School Code/);
  assert.match(registration, /id="schoolCode"[^>]*required/);
  assert.match(firebase, /resolveApprovedSchool/);
  assert.match(firebase, /school\.active !== true/);
  assert.match(profilePatch, /pending_school_verification/);
  assert.doesNotMatch(profilePatch, /status:\s*"active"/);
});

test('dashboard school linking calls the secure Firebase membership API', async () => {
  const dashboard = await read('assets/js/role-dashboard.js');
  assert.match(dashboard, /backend\.linkSchool/);
  assert.match(dashboard, /Secure school verification is unavailable/);
  assert.doesNotMatch(dashboard, /profile\.schoolCode\s*=\s*document\.getElementById/);
});

test('production release deploys Firestore rules before Firebase hosting', async () => {
  const workflow = await read('.github/workflows/firebase-production.yml');
  const rulesIndex = workflow.indexOf('deploy --only firestore:rules');
  const hostingIndex = workflow.indexOf('FirebaseExtended/action-hosting-deploy@v0');
  assert.ok(rulesIndex > 0, 'Firestore rules deployment missing');
  assert.ok(hostingIndex > rulesIndex, 'Firestore rules must deploy before hosting');
  assert.match(workflow, /firebase-tools@14\.15\.2/);
  assert.match(workflow, /University Directory/);
  assert.match(workflow, /auth\/account\.html/);
  assert.match(workflow, /dashboard\/school-approvals\.html/);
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

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

async function read(file) { return fs.readFile(file, 'utf8'); }

test('production authentication fails closed when Firebase is unavailable', async () => {
  const [auth, firebase] = await Promise.all([read('assets/js/auth.js'), read('assets/js/firebase-service.js')]);
  assert.match(auth, /if \(isLocalDevelopment\(\)\) return createLocalBackend\(\); throw new Error\("Secure sign-in is temporarily unavailable/);
  assert.match(firebase, /const localDevelopment = \["localhost", "127\.0\.0\.1", "::1"\]\.includes\(window\.location\.hostname\)/);
  assert.match(firebase, /window\.ScholynFirebase = localDevelopment \? createLocalFirebaseService\(\) : null/);
});

test('browser fallback never stores passwords or sensitive credential fields', async () => {
  const [auth, firebase] = await Promise.all([read('assets/js/auth.js'), read('assets/js/firebase-service.js')]);
  assert.match(auth, /const \{ password, passwordHash, salt, \.\.\.safeSession \} = session \|\| \{\}/);
  assert.doesNotMatch(auth, /const session = \{[^}]*password/s);
  assert.match(firebase, /purgeLegacyLocalPasswords\(\)/);
  assert.match(firebase, /const \{ password, passwordHash, salt, \.\.\.safeSession \} = session \|\| \{\}/);
});

test('self-service roles exclude admin and role changes', async () => {
  const firebase = await read('assets/js/firebase-service.js');
  assert.match(firebase, /function assertSelfServiceRole/);
  assert.match(firebase, /\["student", "school", "counselor"\]\.includes\(normalized\)/);
  assert.match(firebase, /This account role requires administrator provisioning/);
  assert.match(firebase, /Account roles cannot be changed from the browser/);
  await assert.rejects(fs.access('auth/register-admin.html'));
});

test('school identity uses collision-resistant reserved codes and admin-controlled subscriptions', async () => {
  const [firebase, rules, admin] = await Promise.all([
    read('assets/js/firebase-service.js'),
    read('firestore.rules'),
    read('assets/js/admin-school-approvals.js')
  ]);
  assert.match(firebase, /createStrongSchoolCode/);
  assert.match(firebase, /crypto\?\.getRandomValues|crypto\.getRandomValues/);
  assert.match(firebase, /runTransaction/);
  assert.match(firebase, /approvalStatus:\s*"pending_approval"/);
  assert.match(firebase, /subscriptionStatus:\s*"inactive"/);
  assert.match(firebase, /studentSeatLimit:\s*0/);
  assert.match(rules, /match \/schoolCodes\/\{code\}/);
  assert.match(rules, /request\.resource\.data\.active == false/);
  assert.match(rules, /request\.resource\.data\.subscriptionStatus == 'inactive'/);
  assert.match(admin, /Activate 1-Year Subscription/);
});

test('student membership starts pending and requires school seat approval', async () => {
  const [firebase, rules, student] = await Promise.all([
    read('assets/js/firebase-service.js'),
    read('firestore.rules'),
    read('auth/register-student.html')
  ]);
  assert.match(firebase, /resolveEnrollableSchool/);
  assert.match(firebase, /savePendingMembership/);
  assert.match(firebase, /status:\s*"pending_approval"/);
  assert.match(rules, /match \/schoolMemberships\/\{memberId\}/);
  assert.match(rules, /allow create: if validPendingMembership/);
  assert.match(rules, /allow update: if isAdmin\(\) \|\| validSchoolMembershipReview\(memberId\)/);
  assert.match(student, /id="associatedSchoolName"[^>]*readonly/);
  assert.match(student, /school approval/i);
});

test('counselor access is invitation-only and separate from the student school code', async () => {
  const [firebase, rules, counselor] = await Promise.all([
    read('assets/js/firebase-service.js'),
    read('firestore.rules'),
    read('auth/register-counselor.html')
  ]);
  assert.match(firebase, /resolveCounselorInvitation/);
  assert.match(firebase, /createCounselorInvitation/);
  assert.match(rules, /match \/staffInvitations\/\{invitationId\}/);
  assert.match(rules, /request\.auth\.token\.email == resource\.data\.email/);
  assert.match(counselor, /id="staffInviteCode"/);
  assert.doesNotMatch(counselor, /id="schoolCode"/);
});

test('private writes require active subscription and approved membership', async () => {
  const [firebase, rules, gate] = await Promise.all([
    read('assets/js/firebase-service.js'),
    read('firestore.rules'),
    read('assets/js/auth-gate.js')
  ]);
  assert.match(firebase, /requireActiveSession/);
  assert.match(firebase, /profile\.entitlementActive !== true/);
  assert.match(rules, /function schoolSubscriptionUsable/);
  assert.match(rules, /function approvedMembership/);
  assert.match(rules, /subscriptionEndsAt > request\.time/);
  assert.match(rules, /studentIdentityVerified\(user\)/);
  assert.match(rules, /data\.get\('emailVerified', false\) == true/);
  assert.match(gate, /profile\.entitlementActive !== true/);
});

test('privileged account fields cannot be promoted through ordinary self updates', async () => {
  const rules = await read('firestore.rules');
  assert.match(rules, /function safeStudentSelfUpdate/);
  assert.match(rules, /function safeSchoolSelfUpdate/);
  assert.match(rules, /function safeCounselorSelfUpdate/);
  assert.match(rules, /function validStudentEmailActivation/);
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /request\.auth\.token\.email == resource\.data\.email/);
  assert.match(rules, /request\.resource\.data\.diff\(resource\.data\)\.affectedKeys\(\)\.hasOnly/);
});

test('Firestore user profiles use field allowlists and bounded strings', async () => {
  const rules = await read('firestore.rules');
  assert.match(rules, /function validCoreProfile/);
  assert.match(rules, /data\.keys\(\)\.hasOnly/);
  assert.match(rules, /function shortString/);
  assert.match(rules, /function optionalString/);
  assert.match(rules, /request\.resource\.data\.role == resource\.data\.role/);
});

test('account deletion is request-based and blocks private actions', async () => {
  const [firebase, rules, account] = await Promise.all([
    read('assets/js/firebase-service.js'),
    read('firestore.rules'),
    read('auth/account.html')
  ]);
  assert.match(firebase, /requestAccountDeletion/);
  assert.match(firebase, /accountStatus:\s*"deletion_requested"/);
  assert.match(rules, /match \/accountDeletionRequests\/\{userId\}/);
  assert.match(account, /Account & Privacy/);
});

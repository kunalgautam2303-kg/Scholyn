import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

async function read(path) {
  return fs.readFile(path, 'utf8');
}

test('student registration validates the school code and derives the school name', async () => {
  const [html, auth] = await Promise.all([
    read('auth/register-student.html'),
    read('assets/js/auth.js')
  ]);

  assert.match(html, /id="schoolCode"[^>]*required/);
  assert.match(html, /id="associatedSchoolName"[^>]*readonly[^>]*required/);
  assert.match(html, /id="schoolCodeStatus"/);
  assert.doesNotMatch(html, /auth-profile-patch\.js/);
  assert.match(auth, /validateStudentSchoolCodeForSubmit/);
  assert.match(auth, /backend\.validateSchoolCode\(code\)/);
  assert.match(auth, /dataset\.validatedCode/);
});

test('counselor registration is invitation-only and cannot use the student school code', async () => {
  const [html, auth, service] = await Promise.all([
    read('auth/register-counselor.html'),
    read('assets/js/auth.js'),
    read('assets/js/firebase-service.js')
  ]);

  assert.match(html, /id="staffInviteCode"/);
  assert.doesNotMatch(html, /id="schoolCode"/);
  assert.doesNotMatch(html, /auth-profile-patch\.js/);
  assert.match(auth, /STF-\[A-Z0-9\]\{12\}/);
  assert.match(service, /resolveCounselorInvitation/);
  assert.match(service, /invitation\.email/);
  assert.match(service, /schoolLinkStatus = "pending_school_approval"/);
});

test('paid school access requires subscription entitlement and approved membership', async () => {
  const [rules, service, gate] = await Promise.all([
    read('firestore.rules'),
    read('assets/js/firebase-service.js'),
    read('assets/js/auth-gate.js')
  ]);

  assert.match(rules, /function schoolSubscriptionUsable\(code\)/);
  assert.match(rules, /subscriptionStatus in \['active', 'trial'\]/);
  assert.match(rules, /subscriptionEndsAt > request\.time/);
  assert.match(rules, /function approvedMembership\(userId\)/);
  assert.match(rules, /data\.status == 'approved'/);
  assert.match(service, /entitlementActive/);
  assert.match(gate, /isPaidToolPath/);
  assert.match(gate, /profile\.entitlementActive !== true/);
});

test('students cannot self-approve memberships and seat counters move atomically', async () => {
  const [rules, service] = await Promise.all([
    read('firestore.rules'),
    read('assets/js/firebase-service.js')
  ]);

  assert.match(rules, /allow update: if isAdmin\(\) \|\| validSchoolMembershipReview\(memberId\)/);
  assert.match(rules, /getAfter\(\/databases\/\$\(database\)\/documents\/schoolCodes/);
  assert.match(rules, /lastSeatMutationMemberUid == memberId/);
  assert.match(rules, /get\(\/databases\/\$\(database\)\/documents\/users\/\$\(memberId\)\)\.data\.schoolCode == data\.schoolCode/);
  assert.match(service, /runTransaction\(db, async transaction/);
  assert.match(service, /No \$\{membership\.memberRole\} seats are available/);
});

test('legacy verified memberships require explicit school seat approval', async () => {
  const [rules, service, dashboard] = await Promise.all([
    read('firestore.rules'),
    read('assets/js/firebase-service.js'),
    read('assets/js/role-dashboard.js')
  ]);

  assert.match(rules, /resource\.data\.status in \['pending_approval', 'verified'\]/);
  assert.match(rules, /memberBefore\.status in \['pending_approval', 'verified', 'rejected', 'revoked'\]/);
  assert.match(service, /\["pending_approval", "verified"\]\.includes\(membership\.status\)/);
  assert.match(dashboard, /\["pending_approval", "verified"\]\.includes\(item\.status\)/);
});

test('legacy mobile verification is not required for student activation by Firebase email', async () => {
  const rules = await read('firestore.rules');
  const service = await read('assets/js/firebase-service.js');
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /request\.auth\.token\.email == resource\.data\.email/);
  assert.match(service, /token\.claims\.email_verified !== true/);
  assert.match(service, /emailVerified: true, accountStatus: "active"/);
});

test('admin controls annual subscription lifecycle and seat limits', async () => {
  const admin = await read('assets/js/admin-school-approvals.js');

  assert.match(admin, /Activate 1-Year Subscription/);
  assert.match(admin, /Renew \+1 Year/);
  assert.match(admin, /studentSeatLimit/);
  assert.match(admin, /counselorSeatLimit/);
  assert.match(admin, /subscriptionEndsAt/);
  assert.match(admin, /subscriptionStatus: "suspended"/);
});

test('persistent Firebase browser login remains enabled', async () => {
  const persistence = await read('assets/js/auth-persistence.js');
  assert.match(persistence, /browserLocalPersistence/);
  assert.match(persistence, /setPersistence/);
});

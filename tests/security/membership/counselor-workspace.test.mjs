import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

const read = relative => fs.readFile(new URL(`../${relative}`, import.meta.url), 'utf8');

test('Career Counselor Workspace combines linked students and existing learning modules', async () => {
  const page = await read('counselor-academy/index.html');
  assert.match(page, /Career Counselor Workspace/);
  assert.match(page, /id="linkedStudents"/);
  assert.match(page, /id="workspaceStudentGrid"/);
  assert.match(page, /id="academyModules"/);
  assert.match(page, /counselor-workspace\.js/);
  assert.match(page, /counselor-academy\.js/);
});

test('counselor learning route accepts authenticated roles while paid access remains entitlement-gated', async () => {
  const gate = await read('assets/js/auth-gate.js');
  const page = await read('counselor-academy/index.html');
  const accessMode = await read('assets/js/counselor-access-mode.js');
  assert.match(gate, /\{ match: "\/counselor-academy\/", roles: \[\] \}/);
  assert.match(gate, /"\/counselor-academy\/"[\s\S]*paidToolPaths|paidToolPaths[\s\S]*"\/counselor-academy\/"/);
  assert.match(gate, /profile\.entitlementActive !== true/);
  assert.match(page, /id="academyModules"/);
  assert.match(page, /id="linkedStudents"[^>]*data-staff-only[^>]*hidden/);
  assert.match(page, /counselor-access-mode\.js/);
  assert.match(accessMode, /STAFF_ROLES = new Set\(\["counselor", "school", "admin"\]\)/);
  assert.match(accessMode, /element\.hidden = !isStaff/);
});

test('legacy role formatting is normalized before protected-route checks', async () => {
  const gate = await read('assets/js/auth-gate.js');
  assert.match(gate, /trim\(\)\.toLowerCase\(\)\.replace\(\/\\s\+\/g, ""\)/);
  assert.match(gate, /studentuser/);
  assert.match(gate, /learner/);
  assert.match(gate, /schoolcounsellor/);
  assert.match(gate, /administrator/);
});

test('workspace loads students by authoritative schoolUid and never by free-text school name', async () => {
  const source = await read('assets/js/counselor-workspace.js');
  assert.match(source, /collection\((?:db|workspaceState\.db), "studentProfiles"\)/);
  assert.match(source, /where\("schoolUid", "==", schoolUid\)/);
  assert.match(source, /schoolCode/);
  assert.match(source, /schoolUid/);
  assert.doesNotMatch(source, /where\("associatedSchoolName"/);
});

test('student records require an approved same-school membership and active school entitlement', async () => {
  const rules = await read('firestore.rules');
  assert.match(rules, /function sameSchoolStaff\(schoolUid\)/);
  assert.match(rules, /user\.role == 'counselor'/);
  assert.match(rules, /approvedMembership\(request\.auth\.uid\)/);
  assert.match(rules, /schoolSubscriptionUsable/);
  assert.match(rules, /get\(\/databases\/\$\(database\)\/documents\/schoolMemberships\/\$\(request\.auth\.uid\)\)\.data\.schoolUid == schoolUid/);
  assert.match(rules, /approvedMembership\(userId\)/);
  assert.match(rules, /sameSchoolStaff\(get\(\/databases\/\$\(database\)\/documents\/schoolMemberships\/\$\(userId\)\)\.data\.schoolUid\)/);
});

test('student registration validates school before account creation and never self-approves membership', async () => {
  const auth = await read('assets/js/auth.js');
  const registration = await read('auth/register-student.html');
  const service = await read('assets/js/firebase-service.js');
  assert.match(auth, /validateStudentSchoolCodeForSubmit/);
  assert.match(auth, /backend\.validateSchoolCode\(code\)/);
  assert.doesNotMatch(auth, /backend\.linkSchool\(\{ schoolCode:/);
  assert.match(registration, /id="associatedSchoolName"[^>]*readonly[^>]*required/);
  assert.match(registration, /school approval/i);
  assert.match(service, /savePendingMembership/);
  assert.match(service, /status:\s*"pending_approval"/);
});

test('counselor registration uses a named invitation instead of the shared student code', async () => {
  const page = await read('auth/register-counselor.html');
  const service = await read('assets/js/firebase-service.js');
  assert.match(page, /id="staffInviteCode"/);
  assert.doesNotMatch(page, /id="schoolCode"/);
  assert.match(service, /resolveCounselorInvitation/);
  assert.match(service, /invitation\.email/);
  assert.match(service, /createCounselorInvitation/);
});

test('workspace surfaces useful student profile fields for school counseling', async () => {
  const source = await read('assets/js/counselor-workspace.js');
  for (const field of ['displayName', 'classLevel', 'stream', 'subjects', 'email', 'mobile', 'schoolLinkStatus', 'accountStatus']) {
    assert.match(source, new RegExp(field));
  }
  assert.match(source, /Verification pending/);
  assert.match(source, /Active/);
});

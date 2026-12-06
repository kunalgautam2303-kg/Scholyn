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

test('counselor learning route accepts any authenticated Scholyn role while staff records stay hidden by default', async () => {
  const gate = await read('assets/js/auth-gate.js');
  const page = await read('counselor-academy/index.html');
  const accessMode = await read('assets/js/counselor-access-mode.js');
  assert.match(gate, /\{ match: "\/counselor-academy\/", roles: \[\] \}/);
  assert.match(gate, /String\(role \|\| ""\)\.trim\(\)\.toLowerCase\(\)/);
  assert.match(page, /id="academyModules"/);
  assert.match(page, /id="linkedStudents"[^>]*data-staff-only[^>]*hidden/);
  assert.match(page, /counselor-access-mode\.js/);
  assert.match(accessMode, /STAFF_ROLES = new Set\(\["counselor", "school", "admin"\]\)/);
  assert.match(accessMode, /element\.hidden = !isStaff/);
  assert.match(accessMode, /School-linked student records remain available only to verified counselor, school and admin accounts/);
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

test('verified counselor and school accounts can read only students from their own school', async () => {
  const rules = await read('firestore.rules');
  assert.match(rules, /function sameSchoolStaff\(schoolUid\)/);
  assert.match(rules, /user\.role == 'counselor'/);
  assert.match(rules, /user\.schoolLinkStatus == 'verified'/);
  assert.match(rules, /user\.schoolUid == schoolUid/);
  assert.match(rules, /user\.role == 'school' && request\.auth\.uid == schoolUid/);
  assert.match(rules, /allow read: if owns\(userId\) \|\| isAdmin\(\) \|\| sameSchoolStaff\(resource\.data\.schoolUid\)/);
});

test('student registration immediately links an entered approved school code', async () => {
  const auth = await read('assets/js/auth.js');
  const registration = await read('auth/register-student.html');
  assert.match(auth, /role === "student" && requestedSchoolCode/);
  assert.match(auth, /backend\.linkSchool\(\{ schoolCode: requestedSchoolCode, schoolName: requestedSchoolName \}\)/);
  assert.match(registration, /links your profile to that school/i);
  assert.match(registration, /Career Counselor Workspace/i);
});

test('workspace surfaces useful student profile fields for school counseling', async () => {
  const source = await read('assets/js/counselor-workspace.js');
  for (const field of ['displayName', 'classLevel', 'stream', 'subjects', 'email', 'mobile', 'schoolLinkStatus', 'accountStatus']) {
    assert.match(source, new RegExp(field));
  }
  assert.match(source, /Verification pending/);
  assert.match(source, /Active/);
});

test('school code is clearly presented as the automatic routing key', async () => {
  const page = await read('counselor-academy/index.html');
  assert.match(page, /Copy School Code/);
  assert.match(page, /approved Scholyn School Code/i);
  assert.match(page, /appear(?:s)? here automatically/i);
});

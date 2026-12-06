import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

const read = relative => fs.readFile(new URL(`../${relative}`, import.meta.url), 'utf8');

test('counselor operations workspace stays mirrored between runtime and canonical source', async () => {
  const [runtimePage, sourcePage, runtimeJs, sourceJs] = await Promise.all([
    read('counselor-academy/index.html'),
    read('src/pages/dashboards/counselor/counselor-academy/index.source.html'),
    read('assets/js/counselor-workspace.js'),
    read('src/pages/dashboards/counselor-workspace.js')
  ]);
  assert.equal(runtimePage, sourcePage);
  assert.equal(runtimeJs, sourceJs);
});

test('workspace exposes inbox followups Student 360 and case filtering', async () => {
  const page = await read('counselor-academy/index.html');
  for (const id of ['workspaceRequests', 'workspaceRequestGrid', 'workspaceFollowups', 'workspaceFollowupGrid', 'workspaceCaseFilter', 'student360Panel', 'student360Content']) {
    assert.match(page, new RegExp(`id="${id}"`));
  }
  assert.match(page, /counselor-operations\.css/);
  assert.match(page, /appear here automatically/i);
});

test('Student 360 manages counseling cases without writing into studentProfiles', async () => {
  const source = await read('assets/js/counselor-workspace.js');
  assert.match(source, /COUNSELING_CASE_COLLECTION = "counselingCases"/);
  assert.match(source, /collection\(workspaceState\.db, "studentProfiles"\)/);
  assert.match(source, /where\("schoolUid", "==", schoolUid\)/);
  assert.match(source, /f\.doc\(workspaceState\.db, COUNSELING_CASE_COLLECTION, student\.id\)/);
  assert.doesNotMatch(source, /setDoc\([^\n]*studentProfiles/);
  assert.doesNotMatch(source, /updateDoc\([^\n]*studentProfiles/);
});

test('Student 360 includes sessions tasks recommendations private notes and contextual libraries', async () => {
  const source = await read('assets/js/counselor-workspace.js');
  for (const marker of ['caseOverviewForm', 'sessionForm', 'taskForm', 'recommendationForm', 'privateNoteForm']) {
    assert.match(source, new RegExp(marker));
  }
  for (const route of ['assessment/index.html', 'careers/index.html', 'universities/index.html', 'careers/exams.html', 'study-abroad/']) {
    assert.match(source, new RegExp(route.replace(/[./-]/g, '\\$&')));
  }
  assert.match(source, /privateNotes/);
  assert.match(source, /nextFollowUpAt/);
});

test('counselor inbox queries only requests assigned to the current counselor', async () => {
  const source = await read('assets/js/counselor-workspace.js');
  assert.match(source, /collection\(workspaceState\.db, "counselorRequests"\)/);
  assert.match(source, /where\("counselorId", "==", counselorUid\)/);
  assert.match(source, /data-request-action="Accepted"/);
  assert.match(source, /data-request-action="Rescheduled"/);
  assert.match(source, /data-request-action="Completed"/);
});

test('counselor operations remain counselor/admin only while school keeps directory access', async () => {
  const source = await read('assets/js/counselor-workspace.js');
  assert.match(source, /const canOperateCases = role === "counselor" \|\| role === "admin"/);
  assert.match(source, /configureCounselorOperationsAccess\(canOperateCases\)/);
  assert.match(source, /\["counselor", "school", "admin"\]\.includes\(role\)/);
});

test('Firestore lets assigned counselors receive requests but limits their update surface', async () => {
  const rules = await read('firestore.rules');
  assert.match(rules, /function assignedCounselor\(data\)/);
  assert.match(rules, /data\.counselorId == request\.auth\.uid/);
  assert.match(rules, /allow read: if isAdmin\(\) \|\| ownsRecord\(\) \|\| assignedCounselor\(resource\.data\)/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(\[/);
  for (const field of ['status', 'preferredSlot', 'counselorUpdatedAt', 'counselorUpdatedAtLocal']) {
    assert.match(rules, new RegExp(`'${field}'`));
  }
});

test('counseling cases are same-school counselor records and preserve student ownership', async () => {
  const rules = await read('firestore.rules');
  assert.match(rules, /function sameSchoolCounselor\(schoolUid\)/);
  assert.match(rules, /match \/counselingCases\/\{studentId\}/);
  assert.match(rules, /sameSchoolCounselor\(request\.resource\.data\.schoolUid\)/);
  assert.match(rules, /studentProfiles\/\$\(studentId\)/);
  assert.match(rules, /studentApprovedForSchool\(studentId, request\.resource\.data\.schoolUid\)/);
  assert.match(rules, /schoolMemberships\/\$\(studentId\)/);
  assert.match(rules, /allow read: if isAdmin\(\) \|\| sameSchoolCounselor\(resource\.data\.schoolUid\)/);
  assert.match(rules, /allow delete: if isAdmin\(\)/);
});

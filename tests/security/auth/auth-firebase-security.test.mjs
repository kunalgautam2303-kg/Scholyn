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

test('school identity uses collision-resistant reserved codes and an approved registry', async () => {
  const [firebase, rules] = await Promise.all([read('assets/js/firebase-service.js'), read('firestore.rules')]);
  assert.match(firebase, /createStrongSchoolCode/);
  assert.match(firebase, /crypto\?\.getRandomValues|crypto\.getRandomValues/);
  assert.match(firebase, /runTransaction/);
  assert.match(firebase, /schoolCodes/);
  assert.match(firebase, /approvalStatus:\s*"pending_approval"/);
  assert.match(firebase, /active:\s*false/);
  assert.doesNotMatch(firebase, /Math\.floor\(1000 \+ Math\.random\(\) \* 9000\)/);
  assert.match(rules, /match \/schoolCodes\/\{code\}/);
  assert.match(rules, /request\.resource\.data\.active == false/);
});

test('school membership is verified against an approved active code', async () => {
  const [firebase, rules, counselor] = await Promise.all([
    read('assets/js/firebase-service.js'),
    read('firestore.rules'),
    read('auth/register-counselor.html')
  ]);
  assert.match(firebase, /resolveApprovedSchool/);
  assert.match(firebase, /school\.active !== true \|\| school\.approvalStatus !== "approved"/);
  assert.match(firebase, /saveVerifiedMembership/);
  assert.match(rules, /match \/schoolMemberships\/\{memberId\}/);
  assert.match(rules, /get\(\/databases\/\$\(database\)\/documents\/schoolCodes\/\$\(data\.schoolCode\)\)\.data\.active == true/);
  assert.match(counselor, /SCH-XXXXXXXX/);
  assert.match(counselor, /required/);
});

test('private dashboard and guidance writes require verified active account state', async () => {
  const [firebase, rules] = await Promise.all([read('assets/js/firebase-service.js'), read('firestore.rules')]);
  assert.match(firebase, /requireActiveSession/);
  assert.match(firebase, /Verify your mobile by OTP/);
  assert.match(firebase, /schoolLinkStatus !== "verified"/);
  assert.match(rules, /function accountCanUsePrivateData/);
  assert.match(rules, /user\.accountStatus == 'active'/);
  assert.match(rules, /user\.mobileVerified == true/);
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

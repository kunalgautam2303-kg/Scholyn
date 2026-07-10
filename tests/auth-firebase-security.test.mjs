import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

const authFile = 'assets/js/auth.js';
const firebaseFile = 'assets/js/firebase-service.js';

async function read(file) {
  return fs.readFile(file, 'utf8');
}

test('production authentication fails closed when Firebase is unavailable', async () => {
  const [auth, firebase] = await Promise.all([read(authFile), read(firebaseFile)]);

  assert.match(auth, /if \(isLocalDevelopment\(\)\) return createLocalBackend\(\); throw new Error\("Secure sign-in is temporarily unavailable/);
  assert.match(firebase, /const localDevelopment = \["localhost", "127\.0\.0\.1", "::1"\]\.includes\(window\.location\.hostname\)/);
  assert.match(firebase, /window\.ScholynFirebase = localDevelopment \? createLocalFirebaseService\(\) : null/);
  assert.match(firebase, /announceFirebaseReady\(false, localDevelopment \? "local-test" : "unavailable"\)/);
});

test('browser fallback never stores passwords or sensitive credential fields', async () => {
  const [auth, firebase] = await Promise.all([read(authFile), read(firebaseFile)]);

  assert.match(auth, /const \{ password, passwordHash, salt, \.\.\.safeSession \} = session \|\| \{\}/);
  assert.doesNotMatch(auth, /const session = \{[^}]*password/s);
  assert.match(firebase, /purgeLegacyLocalPasswords\(\)/);
  assert.match(firebase, /const \{ password, passwordHash, salt, \.\.\.safeSession \} = session \|\| \{\}/);
  assert.match(firebase, /const cleaned = users\.map\(\(\{ password, passwordHash, salt, \.\.\.user \}\) => user\)/);
});

test('self-service roles cannot create admin accounts or mutate roles in the browser', async () => {
  const firebase = await read(firebaseFile);

  assert.match(firebase, /function assertSelfServiceRole\(role, existingRole = ""\)/);
  assert.match(firebase, /\["student", "school", "counselor"\]\.includes\(normalized\)/);
  assert.match(firebase, /This account role requires administrator provisioning/);
  assert.match(firebase, /Account roles cannot be changed from the browser/);
  assert.match(firebase, /async registerUser\(\{ role, email, password, profile \}\) \{\s*assertSelfServiceRole\(role\)/);
});

test('dashboard and guidance records are owner-scoped to the authenticated user', async () => {
  const firebase = await read(firebaseFile);

  assert.match(firebase, /doc\(db, firebaseCollections\.dashboardStores, session\.uid\)/);
  assert.match(firebase, /ownerUid: session\.uid/);
  assert.match(firebase, /Please login before requesting guidance/);
  assert.match(firebase, /Please login before saving account data/);
  assert.match(firebase, /`\$\{LOCAL_DASHBOARD_STORE_KEY\}\.\$\{session\.uid\}`/);
});

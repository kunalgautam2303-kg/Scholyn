import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

const oldWindow = globalThis.window;
globalThis.window = { addEventListener() {} };
const { otpDashboardDenial, normalizeIndianPhone } = await import('../assets/js/phone-auth.js');
if (oldWindow === undefined) delete globalThis.window;
else globalThis.window = oldWindow;

test('SMS sign-in normalizes Indian mobile numbers and rejects malformed input', () => {
  assert.equal(normalizeIndianPhone('98765 43210'), '+919876543210');
  assert.equal(normalizeIndianPhone('+91 87654 32109'), '+918765432109');
  assert.throws(() => normalizeIndianPhone('5555555555'), /valid/);
  assert.throws(() => normalizeIndianPhone('+1 98765 43210'), /valid/);
});

test('phone possession does not imply school or counsellor approval', () => {
  assert.match(otpDashboardDenial(null, false), /not linked/);
  const school = { role: 'school', accountStatus: 'pending_approval' };
  assert.match(otpDashboardDenial(school, false), /approve your school/);
  assert.equal(otpDashboardDenial({ ...school, accountStatus: 'active', approvalStatus: 'approved' }, false), '');
  assert.match(otpDashboardDenial({ ...school, accountStatus: 'suspended', approvalStatus: 'approved' }, false), /approve your school/);
  const counselor = { role: 'counselor', uid: 'person', accountStatus: 'active' };
  const membership = { memberUid: 'person', memberRole: 'counselor', status: 'approved' };
  assert.match(otpDashboardDenial(counselor, false, { ...membership, status: 'pending_approval' }), /approve your counsellor/);
  assert.match(otpDashboardDenial(counselor, false, { ...membership, status: 'rejected' }), /approve your counsellor/);
  assert.match(otpDashboardDenial(counselor, false, { ...membership, memberUid: 'other' }), /approve your counsellor/);
  assert.equal(otpDashboardDenial(counselor, false, membership), '');
});

test('admin requires a trusted claim and students must complete activation', () => {
  assert.match(otpDashboardDenial({ role: 'admin' }, false), /administrator/);
  assert.equal(otpDashboardDenial({ role: 'admin' }, true), '');
  assert.match(otpDashboardDenial({ role: 'student', mobileVerified: false, accountStatus: 'active' }, false), /setup|setting up/);
  assert.equal(otpDashboardDenial({ role: 'student', mobileVerified: true, accountStatus: 'active' }, false), '');
});

test('approval queue keeps counsellor decisions off the school account path', async () => {
  const rules = await fs.readFile(new URL('../firestore.rules', import.meta.url), 'utf8');
  const review = rules.slice(rules.indexOf('function validSchoolMembershipReview'), rules.indexOf('function validSchoolSeatCounterMutation'));
  assert.match(review, /actor\.role == 'school'\s+&& resource\.data\.memberRole == 'student'/);
  const queue = await fs.readFile(new URL('../assets/js/admin-school-approvals.js', import.meta.url), 'utf8');
  assert.match(queue, /token\.claims\.admin !== true/);
  assert.match(queue, /where\("memberRole", "==", "counselor"\)/);
});

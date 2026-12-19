import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

test('approval queue keeps counsellor decisions off the school account path', async () => {
  const rules = await fs.readFile(new URL('../firestore.rules', import.meta.url), 'utf8');
  const review = rules.slice(rules.indexOf('function validSchoolMembershipReview'), rules.indexOf('function validSchoolSeatCounterMutation'));
  assert.match(review, /actor\.role == 'school'\s+&& resource\.data\.memberRole == 'student'/);
  const queue = await fs.readFile(new URL('../assets/js/admin-school-approvals.js', import.meta.url), 'utf8');
  assert.match(queue, /token\.claims\.admin !== true/);
  assert.match(queue, /where\("memberRole", "in", \["counselor", "student"\]\)/);
});

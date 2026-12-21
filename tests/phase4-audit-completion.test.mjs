import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

const student = read('student/dashboard.html');
const notifications = read('assets/js/phase4-notifications.js');
const discovery = read('assets/js/phase4-discovery.js');
const analytics = read('assets/js/privacy-analytics.js');
const validator = read('scripts/validate-phase4-product-scale.mjs');

test('Phase 4 student workspace loads private notifications and discovery flow', () => {
  assert.match(student, /phase4-notifications\.js/);
  assert.match(student, /phase4-discovery\.js/);
});

test('notifications remain owner-scoped, actionable and rebase onto latest workspace state', () => {
  for (const value of ['notificationState', 'readIds', 'dismissedIds', 'milestone-overdue', 'milestone-due', 'assessment:missing']) {
    assert.ok(notifications.includes(value), `missing notification contract: ${value}`);
  }
  assert.match(notifications, /const latest = normalizeNotificationStore\(await backend\.getDashboardStore/);
  assert.match(notifications, /latest\.phase4\.notificationState/);
  for (const forbidden of ['addDoc(', 'collection(db, "notifications")', 'localStorage', 'sessionStorage']) {
    assert.equal(notifications.includes(forbidden), false, `forbidden notification storage pattern: ${forbidden}`);
  }
});

test('discovery flow records counters without storing search text', () => {
  assert.match(discovery, /directory_search_used/);
  assert.match(discovery, /directory_result_opened/);
  assert.ok(discovery.includes('href="../universities/"'));
  assert.match(discovery, /encodeURIComponent\(query\)/);
  for (const forbidden of ['localStorage', 'sessionStorage', 'saveDashboardStore', 'addDoc(']) {
    assert.equal(discovery.includes(forbidden), false, `discovery flow must not persist raw query data: ${forbidden}`);
  }
});

test('privacy analytics allowlists notification, discovery and conversion counters', () => {
  for (const value of ['notifications_opened', 'notification_marked_read', 'notification_dismissed', 'notification_action_opened', 'directory_search_used', 'directory_result_opened', 'application_intent_opened', '"notifications"', '"discovery"', '"conversion"']) {
    assert.ok(analytics.includes(value), `missing aggregate analytics contract: ${value}`);
  }
  assert.match(analytics, /eventCounts/);
  assert.match(analytics, /pageCounts/);
  assert.equal(analytics.includes('addDoc('), false);
});

test('canonical Phase 4 validator gates the completed audit items', () => {
  assert.match(validator, /phase4-notifications\.js/);
  assert.match(validator, /phase4-discovery\.js/);
  assert.match(validator, /privacy-safe search\/conversion counters/);
});

#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const errors = [];
const text = Object.fromEntries(await Promise.all([
  'student/dashboard.html','school/dashboard.html','counselor/dashboard.html','assessment/index.html','assessment/report.html',
  'assets/js/product-scale.js','assets/js/phase4-notifications.js','assets/js/phase4-discovery.js','assets/js/privacy-analytics.js','assets/js/admin-phase4.js','dashboard/product-scale.html',
  'dashboard/dashboard.html','admin/dashboard.html','assets/js/auth-gate.js','firestore.rules','package.json'
].map(async file => [file, await read(file)])));
const queue = await readJson('.seo/phase4-review-queue.json', {});

for (const file of ['assets/css/product-scale.css','assets/js/psychometric-cloud.js','assets/js/phase4-notifications.js','assets/js/phase4-discovery.js','scripts/build-phase4-review-queue.mjs']) {
  if (!(await exists(file))) errors.push(`Missing Phase 4 artifact: ${file}`);
}
for (const file of ['student/dashboard.html','school/dashboard.html','counselor/dashboard.html']) {
  require(file, '../assets/css/product-scale.css', 'must load Phase 4 styling');
  require(file, '../assets/js/privacy-analytics.js', 'must load privacy-safe analytics');
  require(file, '../assets/js/product-scale.js', 'must load product-scale behavior');
}
require('student/dashboard.html', '../assets/js/phase4-notifications.js', 'Student Workspace must load private Phase 4 notifications');
require('student/dashboard.html', '../assets/js/phase4-discovery.js', 'Student Workspace must load discovery/conversion tracking flow');
for (const feature of ['milestones','comparisons','recommendations','latestAssessment','schoolMemberships','status === "verified"']) {
  require('assets/js/product-scale.js', feature, `missing required product-scale feature: ${feature}`);
}
require('assets/js/product-scale.js', 'does not expose a student', 'must preserve the private student-planning boundary');
require('assessment/index.html', '../assets/js/psychometric-cloud.js', 'must save a bounded assessment summary to the private workspace');
require('assessment/index.html', '../assets/js/privacy-analytics.js', 'must use privacy-safe assessment analytics');
require('assessment/report.html', 'My Career Plan', 'must link the report to Student Workspace planning');

const notifications = text['assets/js/phase4-notifications.js'];
for (const required of ['notificationState','readIds','dismissedIds','deriveNotifications','milestone-overdue','milestone-due','assessment:missing','Recommendations ready to review']) {
  if (!notifications.includes(required)) errors.push(`Private notification capability missing: ${required}`);
}
for (const forbidden of ['addDoc(', 'collection(db, "notifications")', 'localStorage', 'sessionStorage']) {
  if (notifications.includes(forbidden)) errors.push(`Notification implementation must stay owner-scoped in dashboardStore: ${forbidden}`);
}

const discovery = text['assets/js/phase4-discovery.js'];
for (const required of ['phase4DirectorySearch','directory_search_used','phase4UniversityDirectory','directory_result_opened','../universities/','encodeURIComponent(query)','never your search text']) {
  if (!discovery.includes(required)) errors.push(`Privacy-safe discovery/conversion flow missing: ${required}`);
}
for (const forbidden of ['localStorage','sessionStorage','saveDashboardStore','addDoc(','searchText','queryText']) {
  if (discovery.includes(forbidden)) errors.push(`Discovery analytics must not persist query text or raw events: ${forbidden}`);
}

const analytics = text['assets/js/privacy-analytics.js'];
for (const forbidden of ['privacyAnalyticsEvents','sessionToken','addDoc(']) if (analytics.includes(forbidden)) errors.push(`Raw-event analytics pattern is forbidden: ${forbidden}`);
for (const required of ['getDashboardStore','saveDashboardStore','eventCounts','pageCounts']) if (!analytics.includes(required)) errors.push(`Owner-scoped aggregate analytics missing: ${required}`);
for (const required of ['notifications_opened','notification_marked_read','notification_dismissed','notification_action_opened','directory_search_used','directory_result_opened','application_intent_opened','"notifications"','"discovery"','"conversion"']) {
  if (!analytics.includes(required)) errors.push(`Phase 4 aggregate funnel/notification analytics missing: ${required}`);
}

require('dashboard/product-scale.html', 'data-auth-gate="protected"', 'admin operations page must be protected');
require('assets/js/auth-gate.js', '{ match: "/dashboard/", roles: ["admin"] }', 'all /dashboard/ routes must remain admin-only');
require('assets/js/admin-phase4.js', 'adminProfiles', 'review notes must use the existing admin-only profile');
require('assets/js/admin-phase4.js', 'dashboardStores', 'admin analytics must aggregate existing dashboard stores');
require('dashboard/product-scale.html', 'never publishes', 'admin review UI must state that review status never publishes factual data');
require('dashboard/dashboard.html', 'product-scale.html', 'canonical Admin Dashboard must link to Product Scale Operations');
require('admin/dashboard.html', "location.replace('../dashboard/dashboard.html')", 'legacy /admin dashboard must redirect to the protected canonical admin dashboard');

require('firestore.rules', 'match /adminProfiles/{userId}', 'Firestore admin profile rule missing');
require('firestore.rules', 'allow read, create, update, delete: if isAdmin();', 'admin profile must stay admin-only');
require('firestore.rules', 'match /dashboardStores/{userId}', 'owner-scoped dashboard-store rule missing');
require('firestore.rules', 'allow read: if owns(userId) || isAdmin();', 'dashboard stores must stay owner-readable and admin-auditable');
require('firestore.rules', 'match /{document=**}', 'Firestore default-deny catch-all missing');

let pkg = {};
try { pkg = JSON.parse(text['package.json']); } catch { errors.push('package.json is invalid JSON'); }
if (!pkg.scripts?.['phase4:review-queue']) errors.push('package.json must expose phase4:review-queue');
if (!pkg.scripts?.['phase4:validate']) errors.push('package.json must expose phase4:validate');
if (!String(pkg.scripts?.validate || '').includes('phase4:validate')) errors.push('Canonical npm run validate must include Phase 4 validation');
if (String(pkg.scripts?.generate || '').includes('seo:phase3-health')) errors.push('Canonical generator must not run Phase 3 validation as a second generation definition');

if (queue.status !== 'phase4-evidence-safe-review-queue') errors.push('Phase 4 review queue status is invalid');
if (!Array.isArray(queue.records)) errors.push('Phase 4 review queue must contain records');
if (!String(queue.policy || '').includes('never publishes factual claims')) errors.push('Review queue must explicitly prohibit automatic factual publication');

if (errors.length) {
  console.error(`Phase 4 product-scale validation failed with ${errors.length} error(s).`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}
console.log(`Phase 4 product-scale validation passed: ${queue.records.length} review item(s), protected workspaces, private notifications, privacy-safe search/conversion counters and admin-only review tooling.`);

function require(file, needle, message) { if (!String(text[file] || '').includes(needle)) errors.push(`${file}: ${message}`); }
async function exists(file) { try { await fs.access(path.join(ROOT, file)); return true; } catch { return false; } }
async function read(file) { try { return await fs.readFile(path.join(ROOT, file), 'utf8'); } catch { errors.push(`Missing required file: ${file}`); return ''; } }
async function readJson(file, fallback) { try { return JSON.parse(await fs.readFile(path.join(ROOT, file), 'utf8')); } catch { return fallback; } }

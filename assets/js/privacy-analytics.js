"use strict";

const ANALYTICS_EVENTS = new Set([
  "assessment_opened", "assessment_completed", "planning_opened", "milestone_saved", "comparison_saved",
  "directory_opened", "student_workspace_opened", "school_workspace_opened", "counselor_workspace_opened",
  "counselor_learning_opened", "review_queue_opened", "notifications_opened", "notification_marked_read",
  "notification_dismissed", "notification_action_opened", "directory_search_used", "directory_result_opened",
  "application_intent_opened"
]);
const ANALYTICS_PAGE_CATEGORIES = new Set([
  "assessment", "planning", "directory", "student_workspace", "school_workspace", "counselor_workspace",
  "counselor_learning", "admin_review", "notifications", "discovery", "conversion"
]);
const MAX_COUNTER = 1_000_000_000;
let analyticsQueue = Promise.resolve();

window.ScholynAnalytics = { track };

function track(eventName, pageCategory) {
  const event = String(eventName || "").trim().toLowerCase();
  const page = String(pageCategory || "").trim().toLowerCase();
  if (!ANALYTICS_EVENTS.has(event) || !ANALYTICS_PAGE_CATEGORIES.has(page)) return Promise.resolve(false);

  analyticsQueue = analyticsQueue
    .then(() => persistAggregate(event, page))
    .catch(error => {
      console.warn("Privacy-safe Scholyn analytics aggregate was not recorded", error);
      return false;
    });
  return analyticsQueue;
}

async function persistAggregate(event, page) {
  const session = await waitForAnalyticsSession();
  if (!session?.uid || normalizeRole(session.role) === "admin") return false;
  const backend = await waitForAnalyticsBackend();
  if (!backend?.getDashboardStore || !backend?.saveDashboardStore) return false;

  const current = await backend.getDashboardStore().catch(() => null);
  const store = current && typeof current === "object" ? { ...current } : {};
  const previous = store.privacyAnalytics && typeof store.privacyAnalytics === "object" ? store.privacyAnalytics : {};
  const eventCounts = cleanCounters(previous.eventCounts);
  const pageCounts = cleanCounters(previous.pageCounts);
  eventCounts[event] = bump(eventCounts[event]);
  pageCounts[page] = bump(pageCounts[page]);

  const now = new Date().toISOString();
  store.privacyAnalytics = {
    schemaVersion: 1,
    eventCounts,
    pageCounts,
    totalEvents: bump(previous.totalEvents),
    firstTrackedAt: String(previous.firstTrackedAt || now),
    lastTrackedAt: now
  };

  await backend.saveDashboardStore(store);
  return true;
}

function cleanCounters(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const output = {};
  for (const [key, count] of Object.entries(value)) {
    if (!/^[a-z0-9_]{1,80}$/.test(key)) continue;
    output[key] = Math.max(0, Math.min(MAX_COUNTER, Math.floor(Number(count) || 0)));
  }
  return output;
}

function bump(value) {
  return Math.min(MAX_COUNTER, Math.max(0, Math.floor(Number(value) || 0)) + 1);
}

function waitForAnalyticsSession() {
  if (window.ScholynVerifiedSession?.uid) return Promise.resolve(window.ScholynVerifiedSession);
  return new Promise(resolve => {
    let done = false;
    const finish = value => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      window.removeEventListener("scholyn-auth-ready", ready);
      resolve(value || null);
    };
    const ready = event => finish(event?.detail?.session || window.ScholynVerifiedSession || null);
    const timer = setTimeout(() => finish(window.ScholynVerifiedSession || null), 8000);
    window.addEventListener("scholyn-auth-ready", ready, { once: true });
  });
}

function waitForAnalyticsBackend() {
  if (window.ScholynFirebase) return Promise.resolve(window.ScholynFirebase);
  return new Promise(resolve => {
    const timer = setTimeout(() => resolve(window.ScholynFirebase || null), 8000);
    window.addEventListener("scholyn-firebase-ready", () => {
      clearTimeout(timer);
      resolve(window.ScholynFirebase || null);
    }, { once: true });
  });
}

function normalizeRole(value) {
  const role = String(value || "").trim().toLowerCase();
  return role === "school-counselor" || role === "schoolcounselor" ? "counselor" : role;
}

"use strict";

const NOTIFICATION_MAX_STATE = 100;
const NOTIFICATION_DUE_WINDOW_DAYS = 7;
let notificationBootPromise = null;

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", scheduleNotificationBoot, { once: true });
} else {
  setTimeout(scheduleNotificationBoot, 0);
}
window.addEventListener("scholyn-workspace-ready", scheduleNotificationBoot);

function scheduleNotificationBoot() {
  if (!notificationBootPromise) notificationBootPromise = bootNotifications().finally(() => { notificationBootPromise = null; });
  return notificationBootPromise;
}

async function bootNotifications() {
  const root = document.getElementById("roleDashboard");
  if (!root || normalizeNotificationRole(root.dataset.role) !== "student") return;
  const session = await waitForNotificationSession();
  if (!session?.uid || normalizeNotificationRole(session.role) !== "student") return;
  const backend = await waitForNotificationBackend();
  if (!backend?.getDashboardStore || !backend?.saveDashboardStore) return;
  await waitForPhase4Workspace();

  const store = normalizeNotificationStore(await backend.getDashboardStore().catch(() => null));
  const notices = deriveNotifications(store.phase4);
  const state = store.phase4.notificationState;
  const beforePrune = JSON.stringify(state);
  pruneNotificationState(state, notices);
  renderNotificationCenter(notices, state);
  bindNotificationActions(state, backend, notices);
  if (beforePrune !== JSON.stringify(state)) await persistNotificationState(state, backend);
  trackNotificationEvent("notifications_opened");
}

function deriveNotifications(phase4) {
  const notices = [];
  const today = startOfDay(new Date());
  const milestones = Array.isArray(phase4.milestones) ? phase4.milestones : [];
  for (const milestone of milestones) {
    if (!milestone || milestone.status === "done" || !milestone.dueDate) continue;
    const due = parseDateOnly(milestone.dueDate);
    if (!due) continue;
    const days = Math.round((due.getTime() - today.getTime()) / 86400000);
    if (days < 0) {
      notices.push(notification(`milestone-overdue:${safeId(milestone.id)}`, "Milestone overdue", `${String(milestone.title || "Planning milestone")} was due ${milestone.dueDate}.`, "high"));
    } else if (days <= NOTIFICATION_DUE_WINDOW_DAYS) {
      const when = days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
      notices.push(notification(`milestone-due:${safeId(milestone.id)}:${milestone.dueDate}`, "Milestone coming up", `${String(milestone.title || "Planning milestone")} is due ${when}.`, days <= 1 ? "high" : "normal"));
    }
  }

  if (!phase4.latestAssessment) {
    notices.push(notification("assessment:missing", "Complete your Career Assessment", "Add an assessment summary to your workspace to strengthen recommendations and planning.", "normal", "../assessment/index.html", "Open Assessment"));
  } else {
    const generated = String(phase4.latestAssessment.generatedAt || "");
    if (generated) notices.push(notification(`assessment:saved:${generated.slice(0, 10)}`, "Assessment saved", "Your latest Career Assessment summary is available in My Career Plan.", "normal", "../assessment/report.html", "Open Report"));
  }

  const recommendations = Array.isArray(phase4.recommendations) ? phase4.recommendations : [];
  if (recommendations.length) {
    notices.push(notification(`recommendations:${recommendations.length}`, "Recommendations ready to review", `${recommendations.length} exploration recommendation${recommendations.length === 1 ? " is" : "s are"} saved in your workspace.`, "normal"));
  }

  return notices.slice(0, 50);
}

function notification(id, title, message, priority = "normal", href = "", actionLabel = "") {
  return { id, title, message, priority, href, actionLabel };
}

function renderNotificationCenter(notices, state) {
  const grid = document.querySelector("#phase4Workspace .scale-grid");
  if (!grid) return;
  document.getElementById("phase4Notifications")?.remove();
  const visible = notices.filter(item => !state.dismissedIds.includes(item.id));
  const unread = visible.filter(item => !state.readIds.includes(item.id));
  const rows = visible.length ? visible.map(item => {
    const isRead = state.readIds.includes(item.id);
    const action = item.href ? `<a class="scale-btn secondary" href="${escapeNotification(item.href)}" data-notification-open="${escapeNotification(item.id)}">${escapeNotification(item.actionLabel || "Open")}</a>` : "";
    return `<div class="scale-item ${isRead ? "scale-status-done" : ""}" data-notification-id="${escapeNotification(item.id)}"><div><strong>${escapeNotification(item.title)}${item.priority === "high" ? " · Action needed" : ""}</strong><span>${escapeNotification(item.message)}</span></div><div class="scale-item-actions">${action}${isRead ? "" : `<button class="scale-btn secondary" type="button" data-notification-action="read" data-notification-id="${escapeNotification(item.id)}">Mark read</button>`}<button class="scale-btn danger" type="button" data-notification-action="dismiss" data-notification-id="${escapeNotification(item.id)}">Dismiss</button></div></div>`;
  }).join("") : '<div class="scale-empty">You are all caught up. New planning reminders will appear here.</div>';

  grid.insertAdjacentHTML("beforeend", `<article class="scale-card" id="phase4Notifications"><div class="scale-head"><div><h3>Notifications</h3><p>Private reminders generated from your own Scholyn planning activity.</p></div><span class="scale-pill" id="notificationUnreadCount">${unread.length} unread</span></div><div class="scale-item-actions" style="margin:10px 0 12px"><button class="scale-btn secondary" type="button" data-notification-action="read-all" ${unread.length ? "" : "disabled"}>Mark all read</button></div><div id="phase4NotificationList" class="scale-list">${rows}</div></article>`);
}

function bindNotificationActions(state, backend, notices) {
  const center = document.getElementById("phase4Notifications");
  if (!center || center.dataset.bound === "true") return;
  center.dataset.bound = "true";
  center.addEventListener("click", async event => {
    const link = event.target.closest("[data-notification-open]");
    if (link) {
      markRead(state, link.dataset.notificationOpen);
      await persistNotificationState(state, backend);
      trackNotificationEvent("notification_action_opened");
      return;
    }
    const button = event.target.closest("[data-notification-action]");
    if (!button) return;
    const action = button.dataset.notificationAction;
    const id = button.dataset.notificationId || "";
    if (action === "read") markRead(state, id);
    if (action === "dismiss") {
      markRead(state, id);
      if (id && !state.dismissedIds.includes(id)) state.dismissedIds.unshift(id);
      state.dismissedIds = state.dismissedIds.slice(0, NOTIFICATION_MAX_STATE);
    }
    if (action === "read-all") {
      for (const item of notices) if (!state.dismissedIds.includes(item.id)) markRead(state, item.id);
    }
    state.updatedAt = new Date().toISOString();
    await persistNotificationState(state, backend);
    renderNotificationCenter(notices, state);
    bindNotificationActions(state, backend, notices);
    trackNotificationEvent(action === "dismiss" ? "notification_dismissed" : "notification_marked_read");
  });
}

async function persistNotificationState(state, backend) {
  try {
    const latest = normalizeNotificationStore(await backend.getDashboardStore().catch(() => null));
    latest.phase4.notificationState = {
      readIds: cleanIds(state.readIds),
      dismissedIds: cleanIds(state.dismissedIds),
      updatedAt: new Date().toISOString()
    };
    await backend.saveDashboardStore(latest);
  } catch (error) {
    console.warn("Could not save notification state", error);
  }
}

function normalizeNotificationStore(value) {
  const store = value && typeof value === "object" ? { ...value } : {};
  const phase4 = store.phase4 && typeof store.phase4 === "object" ? { ...store.phase4 } : {};
  const rawState = phase4.notificationState && typeof phase4.notificationState === "object" ? phase4.notificationState : {};
  phase4.milestones = Array.isArray(phase4.milestones) ? phase4.milestones.slice(0, 100) : [];
  phase4.recommendations = Array.isArray(phase4.recommendations) ? phase4.recommendations.slice(0, 100) : [];
  phase4.latestAssessment = phase4.latestAssessment && typeof phase4.latestAssessment === "object" ? phase4.latestAssessment : null;
  phase4.notificationState = {
    readIds: cleanIds(rawState.readIds),
    dismissedIds: cleanIds(rawState.dismissedIds),
    updatedAt: String(rawState.updatedAt || "")
  };
  store.phase4 = phase4;
  return store;
}

function cleanIds(value) {
  return Array.isArray(value) ? value.map(item => String(item || "").slice(0, 180)).filter(Boolean).slice(0, NOTIFICATION_MAX_STATE) : [];
}
function markRead(state, id) {
  const value = String(id || "").slice(0, 180);
  if (!value || state.readIds.includes(value)) return;
  state.readIds.unshift(value);
  state.readIds = state.readIds.slice(0, NOTIFICATION_MAX_STATE);
}
function pruneNotificationState(state, notices) {
  const active = new Set(notices.map(item => item.id));
  state.readIds = state.readIds.filter(id => active.has(id)).slice(0, NOTIFICATION_MAX_STATE);
  state.dismissedIds = state.dismissedIds.filter(id => active.has(id)).slice(0, NOTIFICATION_MAX_STATE);
}
function parseDateOnly(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return null;
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : startOfDay(date);
}
function startOfDay(value) { return new Date(value.getFullYear(), value.getMonth(), value.getDate()); }
function safeId(value) { return String(value || "unknown").replace(/[^a-zA-Z0-9:_-]/g, "-").slice(0, 120); }
function escapeNotification(value) { return String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]); }
function normalizeNotificationRole(value) { const role = String(value || "").trim().toLowerCase(); return role === "school-counselor" || role === "schoolcounselor" ? "counselor" : role; }
function trackNotificationEvent(eventName) { window.ScholynAnalytics?.track?.(eventName, "notifications"); }

function waitForNotificationSession() {
  if (window.ScholynVerifiedSession?.uid) return Promise.resolve(window.ScholynVerifiedSession);
  return new Promise(resolve => {
    const timer = setTimeout(() => resolve(window.ScholynVerifiedSession || null), 10000);
    window.addEventListener("scholyn-auth-ready", event => { clearTimeout(timer); resolve(event?.detail?.session || window.ScholynVerifiedSession || null); }, { once: true });
  });
}
function waitForNotificationBackend() {
  if (window.ScholynFirebase) return Promise.resolve(window.ScholynFirebase);
  return new Promise(resolve => {
    const timer = setTimeout(() => resolve(window.ScholynFirebase || null), 10000);
    window.addEventListener("scholyn-firebase-ready", () => { clearTimeout(timer); resolve(window.ScholynFirebase || null); }, { once: true });
  });
}
function waitForPhase4Workspace() {
  if (document.getElementById("phase4Workspace")) return Promise.resolve();
  return new Promise(resolve => {
    const started = Date.now();
    const timer = setInterval(() => {
      if (document.getElementById("phase4Workspace") || Date.now() - started > 12000) { clearInterval(timer); resolve(); }
    }, 100);
  });
}

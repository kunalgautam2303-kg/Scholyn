"use strict";

const ADMIN_FIREBASE_VERSION = "12.15.0";
const reviewState = { session: null, firestore: null, db: null, decisions: [], queue: [] };

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bootPhase4Admin, { once: true });
else setTimeout(bootPhase4Admin, 0);
window.addEventListener("scholyn-auth-ready", bootPhase4Admin, { once: true });

let booting = false;
async function bootPhase4Admin() {
  if (booting || document.body.dataset.phase4AdminReady === "true") return;
  booting = true;
  try {
    const session = await waitForSession();
    if (!session?.uid || normalizeRole(session.role) !== "admin") return;
    reviewState.session = session;
    const firebase = await loadFirestore();
    if (!firebase) return showStatus("Firebase is not ready for the admin operations view.", true);
    reviewState.firestore = firebase.firestoreModule;
    reviewState.db = firebase.db;

    const [institutionAudit, studyAbroad, adminProfile, analyticsSnapshot] = await Promise.all([
      loadJson("../data/staging/institutions/college-library-completion-audit.json", { topOfficialFieldGaps: [] }),
      loadJson("../data/study-abroad.json", { countries: [], priorityCountryIds: [] }),
      firebase.firestoreModule.getDoc(firebase.firestoreModule.doc(firebase.db, "adminProfiles", session.uid)).catch(() => null),
      firebase.firestoreModule.getDocs(firebase.firestoreModule.collection(firebase.db, "dashboardStores")).catch(() => null)
    ]);

    reviewState.decisions = cleanDecisions(adminProfile?.exists?.() ? adminProfile.data()?.phase4ReviewDecisions : []);
    reviewState.queue = buildReviewQueue(institutionAudit, studyAbroad);
    renderQueue();
    renderAnalytics(analyticsSnapshot);
    bindReviewActions();
    document.body.dataset.phase4AdminReady = "true";
    showStatus(`Loaded ${reviewState.queue.length} evidence-review item(s). Decisions are operational notes only and never publish content automatically.`);
  } catch (error) {
    console.error(error);
    showStatus("Could not load Phase 4 admin operations. No publication state was changed.", true);
  } finally {
    booting = false;
  }
}

function buildReviewQueue(institutionAudit, studyAbroad) {
  const queue = [];
  for (const record of (institutionAudit?.topOfficialFieldGaps || []).slice(0, 75)) {
    const key = String(record.aisheCode || record.curatedId || record.name || "").trim();
    if (!key) continue;
    queue.push({
      id: `institution:${key}`,
      domain: "Institution",
      title: String(record.name || record.curatedId || key),
      priority: String(record.priorityTier || "P1"),
      reason: `Official-source gaps: ${(record.missingFields || []).slice(0, 6).join(", ") || "review current evidence"}`,
      sourceUrl: safeUrl(record.officialWebsite)
    });
  }

  const countries = Array.isArray(studyAbroad?.countries) ? studyAbroad.countries : [];
  for (const id of studyAbroad?.priorityCountryIds || []) {
    const country = countries.find(item => item?.id === id) || {};
    queue.push({
      id: `study-abroad:${id}`,
      domain: "Study Abroad",
      title: String(country.name || country.title || id),
      priority: "P1",
      reason: "Recheck current visa, work-rights, application, tuition and scholarship claims against official sources.",
      sourceUrl: ""
    });
  }
  return queue;
}

function renderQueue() {
  const root = document.getElementById("phase4ReviewQueue");
  if (!root) return;
  if (!reviewState.queue.length) {
    root.innerHTML = '<div class="scale-empty">No operational review items were available from the current source datasets.</div>';
    return;
  }
  const decisions = new Map(reviewState.decisions.map(item => [item.id, item]));
  root.innerHTML = reviewState.queue.map(item => {
    const saved = decisions.get(item.id) || {};
    const source = item.sourceUrl ? `<a class="scale-btn secondary" href="${escapeHtml(item.sourceUrl)}" target="_blank" rel="noopener noreferrer">Official Source</a>` : "";
    return `<article class="scale-item" data-review-id="${escapeHtml(item.id)}">
      <div><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.domain)} · ${escapeHtml(item.priority)} · ${escapeHtml(item.reason)}</span>${saved.reviewedAt ? `<small>Last reviewed ${escapeHtml(saved.reviewedAt.slice(0, 10))}</small>` : ""}</div>
      <div class="scale-item-actions">${source}<select data-review-decision aria-label="Review decision"><option value="needs-source" ${saved.decision === "needs-source" ? "selected" : ""}>Needs source</option><option value="reviewed" ${saved.decision === "reviewed" ? "selected" : ""}>Reviewed</option><option value="defer" ${saved.decision === "defer" ? "selected" : ""}>Defer</option></select><button class="scale-btn" type="button" data-save-review>Save</button></div>
    </article>`;
  }).join("");
}

function renderAnalytics(snapshot) {
  const root = document.getElementById("phase4Analytics");
  if (!root) return;
  const totals = { profiles: 0, totalEvents: 0, events: {}, pages: {} };
  for (const docSnap of snapshot?.docs || []) {
    const analytics = docSnap.data()?.privacyAnalytics;
    if (!analytics || typeof analytics !== "object") continue;
    totals.profiles += 1;
    totals.totalEvents += boundedNumber(analytics.totalEvents);
    mergeCounters(totals.events, analytics.eventCounts);
    mergeCounters(totals.pages, analytics.pageCounts);
  }
  const topEvents = Object.entries(totals.events).sort((a, b) => b[1] - a[1]).slice(0, 8);
  root.innerHTML = `<div class="scale-metrics"><div class="scale-metric"><strong>${totals.profiles}</strong><span>Profiles with aggregate analytics</span></div><div class="scale-metric"><strong>${totals.totalEvents}</strong><span>Total tracked interactions</span></div><div class="scale-metric"><strong>${topEvents.length}</strong><span>Active event categories</span></div></div><div class="scale-list">${topEvents.length ? topEvents.map(([name, count]) => `<div class="scale-item"><div><strong>${escapeHtml(name)}</strong><span>Privacy-safe aggregate count</span></div><strong>${count}</strong></div>`).join("") : '<div class="scale-empty">No aggregate product analytics have been recorded yet.</div>'}</div><div class="scale-notice">Analytics stores event counters only inside each authenticated user’s existing private dashboard store. No search text, career choice, email, phone number, name or raw event stream is collected by this Phase 4 layer.</div>`;
}

function bindReviewActions() {
  document.getElementById("phase4ReviewQueue")?.addEventListener("click", async event => {
    const button = event.target.closest("[data-save-review]");
    if (!button) return;
    const row = button.closest("[data-review-id]");
    const id = row?.dataset.reviewId;
    const decision = row?.querySelector("[data-review-decision]")?.value;
    if (!id || !["needs-source", "reviewed", "defer"].includes(decision)) return;
    button.disabled = true;
    try {
      await saveDecision(id, decision);
      renderQueue();
      showStatus("Review status saved. Source-controlled content remains unchanged until a verified repository change passes publication and release gates.");
    } catch (error) {
      console.error(error);
      showStatus("Could not save the review status. No content was published or changed.", true);
    } finally {
      button.disabled = false;
    }
  });
}

async function saveDecision(id, decision) {
  const now = new Date().toISOString();
  const existing = reviewState.decisions.filter(item => item.id !== id);
  reviewState.decisions = [{ id, decision, reviewedAt: now }, ...existing].slice(0, 250);
  const { doc, setDoc, serverTimestamp } = reviewState.firestore;
  await setDoc(doc(reviewState.db, "adminProfiles", reviewState.session.uid), {
    phase4ReviewDecisions: reviewState.decisions,
    phase4ReviewUpdatedAt: serverTimestamp()
  }, { merge: true });
}

async function loadFirestore() {
  const [appModule, firestoreModule] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${ADMIN_FIREBASE_VERSION}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${ADMIN_FIREBASE_VERSION}/firebase-firestore.js`)
  ]);
  let app = appModule.getApps()[0] || null;
  if (!app) {
    await new Promise(resolve => {
      const timer = setTimeout(resolve, 6000);
      window.addEventListener("scholyn-firebase-ready", () => { clearTimeout(timer); resolve(); }, { once: true });
    });
    app = appModule.getApps()[0] || null;
  }
  return app ? { firestoreModule, db: firestoreModule.getFirestore(app) } : null;
}

function waitForSession() {
  if (window.ScholynVerifiedSession?.uid) return Promise.resolve(window.ScholynVerifiedSession);
  return new Promise(resolve => {
    const timer = setTimeout(() => resolve(window.ScholynVerifiedSession || null), 10000);
    window.addEventListener("scholyn-auth-ready", event => {
      clearTimeout(timer);
      resolve(event?.detail?.session || window.ScholynVerifiedSession || null);
    }, { once: true });
  });
}

async function loadJson(url, fallback) {
  try {
    const response = await fetch(url, { cache: "no-store", credentials: "same-origin" });
    if (!response.ok) return fallback;
    return await response.json();
  } catch {
    return fallback;
  }
}

function cleanDecisions(value) {
  if (!Array.isArray(value)) return [];
  return value.filter(item => item && typeof item === "object" && typeof item.id === "string" && ["needs-source", "reviewed", "defer"].includes(item.decision)).slice(0, 250);
}
function mergeCounters(target, value) { if (!value || typeof value !== "object") return; for (const [key, count] of Object.entries(value)) target[key] = (target[key] || 0) + boundedNumber(count); }
function boundedNumber(value) { return Math.max(0, Math.min(1_000_000_000, Math.floor(Number(value) || 0))); }
function safeUrl(value) { try { const url = new URL(String(value || "")); return /^https?:$/.test(url.protocol) ? url.href : ""; } catch { return ""; } }
function normalizeRole(value) { return String(value || "").trim().toLowerCase().replace("school-counselor", "counselor"); }
function showStatus(message, error = false) { const node = document.getElementById("phase4Status"); if (!node) return; node.textContent = message; node.dataset.error = error ? "true" : "false"; }
function escapeHtml(value) { return String(value ?? "").replace(/[&<>"']/g, char => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;" }[char])); }

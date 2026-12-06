"use strict";

const SCALE_FIREBASE_VERSION = "12.15.0";
const scaleState = { session: null, store: null, memberships: [] };

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", scheduleScaleBoot, { once: true });
} else {
  setTimeout(scheduleScaleBoot, 0);
}
window.addEventListener("scholyn-workspace-ready", scheduleScaleBoot);

let scaleBootPromise = null;
function scheduleScaleBoot() {
  if (!scaleBootPromise) scaleBootPromise = bootProductScale().finally(() => { scaleBootPromise = null; });
  return scaleBootPromise;
}

async function bootProductScale() {
  const root = document.getElementById("roleDashboard");
  if (!root || document.getElementById("phase4Workspace")) return;
  const session = await waitForScaleSession();
  if (!session?.uid) return;
  scaleState.session = session;
  const role = normalizeRole(session.role || root.dataset.role);
  if (role === "student") await renderStudentScale();
  else if (role === "school" || role === "counselor") await renderStaffScale(role);
}

async function renderStudentScale() {
  const content = document.querySelector(".role-content");
  if (!content) return;
  const backend = await waitForScaleBackend();
  if (!backend?.getDashboardStore || !backend?.saveDashboardStore) return;

  let store = null;
  try { store = await backend.getDashboardStore(); } catch (error) { console.warn("Could not load Student Workspace plan", error); }
  scaleState.store = normalizeScaleStore(store);
  importSavedCareers(scaleState.session?.profile?.savedCareers || []);

  content.insertAdjacentHTML("beforeend", `
    <section class="scale-section" id="phase4Workspace">
      <div class="scale-head"><div><h2>My Career Plan</h2><p>Keep milestones, comparisons, assessment recommendations and next steps together across devices.</p></div><span class="scale-pill">Saved to Scholyn</span></div>
      <div class="scale-grid">
        <article class="scale-card">
          <h3>Planning Milestones</h3><p>Turn career exploration into dated, manageable actions.</p>
          <form id="scaleMilestoneForm" class="scale-form two">
            <input class="wide" id="scaleMilestoneTitle" maxlength="120" required placeholder="Example: Shortlist 5 design colleges">
            <select id="scaleMilestoneCategory"><option>Explore</option><option>Assessment</option><option>Course</option><option>College</option><option>Exam</option><option>Application</option></select>
            <input id="scaleMilestoneDue" type="date">
            <button class="scale-btn wide" type="submit">Add Milestone</button>
          </form>
          <div id="scaleMilestoneList" class="scale-list"></div>
        </article>
        <article class="scale-card">
          <h3>Latest Assessment</h3><p>Your latest Career Assessment summary is saved here when you complete the assessment.</p>
          <div id="scaleAssessmentSummary"></div>
          <div class="scale-item-actions" style="margin-top:12px"><a class="scale-btn secondary" href="../assessment/index.html">Open Assessment</a><a class="scale-btn secondary" href="../assessment/report.html">Open Report</a></div>
        </article>
        <article class="scale-card">
          <h3>Saved Comparisons</h3><p>Capture the two options you are weighing and what you still need to verify.</p>
          <form id="scaleComparisonForm" class="scale-form two">
            <input id="scaleComparisonLeft" maxlength="100" required placeholder="Option A">
            <input id="scaleComparisonRight" maxlength="100" required placeholder="Option B">
            <textarea class="wide" id="scaleComparisonNote" maxlength="400" placeholder="What matters most: course, eligibility, cost, location, outcomes..."></textarea>
            <button class="scale-btn wide" type="submit">Save Comparison</button>
          </form>
          <div id="scaleComparisonList" class="scale-list"></div>
        </article>
        <article class="scale-card">
          <h3>Recommendations to Explore</h3><p>Recommendations come from your assessment or careers you explicitly saved. They are prompts for exploration, not final decisions.</p>
          <div id="scaleRecommendationList" class="scale-list"></div>
          <div class="scale-notice">Use recommendations with eligibility checks, official programme information, real exposure and counselor discussion before making a final decision.</div>
        </article>
      </div>
    </section>`);

  bindStudentScale();
  renderStudentScaleLists();
  await persistScaleStore();
  trackScaleEvent("planning_opened", "student_workspace");
}

async function renderStaffScale(role) {
  const content = document.querySelector(".role-content");
  if (!content) return;
  const profile = scaleState.session.profile || {};
  const schoolUid = role === "school" ? scaleState.session.uid : profile.schoolUid;
  if (schoolUid) {
    try { scaleState.memberships = await loadSchoolMemberships(schoolUid); }
    catch (error) { console.warn("Could not load school membership summary", error); }
  }
  const students = scaleState.memberships.filter(item => item.memberRole === "student");
  const counselors = scaleState.memberships.filter(item => item.memberRole === "counselor");
  const schoolName = profile.associatedSchoolName || profile.schoolName || scaleState.session.displayName || "Linked school";

  content.insertAdjacentHTML("beforeend", `
    <section class="scale-section" id="phase4Workspace">
      <div class="scale-head"><div><h2>${role === "school" ? "School Adoption & Guidance" : "Counseling Operations"}</h2><p>${role === "school" ? "Monitor verified Scholyn membership without exposing private student planning data." : "Keep your verified school relationship and student guidance entry points in one place."}</p></div><span class="scale-pill">Verified membership</span></div>
      <div class="scale-grid">
        <article class="scale-card">
          <h3>${escScale(schoolName)}</h3>
          <div class="scale-metrics"><div class="scale-metric"><strong>${students.length}</strong><span>Linked Students</span></div><div class="scale-metric"><strong>${counselors.length}</strong><span>Linked Counselors</span></div><div class="scale-metric"><strong>${scaleState.memberships.length}</strong><span>Total Memberships</span></div></div>
          <div class="scale-notice">Counts come from authoritative verified School Code memberships. This summary does not expose a student's private planning store.</div>
        </article>
        <article class="scale-card">
          <h3>${role === "school" ? "School Guidance Tools" : "Career Counselor Workspace"}</h3>
          <p>${role === "school" ? "Use the University Directory, Assessment and counselor learning tools to support your school guidance programme." : "Open your linked-student directory and the counselor learning curriculum from the same verified school workspace."}</p>
          <div class="scale-item-actions" style="margin-top:14px">
            ${role === "counselor" ? '<a class="scale-btn" href="../counselor-academy/index.html">Open Counselor Workspace</a>' : '<a class="scale-btn" href="../universities/index.html">University Directory</a>'}
            <a class="scale-btn secondary" href="../assessment/index.html">Career Assessment</a>
          </div>
        </article>
      </div>
    </section>`);
  trackScaleEvent(role === "school" ? "school_workspace_opened" : "counselor_workspace_opened", `${role}_workspace`);
}

function bindStudentScale() {
  document.getElementById("scaleMilestoneForm")?.addEventListener("submit", async event => {
    event.preventDefault();
    const title = document.getElementById("scaleMilestoneTitle").value.trim();
    if (!title) return;
    const now = new Date().toISOString();
    scaleState.store.phase4.milestones.unshift({
      id: scaleId("milestone"), title,
      category: document.getElementById("scaleMilestoneCategory").value || "Explore",
      dueDate: document.getElementById("scaleMilestoneDue").value || "",
      status: "open", createdAt: now, updatedAt: now
    });
    event.target.reset();
    await persistScaleStore(); renderStudentScaleLists(); trackScaleEvent("milestone_saved", "student_workspace");
  });

  document.getElementById("scaleComparisonForm")?.addEventListener("submit", async event => {
    event.preventDefault();
    const left = document.getElementById("scaleComparisonLeft").value.trim();
    const right = document.getElementById("scaleComparisonRight").value.trim();
    if (!left || !right) return;
    scaleState.store.phase4.comparisons.unshift({
      id: scaleId("comparison"), left, right,
      note: document.getElementById("scaleComparisonNote").value.trim().slice(0, 400),
      createdAt: new Date().toISOString()
    });
    event.target.reset();
    await persistScaleStore(); renderStudentScaleLists(); trackScaleEvent("comparison_saved", "student_workspace");
  });

  document.getElementById("phase4Workspace")?.addEventListener("click", async event => {
    const button = event.target.closest("[data-scale-action]");
    if (!button) return;
    const { scaleAction: action, scaleId: id } = button.dataset;
    const phase4 = scaleState.store.phase4;
    if (action === "toggle-milestone") {
      const item = phase4.milestones.find(value => value.id === id);
      if (item) { item.status = item.status === "done" ? "open" : "done"; item.updatedAt = new Date().toISOString(); }
    }
    if (action === "remove-milestone") phase4.milestones = phase4.milestones.filter(value => value.id !== id);
    if (action === "remove-comparison") phase4.comparisons = phase4.comparisons.filter(value => value.id !== id);
    if (action === "remove-recommendation") phase4.recommendations = phase4.recommendations.filter(value => value.id !== id);
    await persistScaleStore(); renderStudentScaleLists();
  });
}

function renderStudentScaleLists() {
  const phase4 = scaleState.store?.phase4 || normalizePhase4({});
  const milestones = document.getElementById("scaleMilestoneList");
  if (milestones) milestones.innerHTML = phase4.milestones.length ? phase4.milestones.map(item => `
    <div class="scale-item ${item.status === "done" ? "scale-status-done" : ""}"><div><strong>${escScale(item.title)}</strong><span>${escScale(item.category)}${item.dueDate ? ` · Due ${escScale(item.dueDate)}` : ""}</span></div><div class="scale-item-actions"><button class="scale-btn secondary" data-scale-action="toggle-milestone" data-scale-id="${escScale(item.id)}">${item.status === "done" ? "Reopen" : "Done"}</button><button class="scale-btn danger" data-scale-action="remove-milestone" data-scale-id="${escScale(item.id)}">Remove</button></div></div>`).join("") : '<div class="scale-empty">No milestones yet. Add one concrete next step.</div>';

  const comparisons = document.getElementById("scaleComparisonList");
  if (comparisons) comparisons.innerHTML = phase4.comparisons.length ? phase4.comparisons.map(item => `
    <div class="scale-item"><div><strong>${escScale(item.left)} ↔ ${escScale(item.right)}</strong><span>${escScale(item.note || "No comparison note added yet.")}</span></div><button class="scale-btn danger" data-scale-action="remove-comparison" data-scale-id="${escScale(item.id)}">Remove</button></div>`).join("") : '<div class="scale-empty">No saved comparisons yet.</div>';

  const recommendations = document.getElementById("scaleRecommendationList");
  if (recommendations) recommendations.innerHTML = phase4.recommendations.length ? phase4.recommendations.map(item => `
    <div class="scale-item"><div><strong>${escScale(item.title)}</strong><span>${escScale(item.source || "Saved exploration")}</span></div><button class="scale-btn danger" data-scale-action="remove-recommendation" data-scale-id="${escScale(item.id)}">Remove</button></div>`).join("") : '<div class="scale-empty">Complete Career Assessment or save careers to build this list.</div>';

  const assessment = document.getElementById("scaleAssessmentSummary");
  if (assessment) {
    const latest = phase4.latestAssessment;
    assessment.innerHTML = latest ? `<div class="scale-assessment"><strong>${escScale(latest.confidence || "Assessment saved")}</strong><p>${escScale(latest.summary || "Your latest assessment is saved in this workspace.")}</p><small>${escScale(latest.generatedAt ? `Generated ${latest.generatedAt.slice(0, 10)}` : "")}</small></div>` : '<div class="scale-empty">No saved assessment yet.</div>';
  }
}

function importSavedCareers(savedCareers) {
  const phase4 = scaleState.store.phase4;
  for (const career of Array.isArray(savedCareers) ? savedCareers : []) {
    const title = String(career?.title || career?.name || career?.id || "").trim();
    if (!title) continue;
    const id = `career:${String(career.id || title).toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    if (!phase4.recommendations.some(item => item.id === id)) phase4.recommendations.push({ id, title, source: "Saved Career", createdAt: new Date().toISOString() });
  }
}

async function persistScaleStore() {
  const backend = await waitForScaleBackend();
  if (!backend?.saveDashboardStore || !scaleState.store) return;
  scaleState.store.phase4.updatedAt = new Date().toISOString();
  try { await backend.saveDashboardStore(scaleState.store); }
  catch (error) { console.warn("Could not save Student Workspace plan", error); }
}

async function loadSchoolMemberships(schoolUid) {
  const [appModule, firestoreModule] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${SCALE_FIREBASE_VERSION}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${SCALE_FIREBASE_VERSION}/firebase-firestore.js`)
  ]);
  let app = appModule.getApps()[0] || null;
  if (!app) {
    await new Promise(resolve => { const timer = setTimeout(resolve, 5000); window.addEventListener("scholyn-firebase-ready", () => { clearTimeout(timer); resolve(); }, { once: true }); });
    app = appModule.getApps()[0] || null;
  }
  if (!app) return [];
  const db = firestoreModule.getFirestore(app);
  const queryRef = firestoreModule.query(firestoreModule.collection(db, "schoolMemberships"), firestoreModule.where("schoolUid", "==", schoolUid));
  const snapshot = await firestoreModule.getDocs(queryRef);
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })).filter(item => item.status === "verified");
}

function normalizeScaleStore(value) {
  const store = value && typeof value === "object" ? { ...value } : {};
  store.phase4 = normalizePhase4(store.phase4 || {});
  return store;
}

function normalizePhase4(value) {
  return {
    milestones: cleanArray(value.milestones, 100),
    comparisons: cleanArray(value.comparisons, 50),
    recommendations: cleanArray(value.recommendations, 100),
    latestAssessment: value.latestAssessment && typeof value.latestAssessment === "object" ? value.latestAssessment : null,
    updatedAt: String(value.updatedAt || "")
  };
}
function cleanArray(value, max) { return Array.isArray(value) ? value.filter(item => item && typeof item === "object").slice(0, max) : []; }

function waitForScaleSession() {
  if (window.ScholynVerifiedSession?.uid) return Promise.resolve(window.ScholynVerifiedSession);
  return new Promise(resolve => {
    let done = false;
    const finish = session => { if (done) return; done = true; clearTimeout(timer); window.removeEventListener("scholyn-auth-ready", ready); resolve(session || null); };
    const ready = event => finish(event?.detail?.session || window.ScholynVerifiedSession || null);
    const timer = setTimeout(() => finish(window.ScholynVerifiedSession || null), 12000);
    window.addEventListener("scholyn-auth-ready", ready, { once: true });
  });
}
function waitForScaleBackend() {
  if (window.ScholynFirebase) return Promise.resolve(window.ScholynFirebase);
  return new Promise(resolve => { const timer = setTimeout(() => resolve(window.ScholynFirebase || null), 10000); window.addEventListener("scholyn-firebase-ready", () => { clearTimeout(timer); resolve(window.ScholynFirebase || null); }, { once: true }); });
}
function trackScaleEvent(eventName, pageCategory) { window.ScholynAnalytics?.track?.(eventName, pageCategory); }
function normalizeRole(value) { const role = String(value || "").trim().toLowerCase(); return role === "school-counselor" || role === "schoolcounselor" ? "counselor" : role; }
function scaleId(prefix) { return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`; }
function escScale(value) { return String(value ?? "").replace(/[&<>"']/g, char => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;" }[char])); }

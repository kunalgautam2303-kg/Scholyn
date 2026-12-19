const FIREBASE_SDK_VERSION = "12.15.0";
const YEAR_MS = 365 * 24 * 60 * 60 * 1000;

window.addEventListener("DOMContentLoaded", initializeSchoolApprovals);

async function initializeSchoolApprovals() {
  const root = document.getElementById("schoolApprovalsApp");
  const counselorRoot = document.getElementById("counselorApprovalsApp");
  if (!root || !counselorRoot) return;
  counselorRoot.textContent = "Checking administrator access…";
  root.innerHTML = `<p class="suite-note">Loading school subscriptions...</p>`;
  try {
    const [appModule, authModule, firestoreModule] = await Promise.all([
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-app.js`),
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-auth.js`),
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-firestore.js`)
    ]);
    const app = appModule.getApps()[0];
    if (!app) throw new Error("Firebase is not ready.");
    const auth = authModule.getAuth(app);
    if (typeof auth.authStateReady === "function") await auth.authStateReady();
    if (!auth.currentUser) throw new Error("Admin login is required.");
    const token = await auth.currentUser.getIdTokenResult(true);
    if (token.claims.admin !== true) throw new Error("This account does not have the Scholyn admin claim.");
    const db = firestoreModule.getFirestore(app);
    const context = { db, firestoreModule };
    await Promise.all([renderQueue(root, context), renderCounselors(counselorRoot, context)]);
  }
  catch (error) {
    counselorRoot.textContent = "The approval queue is not available. Sign in with an authorised Scholyn administrator account.";
    root.innerHTML = `<article class="suite-card"><h2>School subscriptions unavailable</h2><p>${escapeHtml(error.message || "Could not load the school queue.")}</p></article>`;
  }
}

async function renderCounselors(root, { db, firestoreModule }) {
  const { collection, getDocs, query, where } = firestoreModule;
  const result = await getDocs(query(collection(db, "schoolMemberships"), where("memberRole", "in", ["counselor", "student"])));
  const requests = result.docs.map(doc => ({ ...doc.data(), id: doc.id }))
    .filter(item => item.status !== "revoked" && item.status !== "rejected");
  if (!requests.length) {
    root.textContent = "No open student or counsellor requests.";
    return;
  }
  root.innerHTML = `<p role="status" data-counselor-status></p><div class="suite-grid">${requests.map(item => `
    <article class="suite-card">
      <h3>${escapeHtml(item.memberName || "Applicant")}</h3>
      <p>${escapeHtml(item.memberEmail)} · ${escapeHtml(item.schoolName)} (${escapeHtml(item.schoolCode)})</p>
      <p>${item.memberRole === "student" ? "Student" : "Counsellor"} · ${escapeHtml(String(item.status).replaceAll("_", " "))}</p>
      ${item.status === "approved"
        ? `<button type="button" class="suite-btn secondary" data-decision="revoke" data-member="${escapeHtml(item.id)}">Revoke access</button>`
        : `<button type="button" class="suite-btn" data-decision="approve" data-member="${escapeHtml(item.id)}">Approve access</button>
           <button type="button" class="suite-btn secondary" data-decision="reject" data-member="${escapeHtml(item.id)}">Reject request</button>`}
    </article>`).join("")}</div>`;
  const buttons = [...root.querySelectorAll("[data-decision]")];
  for (const button of buttons) button.addEventListener("click", async () => {
    buttons.forEach(item => { item.disabled = true; });
    const status = root.querySelector("[data-counselor-status]");
    status.textContent = "Saving decision…";
    try {
      if (!window.ScholynFirebase?.reviewSchoolMembership) throw new Error("The secure service is unavailable. Reload and try again.");
      await window.ScholynFirebase.reviewSchoolMembership({ memberUid: button.dataset.member, decision: button.dataset.decision });
      await renderCounselors(root, { db, firestoreModule });
    } catch (error) {
      status.textContent = error.message || "Could not save your decision.";
      buttons.forEach(item => { item.disabled = false; });
    }
  });
}

async function renderQueue(root, context) {
  const { db, firestoreModule } = context;
  const snapshot = await firestoreModule.getDocs(firestoreModule.collection(db, "schoolCodes"));
  const schools = snapshot.docs.map(item => ({ id: item.id, ...item.data() }))
    .sort((a, b) => String(a.schoolName || "").localeCompare(String(b.schoolName || "")));

  if (!schools.length) {
    root.innerHTML = `<article class="suite-card"><h2>No school registrations</h2><p>New school registrations will appear here.</p></article>`;
    return;
  }

  root.innerHTML = `<div class="suite-grid">${schools.map(renderSchool).join("")}</div>`;

  root.querySelectorAll("[data-school-action]").forEach(button => {
    button.addEventListener("click", async () => {
      const card = button.closest("[data-school-code]");
      const school = schools.find(item => item.id === card?.dataset.schoolCode);
      if (!school) return;
      const action = button.dataset.schoolAction;
      const studentSeatLimit = Number(card.querySelector("[data-student-seat-limit]")?.value || school.studentSeatLimit || 0);
      const counselorSeatLimit = Number(card.querySelector("[data-counselor-seat-limit]")?.value || school.counselorSeatLimit || 0);
      button.disabled = true;
      try {
        await setSchoolState(context, school, action, { studentSeatLimit, counselorSeatLimit });
        await renderQueue(root, context);
      }
      catch (error) {
        alert(error.message || "Could not update this school.");
        button.disabled = false;
      }
    });
  });
}

function renderSchool(school) {
  const approved = school.approvalStatus === "approved" && school.active === true;
  const subscriptionActive = isSubscriptionActive(school);
  const expiry = formatDate(school.subscriptionEndsAt);
  const studentUsed = Number(school.studentSeatsUsed || 0);
  const counselorUsed = Number(school.counselorSeatsUsed || 0);
  const studentLimit = Number(school.studentSeatLimit || 0);
  const counselorLimit = Number(school.counselorSeatLimit || 0);

  return `<article class="suite-card" data-school-code="${escapeHtml(school.id)}">
    <span class="suite-badge">${escapeHtml(String(school.approvalStatus || "pending_approval").replaceAll("_", " "))}</span>
    <h3>${escapeHtml(school.schoolName || "School")}</h3>
    <p>
      <strong>School Code:</strong> ${escapeHtml(school.code || school.id)}<br>
      <strong>Subscription:</strong> ${escapeHtml(school.subscriptionStatus || "inactive")}<br>
      <strong>Valid Until:</strong> ${escapeHtml(expiry || "Not active")}<br>
      <strong>Students:</strong> ${studentUsed} / ${studentLimit}<br>
      <strong>Counselors:</strong> ${counselorUsed} / ${counselorLimit}
    </p>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px">
      <label style="display:grid;gap:6px;font-size:12px;font-weight:700">Student seats
        <input data-student-seat-limit type="number" min="${studentUsed}" step="1" value="${Math.max(studentLimit, studentUsed)}" style="padding:10px;border:1px solid #cbd5e1;border-radius:10px">
      </label>
      <label style="display:grid;gap:6px;font-size:12px;font-weight:700">Counselor seats
        <input data-counselor-seat-limit type="number" min="${counselorUsed}" step="1" value="${Math.max(counselorLimit, counselorUsed)}" style="padding:10px;border:1px solid #cbd5e1;border-radius:10px">
      </label>
    </div>

    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px">
      ${school.approvalStatus !== "approved" ? `<button class="suite-btn" data-school-action="approve_identity" type="button">Approve School Identity</button>` : ""}
      ${approved && !subscriptionActive ? `<button class="suite-btn" data-school-action="activate_subscription" type="button">Activate 1-Year Subscription</button>` : ""}
      ${approved && subscriptionActive ? `<button class="suite-btn" data-school-action="renew_subscription" type="button">Renew +1 Year</button>` : ""}
      ${approved && school.subscriptionStatus !== "suspended" ? `<button class="suite-btn secondary" data-school-action="suspend_subscription" type="button">Suspend Subscription</button>` : ""}
      ${school.approvalStatus !== "suspended" ? `<button class="suite-btn secondary" data-school-action="suspend_school" type="button">Suspend School</button>` : ""}
    </div>
  </article>`;
}

async function setSchoolState(context, school, action, limits) {
  const { db, firestoreModule } = context;
  const schoolRef = firestoreModule.doc(db, "schoolCodes", school.id);
  const batch = firestoreModule.writeBatch(db);
  const now = new Date();

  const studentUsed = Number(school.studentSeatsUsed || 0);
  const counselorUsed = Number(school.counselorSeatsUsed || 0);
  const studentSeatLimit = validateSeatLimit(limits.studentSeatLimit, studentUsed, "student");
  const counselorSeatLimit = validateSeatLimit(limits.counselorSeatLimit, counselorUsed, "counselor");

  if (action === "approve_identity") {
    batch.update(schoolRef, {
      active: true,
      approvalStatus: "approved",
      subscriptionStatus: ["inactive", "trial", "active", "past_due", "expired", "suspended"].includes(school.subscriptionStatus) ? school.subscriptionStatus : "inactive",
      studentSeatLimit,
      counselorSeatLimit,
      studentSeatsUsed: studentUsed,
      counselorSeatsUsed: counselorUsed,
      lastSeatMutationMemberUid: school.lastSeatMutationMemberUid || "",
      updatedAt: firestoreModule.serverTimestamp()
    });
    setSchoolProfileState(batch, firestoreModule, db, school, {
      approvalStatus: "approved",
      accountStatus: "active",
      schoolCode: school.code || school.id,
      subscriptionStatus: school.subscriptionStatus || "inactive"
    });
  }
  else if (action === "activate_subscription") {
    if (school.approvalStatus !== "approved") throw new Error("Approve the school identity before activating a subscription.");
    const endsAt = new Date(now.getTime() + YEAR_MS);
    batch.update(schoolRef, {
      active: true,
      approvalStatus: "approved",
      subscriptionStatus: "active",
      subscriptionStartsAt: firestoreModule.Timestamp.fromDate(now),
      subscriptionEndsAt: firestoreModule.Timestamp.fromDate(endsAt),
      studentSeatLimit,
      counselorSeatLimit,
      studentSeatsUsed: studentUsed,
      counselorSeatsUsed: counselorUsed,
      lastSeatMutationMemberUid: school.lastSeatMutationMemberUid || "",
      updatedAt: firestoreModule.serverTimestamp()
    });
    setSchoolProfileState(batch, firestoreModule, db, school, {
      approvalStatus: "approved",
      accountStatus: "active",
      schoolCode: school.code || school.id,
      subscriptionStatus: "active"
    });
  }
  else if (action === "renew_subscription") {
    if (school.approvalStatus !== "approved") throw new Error("The school identity must be approved.");
    const currentEnd = toDate(school.subscriptionEndsAt);
    const base = currentEnd && currentEnd > now ? currentEnd : now;
    const endsAt = new Date(base.getTime() + YEAR_MS);
    batch.update(schoolRef, {
      active: true,
      subscriptionStatus: "active",
      subscriptionStartsAt: school.subscriptionStartsAt || firestoreModule.Timestamp.fromDate(now),
      subscriptionEndsAt: firestoreModule.Timestamp.fromDate(endsAt),
      studentSeatLimit,
      counselorSeatLimit,
      studentSeatsUsed: studentUsed,
      counselorSeatsUsed: counselorUsed,
      lastSeatMutationMemberUid: school.lastSeatMutationMemberUid || "",
      updatedAt: firestoreModule.serverTimestamp()
    });
    setSchoolProfileState(batch, firestoreModule, db, school, {
      accountStatus: "active",
      subscriptionStatus: "active"
    });
  }
  else if (action === "suspend_subscription") {
    batch.update(schoolRef, {
      subscriptionStatus: "suspended",
      studentSeatLimit: Math.max(studentSeatLimit, studentUsed),
      counselorSeatLimit: Math.max(counselorSeatLimit, counselorUsed),
      studentSeatsUsed: studentUsed,
      counselorSeatsUsed: counselorUsed,
      lastSeatMutationMemberUid: school.lastSeatMutationMemberUid || "",
      updatedAt: firestoreModule.serverTimestamp()
    });
    setSchoolProfileState(batch, firestoreModule, db, school, { subscriptionStatus: "suspended" });
  }
  else if (action === "suspend_school") {
    batch.update(schoolRef, {
      active: false,
      approvalStatus: "suspended",
      subscriptionStatus: "suspended",
      studentSeatLimit: Math.max(studentSeatLimit, studentUsed),
      counselorSeatLimit: Math.max(counselorSeatLimit, counselorUsed),
      studentSeatsUsed: studentUsed,
      counselorSeatsUsed: counselorUsed,
      lastSeatMutationMemberUid: school.lastSeatMutationMemberUid || "",
      updatedAt: firestoreModule.serverTimestamp()
    });
    setSchoolProfileState(batch, firestoreModule, db, school, {
      approvalStatus: "suspended",
      accountStatus: "suspended",
      subscriptionStatus: "suspended"
    });
  }
  else {
    throw new Error("Unsupported school action.");
  }

  await batch.commit();
}

function setSchoolProfileState(batch, firestoreModule, db, school, values) {
  for (const collectionName of ["users", "schoolProfiles"]) {
    batch.set(firestoreModule.doc(db, collectionName, school.schoolUid), {
      ...values,
      updatedAt: firestoreModule.serverTimestamp()
    }, { merge: true });
  }
}

function validateSeatLimit(value, used, label) {
  if (!Number.isInteger(value) || value < 0) throw new Error(`Enter a valid ${label} seat limit.`);
  if (value < used) throw new Error(`The ${label} seat limit cannot be lower than the ${used} seats already in use.`);
  return value;
}

function isSubscriptionActive(school) {
  if (!["active", "trial"].includes(String(school.subscriptionStatus || ""))) return false;
  const end = toDate(school.subscriptionEndsAt);
  return Boolean(end && end > new Date());
}

function toDate(value) {
  if (!value) return null;
  if (typeof value.toDate === "function") return value.toDate();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatDate(value) {
  const date = toDate(value);
  if (!date) return "";
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char]));
}

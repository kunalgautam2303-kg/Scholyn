const FIREBASE_SDK_VERSION = "12.15.0";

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
    root.innerHTML = `<article class="suite-card"><h2>No school registrations</h2><p>New school registrations will appear here for approval.</p></article>`;
    return;
  }

  root.innerHTML = `<div class="suite-grid">${schools.map(renderSchool).join("")}</div>`;
  root.querySelectorAll("[data-school-action]").forEach(button => {
    button.addEventListener("click", async () => {
      const card = button.closest("[data-school-code]");
      const school = schools.find(item => item.id === card?.dataset.schoolCode);
      if (!school) return;
      const action = button.dataset.schoolAction;
      button.disabled = true;
      try {
        await setSchoolState(context, school, action);
        await renderQueue(root, context);
      }
      catch (error) {
        alert(error.message || "Could not update school approval.");
        button.disabled = false;
      }
    });
  });
}

function renderSchool(school) {
  const status = school.approvalStatus || "pending_approval";
  const pending = status === "pending_approval";
  const approved = status === "approved" && school.active === true;
  return `<article class="suite-card" data-school-code="${escapeHtml(school.id)}">
    <span class="suite-badge">${escapeHtml(status.replaceAll("_", " "))}</span>
    <h3>${escapeHtml(school.schoolName || "School")}</h3>
    <p><strong>School Code:</strong> ${escapeHtml(school.code || school.id)}<br><strong>School UID:</strong> ${escapeHtml(school.schoolUid || "-")}</p>
    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px">
      ${pending || !approved ? `<button class="suite-btn" data-school-action="approve" type="button">Approve & Activate</button>` : ""}
      ${approved ? `<button class="suite-btn" data-school-action="suspend" type="button">Suspend</button>` : ""}
    </div>
  </article>`;
}

async function setSchoolState(context, school, action) {
  const { db, firestoreModule } = context;
  if (!["approve", "suspend"].includes(action)) throw new Error("Unsupported school action.");
  const approved = action === "approve";
  const status = approved ? "approved" : "suspended";
  const accountStatus = approved ? "active" : "suspended";
  const batch = firestoreModule.writeBatch(db);
  batch.update(firestoreModule.doc(db, "schoolCodes", school.id), {
    active: approved,
    approvalStatus: status,
    updatedAt: firestoreModule.serverTimestamp()
  });
  for (const collectionName of ["users", "schoolProfiles"]) {
    batch.set(firestoreModule.doc(db, collectionName, school.schoolUid), {
      approvalStatus: status,
      accountStatus,
      schoolCode: school.code || school.id,
      updatedAt: firestoreModule.serverTimestamp()
    }, { merge: true });
  }
  await batch.commit();
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char]));
}

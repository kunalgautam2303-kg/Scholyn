const FIREBASE_SDK_VERSION = "12.15.0";

window.addEventListener("DOMContentLoaded", initializeSchoolApprovals);

async function initializeSchoolApprovals() {
  const root = document.getElementById("schoolApprovalsApp");
  if (!root) return;
  root.innerHTML = `<p class="suite-note">Loading pending school registrations...</p>`;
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
    await renderQueue(root, { db, firestoreModule });
  }
  catch (error) {
    root.innerHTML = `<article class="suite-card"><h2>School approvals unavailable</h2><p>${escapeHtml(error.message || "Could not load approval queue.")}</p></article>`;
  }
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

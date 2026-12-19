const WORKSPACE_FIREBASE_VERSION = "12.15.0";
const COUNSELING_CASE_COLLECTION = "counselingCases";
const workspaceState = {
  session: null,
  role: "",
  students: [],
  school: null,
  cases: new Map(),
  requests: [],
  db: null,
  firestore: null,
  activeStudentId: ""
};

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initCounselorWorkspace, { once: true });
} else {
  initCounselorWorkspace();
}

async function initCounselorWorkspace() {
  const root = document.getElementById("counselorWorkspaceStudentArea");
  if (!root) return;

  try {
    const session = await waitForVerifiedWorkspaceSession();
    if (!session?.uid) throw new Error("Your secure Scholyn session is not available.");

    const role = normalizeWorkspaceRole(session.role);
    workspaceState.session = session;
    workspaceState.role = role;

    if (role === "student") {
      configureLearningOnlyAccess(session);
      configureCounselorOperationsAccess(false);
      return;
    }

    if (!["counselor", "school", "admin"].includes(role)) return;

    workspaceState.school = schoolFromSession(session);
    renderWorkspaceIdentity();
    bindWorkspaceStudentFilters();
    bindCopySchoolCode();
    bindStudent360Close();

    if (role === "admin" && !workspaceState.school?.schoolUid) {
      configureCounselorOperationsAccess(false);
      renderWorkspaceStudentsMessage("Admin access is active. Open a specific school account to view that school's linked students.");
      return;
    }

    if (!workspaceState.school?.schoolUid) {
      configureCounselorOperationsAccess(false);
      renderWorkspaceStudentsMessage("This counselor account is not linked to an approved Scholyn school yet. Verify the school code from your dashboard first.");
      return;
    }

    await initializeWorkspaceFirestore();
    workspaceState.students = await loadLinkedSchoolStudents(workspaceState.school.schoolUid);

    const canOperateCases = role === "counselor" || role === "admin";
    configureCounselorOperationsAccess(canOperateCases);
    if (canOperateCases) {
      const [cases, requests] = await Promise.all([
        loadCounselingCases(workspaceState.school.schoolUid),
        loadCounselorRequests(session.uid)
      ]);
      workspaceState.cases = new Map(cases.map(item => [item.studentUid || item.id, item]));
      workspaceState.requests = requests;
      renderWorkspaceRequests();
      renderWorkspaceFollowups();
      renderWorkspaceOverview();
    }

    renderWorkspaceStudents();
  } catch (error) {
    console.error("Career Counselor Workspace could not load", error);
    renderWorkspaceStudentsMessage(error?.message || "The counselor workspace could not be loaded right now.", true);
    renderOperationsMessage(error?.message || "Counselor operations are temporarily unavailable.", true);
  }
}

function configureLearningOnlyAccess(session) {
  const profile = session.profile || {};
  const linkedStudents = document.getElementById("linkedStudents");
  if (linkedStudents) linkedStudents.hidden = true;
  document.querySelectorAll("[data-staff-only]").forEach(element => { element.hidden = true; });

  setWorkspaceText("workspaceHeroBadge", "Career counselor learning access");
  setWorkspaceText("workspaceHeroCopy", "Explore Scholyn's career counselor learning modules, including career coaching, counseling process, STEM and non-STEM pathways, psychometrics, student guidance, study abroad, profile building and parent conversations. School-linked student records remain available only to verified counselor, school and admin accounts.");
  setWorkspaceText("workspacePanelTitle", "Learning Snapshot");
  setWorkspaceText("workspaceRoleLabel", "Student learning access");
  setWorkspaceText("workspaceCounselorName", session.displayName || profile.name || profile.displayName || "Student");
  setWorkspaceText("workspaceSchoolName", profile.associatedSchoolName || profile.schoolName || "Scholyn student account");
}

function configureCounselorOperationsAccess(enabled) {
  document.querySelectorAll("[data-counselor-ops]").forEach(element => { element.hidden = !enabled; });
}

function waitForVerifiedWorkspaceSession() {
  if (window.ScholynVerifiedSession !== undefined) return Promise.resolve(window.ScholynVerifiedSession);
  return new Promise(resolve => {
    let settled = false;
    const finish = session => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      window.removeEventListener("scholyn-auth-ready", onReady);
      resolve(session || window.ScholynVerifiedSession || null);
    };
    const onReady = event => finish(event?.detail?.session || null);
    const timeout = setTimeout(() => finish(window.ScholynVerifiedSession || null), 9000);
    window.addEventListener("scholyn-auth-ready", onReady, { once: true });
  });
}

function schoolFromSession(session) {
  const role = normalizeWorkspaceRole(session.role);
  const profile = session.profile || {};
  if (role === "school") {
    return {
      schoolUid: session.uid,
      schoolCode: profile.schoolCode || "",
      schoolName: profile.schoolName || profile.displayName || session.displayName || "School"
    };
  }
  if (role === "counselor") {
    return {
      schoolUid: profile.schoolUid || "",
      schoolCode: profile.schoolCode || "",
      schoolName: profile.associatedSchoolName || profile.schoolName || "Linked School"
    };
  }
  return {
    schoolUid: profile.schoolUid || "",
    schoolCode: profile.schoolCode || "",
    schoolName: profile.associatedSchoolName || profile.schoolName || "Admin"
  };
}

async function initializeWorkspaceFirestore() {
  if (workspaceState.db && workspaceState.firestore) return;
  const [appModule, firestoreModule] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${WORKSPACE_FIREBASE_VERSION}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${WORKSPACE_FIREBASE_VERSION}/firebase-firestore.js`)
  ]);

  let app = appModule.getApps()[0] || null;
  if (!app) {
    await new Promise(resolve => {
      const timeout = setTimeout(resolve, 5000);
      window.addEventListener("scholyn-firebase-ready", () => { clearTimeout(timeout); resolve(); }, { once: true });
    });
    app = appModule.getApps()[0] || null;
  }
  if (!app) throw new Error("Scholyn's secure counselor data service is temporarily unavailable.");
  workspaceState.firestore = firestoreModule;
  workspaceState.db = firestoreModule.getFirestore(app);
}

async function loadLinkedSchoolStudents(schoolUid) {
  const f = workspaceState.firestore;
  const studentQuery = f.query(
    f.collection(workspaceState.db, "studentProfiles"),
    f.where("schoolUid", "==", schoolUid)
  );
  const snapshot = await f.getDocs(studentQuery);
  return snapshot.docs
    .map(document => ({ id: document.id, ...normalizeFirestoreWorkspaceData(document.data()) }))
    .filter(student => student.role === "student")
    .sort((a, b) => String(a.displayName || a.name || "").localeCompare(String(b.displayName || b.name || "")));
}

async function loadCounselingCases(schoolUid) {
  const f = workspaceState.firestore;
  const caseQuery = f.query(
    f.collection(workspaceState.db, COUNSELING_CASE_COLLECTION),
    f.where("schoolUid", "==", schoolUid)
  );
  const snapshot = await f.getDocs(caseQuery);
  return snapshot.docs.map(document => ({ id: document.id, ...normalizeFirestoreWorkspaceData(document.data()) }));
}

async function loadCounselorRequests(counselorUid) {
  const f = workspaceState.firestore;
  const requestQuery = f.query(
    f.collection(workspaceState.db, "counselorRequests"),
    f.where("counselorId", "==", counselorUid)
  );
  const snapshot = await f.getDocs(requestQuery);
  return snapshot.docs
    .map(document => ({ id: document.id, ...normalizeFirestoreWorkspaceData(document.data()) }))
    .sort((a, b) => String(b.localCreatedAt || b.createdAt || "").localeCompare(String(a.localCreatedAt || a.createdAt || "")));
}

function renderWorkspaceIdentity() {
  const session = workspaceState.session || {};
  const school = workspaceState.school || {};
  const profile = session.profile || {};
  setWorkspaceText("workspaceCounselorName", session.displayName || profile.name || profile.displayName || "School Counselor");
  setWorkspaceText("workspaceSchoolName", school.schoolName || "School not linked");
  setWorkspaceText("workspaceSchoolCode", school.schoolCode || "Not available");
  const role = normalizeWorkspaceRole(session.role);
  setWorkspaceText("workspaceRoleLabel", role === "school" ? "School account" : role === "admin" ? "Administrator" : "Verified school counselor");
}

function bindWorkspaceStudentFilters() {
  const search = document.getElementById("workspaceStudentSearch");
  const classFilter = document.getElementById("workspaceClassFilter");
  const caseFilter = document.getElementById("workspaceCaseFilter");
  [search, classFilter, caseFilter].forEach(control => control?.addEventListener("input", renderWorkspaceStudents));
}

function bindCopySchoolCode() {
  const button = document.getElementById("copyWorkspaceSchoolCode");
  if (!button) return;
  button.addEventListener("click", async () => {
    const code = workspaceState.school?.schoolCode || "";
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      const old = button.textContent;
      button.textContent = "Copied";
      setTimeout(() => { button.textContent = old; }, 1400);
    } catch {
      button.textContent = code;
    }
  });
}

function bindStudent360Close() {
  document.getElementById("closeStudent360")?.addEventListener("click", () => {
    workspaceState.activeStudentId = "";
    const panel = document.getElementById("student360Panel");
    if (panel) panel.hidden = true;
    document.getElementById("linkedStudents")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

function renderWorkspaceOverview() {
  const cases = Array.from(workspaceState.cases.values());
  const today = isoDate(new Date());
  const activeCases = cases.filter(item => !["Completed", "Closed"].includes(item.status || ""));
  const openRequests = workspaceState.requests.filter(item => !["Completed", "Declined", "Cancelled"].includes(item.status || "Requested"));
  const dueFollowups = cases.filter(item => item.nextFollowUpAt && item.nextFollowUpAt <= today && !["Completed", "Closed"].includes(item.status || ""));
  setWorkspaceText("workspaceActiveCaseCount", activeCases.length);
  setWorkspaceText("workspaceOpenRequestCount", openRequests.length);
  setWorkspaceText("workspaceDueFollowupCount", dueFollowups.length);
}

function renderWorkspaceStudents() {
  const grid = document.getElementById("workspaceStudentGrid");
  if (!grid) return;
  const query = normalizeWorkspaceText(document.getElementById("workspaceStudentSearch")?.value || "");
  const selectedClass = document.getElementById("workspaceClassFilter")?.value || "";
  const selectedCase = document.getElementById("workspaceCaseFilter")?.value || "";
  const filtered = workspaceState.students.filter(student => {
    const haystack = normalizeWorkspaceText([
      student.displayName, student.name, student.email, student.mobile,
      student.classLevel, student.studentClass, student.stream, student.subjects
    ].join(" "));
    const studentClass = student.classLevel || student.studentClass || "";
    const caseStatus = getStudentCaseStatus(student.id);
    return (!query || haystack.includes(query))
      && (!selectedClass || studentClass === selectedClass)
      && (!selectedCase || caseStatus === selectedCase);
  });

  populateWorkspaceClassFilter();
  setWorkspaceText("workspaceStudentCount", workspaceState.students.length);
  setWorkspaceText("workspaceVisibleStudentCount", filtered.length);

  if (!filtered.length) {
    grid.innerHTML = `<div class="workspace-empty">${workspaceState.students.length ? "No linked student matches this filter." : "No students are linked to this school code yet. As soon as a student verifies this school code, the profile will appear here automatically."}</div>`;
    return;
  }

  grid.innerHTML = filtered.map(student => {
    const name = student.displayName || student.name || student.fullname || "Student";
    const studentClass = student.classLevel || student.studentClass || "Class not provided";
    const stream = student.stream || "Stream not provided";
    const status = student.accountStatus === "active" && student.mobileVerified === true ? "Active" : "Verification pending";
    const caseData = workspaceState.cases.get(student.id);
    const caseStatus = getStudentCaseStatus(student.id);
    const followup = caseData?.nextFollowUpAt || "Not scheduled";
    const canOperate = workspaceState.role === "counselor" || workspaceState.role === "admin";
    return `<article class="workspace-student-card">
      <div class="workspace-student-head"><div><span class="workspace-student-class">${escapeWorkspaceHTML(studentClass)}</span><h3>${escapeWorkspaceHTML(name)}</h3><p>${escapeWorkspaceHTML(stream)}</p></div><span class="workspace-status ${status === "Active" ? "is-active" : "is-pending"}">${escapeWorkspaceHTML(status)}</span></div>
      <div class="workspace-student-details">
        <div><span>Subjects</span><strong>${escapeWorkspaceHTML(student.subjects || "Not provided")}</strong></div>
        <div><span>Case</span><strong>${escapeWorkspaceHTML(caseStatus)}</strong></div>
        <div><span>Next Follow-up</span><strong>${escapeWorkspaceHTML(followup)}</strong></div>
        <div><span>School Link</span><strong>${escapeWorkspaceHTML(student.schoolLinkStatus === "verified" ? "Verified" : "Pending")}</strong></div>
      </div>
      ${canOperate ? `<button type="button" class="workspace-open-student" data-student-id="${escapeWorkspaceHTML(student.id)}"><i class="bi bi-person-vcard"></i> Open Student 360</button>` : ""}
    </article>`;
  }).join("");

  grid.querySelectorAll("[data-student-id]").forEach(button => {
    button.addEventListener("click", () => openStudent360(button.dataset.studentId));
  });
}

function getStudentCaseStatus(studentId) {
  const item = workspaceState.cases.get(studentId);
  if (!item) return "Not started";
  if (item.nextFollowUpAt && item.nextFollowUpAt <= isoDate(new Date()) && !["Completed", "Closed"].includes(item.status || "")) return "Follow-up due";
  return item.status || "Active";
}

function populateWorkspaceClassFilter() {
  const select = document.getElementById("workspaceClassFilter");
  if (!select || select.dataset.ready === "true") return;
  const current = select.value;
  const classes = Array.from(new Set(workspaceState.students.map(student => student.classLevel || student.studentClass).filter(Boolean))).sort();
  select.innerHTML = '<option value="">All classes</option>' + classes.map(value => `<option value="${escapeWorkspaceHTML(value)}">${escapeWorkspaceHTML(value)}</option>`).join("");
  select.value = current;
  select.dataset.ready = "true";
}

function renderWorkspaceRequests() {
  const grid = document.getElementById("workspaceRequestGrid");
  if (!grid) return;
  if (!workspaceState.requests.length) {
    grid.innerHTML = '<div class="workspace-empty">No student requests are assigned to you yet.</div>';
    renderWorkspaceOverview();
    return;
  }
  grid.innerHTML = workspaceState.requests.map(item => {
    const student = workspaceState.students.find(candidate => candidate.id === item.ownerUid);
    const status = item.status || "Requested";
    return `<article class="workspace-request-card">
      <div class="workspace-request-head"><div><span>${escapeWorkspaceHTML(formatRequestType(item.actionType))}</span><h3>${escapeWorkspaceHTML(item.studentName || student?.displayName || "Student")}</h3></div><span class="workspace-status ${status === "Completed" ? "is-active" : "is-pending"}">${escapeWorkspaceHTML(status)}</span></div>
      <p>${escapeWorkspaceHTML(item.message || "No message added.")}</p>
      <div class="workspace-request-meta"><span><strong>Preferred:</strong> ${escapeWorkspaceHTML(item.preferredSlot || "Not specified")}</span><span><strong>Contact:</strong> ${escapeWorkspaceHTML(item.studentContact || "In-app")}</span></div>
      <div class="workspace-request-actions">
        ${student ? `<button type="button" data-open-request-student="${escapeWorkspaceHTML(student.id)}">Student 360</button>` : ""}
        ${!["Completed", "Declined", "Cancelled"].includes(status) ? `<button type="button" data-request-action="Accepted" data-request-id="${escapeWorkspaceHTML(item.id)}">Accept</button><button type="button" data-request-action="Rescheduled" data-request-id="${escapeWorkspaceHTML(item.id)}">Reschedule</button><button type="button" data-request-action="Completed" data-request-id="${escapeWorkspaceHTML(item.id)}">Complete</button>` : ""}
      </div>
    </article>`;
  }).join("");

  grid.querySelectorAll("[data-open-request-student]").forEach(button => button.addEventListener("click", () => openStudent360(button.dataset.openRequestStudent)));
  grid.querySelectorAll("[data-request-action]").forEach(button => button.addEventListener("click", () => handleRequestAction(button.dataset.requestId, button.dataset.requestAction)));
  renderWorkspaceOverview();
}

async function handleRequestAction(requestId, status) {
  const item = workspaceState.requests.find(request => request.id === requestId);
  if (!item) return;
  let preferredSlot = item.preferredSlot || "";
  if (status === "Rescheduled") {
    const next = window.prompt("Enter the revised date/time or slot", preferredSlot);
    if (next === null) return;
    preferredSlot = next.trim();
  }
  try {
    const f = workspaceState.firestore;
    await f.updateDoc(f.doc(workspaceState.db, "counselorRequests", requestId), {
      status,
      preferredSlot,
      counselorUpdatedAt: f.serverTimestamp(),
      counselorUpdatedAtLocal: new Date().toISOString()
    });
    item.status = status;
    item.preferredSlot = preferredSlot;
    renderWorkspaceRequests();
  } catch (error) {
    console.error("Could not update counselor request", error);
    window.alert(error?.message || "Could not update this request.");
  }
}

function renderWorkspaceFollowups() {
  const grid = document.getElementById("workspaceFollowupGrid");
  if (!grid) return;
  const items = [];
  for (const [studentId, caseData] of workspaceState.cases.entries()) {
    const student = workspaceState.students.find(item => item.id === studentId);
    const studentName = student?.displayName || student?.name || caseData.studentName || "Student";
    if (caseData.nextFollowUpAt && !["Completed", "Closed"].includes(caseData.status || "")) {
      items.push({ studentId, studentName, date: caseData.nextFollowUpAt, type: "Follow-up", title: caseData.summary || "Counselling follow-up" });
    }
    (caseData.tasks || []).filter(task => task.status !== "Done" && task.dueDate).forEach(task => {
      items.push({ studentId, studentName, date: task.dueDate, type: "Task", title: task.title || "Action item" });
    });
  }
  items.sort((a, b) => String(a.date).localeCompare(String(b.date)));
  if (!items.length) {
    grid.innerHTML = '<div class="workspace-empty">No follow-ups or dated action items are currently pending.</div>';
    renderWorkspaceOverview();
    return;
  }
  const today = isoDate(new Date());
  grid.innerHTML = items.slice(0, 20).map(item => `<button type="button" class="workspace-followup-card ${item.date <= today ? "is-due" : ""}" data-followup-student="${escapeWorkspaceHTML(item.studentId)}"><span>${escapeWorkspaceHTML(item.type)}</span><strong>${escapeWorkspaceHTML(item.studentName)}</strong><p>${escapeWorkspaceHTML(item.title)}</p><time>${escapeWorkspaceHTML(item.date)}</time></button>`).join("");
  grid.querySelectorAll("[data-followup-student]").forEach(button => button.addEventListener("click", () => openStudent360(button.dataset.followupStudent)));
  renderWorkspaceOverview();
}

function openStudent360(studentId) {
  if (!["counselor", "admin"].includes(workspaceState.role)) return;
  const student = workspaceState.students.find(item => item.id === studentId);
  if (!student) return;
  workspaceState.activeStudentId = studentId;
  const panel = document.getElementById("student360Panel");
  if (panel) panel.hidden = false;
  const name = student.displayName || student.name || student.fullname || "Student";
  setWorkspaceText("student360Name", name);
  setWorkspaceText("student360Meta", `${student.classLevel || student.studentClass || "Class not provided"} · ${student.stream || "Stream not provided"} · ${workspaceState.school?.schoolName || "Linked school"}`);
  renderStudent360(student);
  panel?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderStudent360(student) {
  const target = document.getElementById("student360Content");
  if (!target) return;
  const caseData = normalizeCase(workspaceState.cases.get(student.id), student);
  const returnUrl = encodeURIComponent(location.href.split("#")[0] + "#student360Panel");
  const studentParam = encodeURIComponent(student.id);
  target.innerHTML = `
    <article class="student360-card student360-profile"><div class="student360-card-head"><div><span>Student Profile</span><h3>Academic & Contact Snapshot</h3></div></div><div class="student360-facts">
      ${fact("Class", student.classLevel || student.studentClass || "Not provided")}${fact("Stream", student.stream || "Not provided")}${fact("Subjects", student.subjects || "Not provided")}${fact("Email", student.email || "Not provided")}${fact("Mobile", student.mobile || "Not provided")}${fact("School link", student.schoolLinkStatus === "verified" ? "Verified" : "Pending")}
    </div><div class="student360-quicklinks"><a href="../assessment/index.html?student=${studentParam}&return=${returnUrl}">Assessment</a><a href="../careers/index.html?student=${studentParam}&return=${returnUrl}">Career Library</a><a href="../universities/index.html?student=${studentParam}&return=${returnUrl}">College Library</a><a href="../careers/exams.html?student=${studentParam}&return=${returnUrl}">Exam Library</a><a href="../study-abroad/?student=${studentParam}&return=${returnUrl}">Study Abroad</a></div></article>
    <article class="student360-card"><div class="student360-card-head"><div><span>Case</span><h3>Counselling Plan</h3></div><span class="student360-save-state" id="student360SaveState">${workspaceState.cases.has(student.id) ? "Saved" : "Not started"}</span></div><form id="caseOverviewForm" class="student360-form">
      <label>Status<select id="caseStatus"><option ${selected(caseData.status,"Active")}>Active</option><option ${selected(caseData.status,"On hold")}>On hold</option><option ${selected(caseData.status,"Completed")}>Completed</option></select></label>
      <label>Priority<select id="casePriority"><option ${selected(caseData.priority,"Normal")}>Normal</option><option ${selected(caseData.priority,"High")}>High</option><option ${selected(caseData.priority,"Urgent")}>Urgent</option></select></label>
      <label>Next follow-up<input id="caseFollowUp" type="date" value="${escapeWorkspaceHTML(caseData.nextFollowUpAt || "")}"></label>
      <label class="student360-wide">Tags<input id="caseTags" value="${escapeWorkspaceHTML((caseData.tags || []).join(", "))}" placeholder="Stream selection, Study abroad, Design"></label>
      <label class="student360-wide">Counselling summary<textarea id="caseSummary" rows="4" placeholder="Current direction, concerns and agreed focus">${escapeWorkspaceHTML(caseData.summary || "")}</textarea></label>
      <button type="submit" class="student360-primary">Save Case</button>
    </form></article>
    <article class="student360-card"><div class="student360-card-head"><div><span>Sessions</span><h3>Counselling History</h3></div><strong>${(caseData.sessions || []).length}</strong></div><div class="student360-list">${renderSessionList(caseData.sessions)}</div><form id="sessionForm" class="student360-form compact"><label>Date<input id="sessionDate" type="date" required></label><label>Type<select id="sessionType"><option>Student counselling</option><option>Parent meeting</option><option>Assessment review</option><option>College planning</option><option>Study abroad</option></select></label><label>Status<select id="sessionStatus"><option>Completed</option><option>Scheduled</option><option>Cancelled</option><option>No-show</option></select></label><label>Source check<select id="sessionReview"><option>Needs verification</option><option>Official notice reviewed</option><option>No admission rule discussed</option></select></label>
    <label>Student feedback<select id="sessionFeedback"><option>Not recorded</option><option>Clear next step</option><option>More help needed</option></select></label>
    <p class="student360-wide">Keep this note about career choices. Leave out sensitive personal details. Record the programme, admission year and source when relevant. <a href="../pathways/" rel="noopener noreferrer" target="_blank">Open a blank family brief ↗</a></p>
    <label class="student360-wide">Discussion summary<textarea id="sessionSummary" rows="3" required></textarea></label><label class="student360-wide">Outcome / next step<textarea id="sessionOutcome" rows="2"></textarea></label><button type="submit" class="student360-primary">Add Session</button></form></article>
    <article class="student360-card"><div class="student360-card-head"><div><span>Action Plan</span><h3>Tasks</h3></div><strong>${(caseData.tasks || []).filter(item=>item.status!=="Done").length} open</strong></div><div class="student360-list">${renderTaskList(caseData.tasks)}</div><form id="taskForm" class="student360-form compact"><label class="student360-wide">Task<input id="taskTitle" required placeholder="Research 3 design colleges"></label><label>Owner<select id="taskOwner"><option>Student</option><option>Counselor</option><option>Parent</option></select></label><label>Due date<input id="taskDue" type="date"></label><button type="submit" class="student360-primary">Add Task</button></form></article>
    <article class="student360-card"><div class="student360-card-head"><div><span>Student Plan</span><h3>Recommendations</h3></div><strong>${(caseData.recommendations || []).length}</strong></div><div class="student360-list">${renderRecommendationList(caseData.recommendations)}</div><form id="recommendationForm" class="student360-form compact"><label>Type<select id="recommendationType"><option>Career</option><option>College</option><option>Exam</option><option>Study Abroad</option><option>Resource</option></select></label><label class="student360-wide">Title<input id="recommendationTitle" required></label><label class="student360-wide">Scholyn/official URL<input id="recommendationUrl" type="url" placeholder="https://"></label><label class="student360-wide">Counsellor note<textarea id="recommendationNote" rows="2"></textarea></label><button type="submit" class="student360-primary">Add Recommendation</button></form></article>
    <article class="student360-card"><div class="student360-card-head"><div><span>Private</span><h3>Counsellor Notes</h3></div><strong>${(caseData.privateNotes || []).length}</strong></div><p class="student360-helper">Private case notes are stored separately from the student's own profile and are restricted to verified same-school counsellors and administrators.</p><div class="student360-list">${renderPrivateNoteList(caseData.privateNotes)}</div><form id="privateNoteForm" class="student360-form compact"><label class="student360-wide">Private note<textarea id="privateNote" rows="3" required></textarea></label><button type="submit" class="student360-primary">Add Private Note</button></form></article>
  `;
  bindStudent360Forms(student, caseData);
}

function bindStudent360Forms(student, caseData) {
  document.getElementById("caseOverviewForm")?.addEventListener("submit", async event => {
    event.preventDefault();
    caseData.status = document.getElementById("caseStatus")?.value || "Active";
    caseData.priority = document.getElementById("casePriority")?.value || "Normal";
    caseData.nextFollowUpAt = document.getElementById("caseFollowUp")?.value || "";
    caseData.tags = String(document.getElementById("caseTags")?.value || "").split(",").map(item => item.trim()).filter(Boolean).slice(0, 12);
    caseData.summary = String(document.getElementById("caseSummary")?.value || "").trim().slice(0, 4000);
    await persistCounselingCase(student, caseData);
  });

  document.getElementById("sessionForm")?.addEventListener("submit", async event => {
    event.preventDefault();
    const sourceCheck = value("sessionReview");
    const feedback = value("sessionStatus") === "Completed" ? value("sessionFeedback") : "Not recorded";
    const nextStep = [sourceCheck, feedback, value("sessionOutcome")].filter(Boolean).join(" · ");
    caseData.sessions.unshift({ id: makeWorkspaceId("session"), date: value("sessionDate") || isoDate(new Date()), type: value("sessionType"), status: value("sessionStatus"), summary: value("sessionSummary").slice(0, 3000), outcome: nextStep.slice(0, 2000), counselorUid: workspaceState.session.uid, createdAtLocal: new Date().toISOString() });
    await persistCounselingCase(student, caseData);
  });

  document.getElementById("taskForm")?.addEventListener("submit", async event => {
    event.preventDefault();
    caseData.tasks.unshift({ id: makeWorkspaceId("task"), title: value("taskTitle").slice(0, 500), owner: value("taskOwner") || "Student", dueDate: value("taskDue"), status: "Open", createdAtLocal: new Date().toISOString() });
    await persistCounselingCase(student, caseData);
  });

  document.getElementById("recommendationForm")?.addEventListener("submit", async event => {
    event.preventDefault();
    caseData.recommendations.unshift({ id: makeWorkspaceId("recommendation"), type: value("recommendationType"), title: value("recommendationTitle").slice(0, 500), url: value("recommendationUrl").slice(0, 1200), note: value("recommendationNote").slice(0, 2000), counselorUid: workspaceState.session.uid, createdAtLocal: new Date().toISOString() });
    await persistCounselingCase(student, caseData);
  });

  document.getElementById("privateNoteForm")?.addEventListener("submit", async event => {
    event.preventDefault();
    caseData.privateNotes.unshift({ id: makeWorkspaceId("note"), text: value("privateNote").slice(0, 4000), counselorUid: workspaceState.session.uid, counselorName: workspaceState.session.displayName || workspaceState.session.profile?.name || "Counselor", createdAtLocal: new Date().toISOString() });
    await persistCounselingCase(student, caseData);
  });

  document.querySelectorAll("[data-complete-task]").forEach(button => button.addEventListener("click", async () => {
    const task = caseData.tasks.find(item => item.id === button.dataset.completeTask);
    if (!task) return;
    task.status = "Done";
    task.completedAtLocal = new Date().toISOString();
    await persistCounselingCase(student, caseData);
  }));
}

async function persistCounselingCase(student, caseData) {
  const saveState = document.getElementById("student360SaveState");
  if (saveState) saveState.textContent = "Saving…";
  try {
    const f = workspaceState.firestore;
    const existed = workspaceState.cases.has(student.id);
    const payload = {
      schoolUid: workspaceState.school.schoolUid,
      studentUid: student.id,
      studentName: student.displayName || student.name || "Student",
      counselorUid: caseData.counselorUid || workspaceState.session.uid,
      lastCounselorUid: workspaceState.session.uid,
      status: caseData.status || "Active",
      priority: caseData.priority || "Normal",
      tags: Array.isArray(caseData.tags) ? caseData.tags.slice(0, 12) : [],
      summary: String(caseData.summary || "").slice(0, 4000),
      nextFollowUpAt: caseData.nextFollowUpAt || "",
      sessions: Array.isArray(caseData.sessions) ? caseData.sessions.slice(0, 100) : [],
      tasks: Array.isArray(caseData.tasks) ? caseData.tasks.slice(0, 100) : [],
      recommendations: Array.isArray(caseData.recommendations) ? caseData.recommendations.slice(0, 100) : [],
      privateNotes: Array.isArray(caseData.privateNotes) ? caseData.privateNotes.slice(0, 100) : [],
      localUpdatedAt: new Date().toISOString(),
      updatedAt: f.serverTimestamp()
    };
    if (!existed) payload.createdAt = f.serverTimestamp();
    await f.setDoc(f.doc(workspaceState.db, COUNSELING_CASE_COLLECTION, student.id), payload, { merge: true });
    const normalized = { ...caseData, ...payload, updatedAt: payload.localUpdatedAt };
    workspaceState.cases.set(student.id, normalized);
    if (saveState) saveState.textContent = "Saved";
    renderWorkspaceStudents();
    renderWorkspaceFollowups();
    renderWorkspaceOverview();
    renderStudent360(student);
  } catch (error) {
    console.error("Could not save counseling case", error);
    if (saveState) saveState.textContent = "Save failed";
    window.alert(error?.message || "Could not save this counselling case.");
  }
}

function normalizeCase(source, student) {
  const data = source ? structuredCloneSafe(source) : {};
  return {
    schoolUid: workspaceState.school?.schoolUid || "",
    studentUid: student.id,
    studentName: student.displayName || student.name || "Student",
    counselorUid: data.counselorUid || workspaceState.session?.uid || "",
    status: data.status || "Active",
    priority: data.priority || "Normal",
    tags: Array.isArray(data.tags) ? data.tags : [],
    summary: data.summary || "",
    nextFollowUpAt: data.nextFollowUpAt || "",
    sessions: Array.isArray(data.sessions) ? data.sessions : [],
    tasks: Array.isArray(data.tasks) ? data.tasks : [],
    recommendations: Array.isArray(data.recommendations) ? data.recommendations : [],
    privateNotes: Array.isArray(data.privateNotes) ? data.privateNotes : []
  };
}

function renderSessionList(items = []) {
  if (!items.length) return '<div class="student360-empty">No counselling sessions recorded yet.</div>';
  return items.slice(0, 12).map(item => `<div class="student360-list-item"><div><strong>${escapeWorkspaceHTML(item.type || "Session")}</strong><span>${escapeWorkspaceHTML(item.date || "")}${item.status ? ` · ${escapeWorkspaceHTML(item.status)}` : ""}</span></div><p>${escapeWorkspaceHTML(item.summary || "")}</p>${item.outcome ? `<small>Outcome: ${escapeWorkspaceHTML(item.outcome)}</small>` : ""}</div>`).join("");
}

function renderTaskList(items = []) {
  if (!items.length) return '<div class="student360-empty">No action-plan tasks yet.</div>';
  return items.slice(0, 15).map(item => `<div class="student360-list-item"><div><strong>${escapeWorkspaceHTML(item.title || "Task")}</strong><span>${escapeWorkspaceHTML(item.owner || "Student")}${item.dueDate ? ` · due ${escapeWorkspaceHTML(item.dueDate)}` : ""}</span></div><div class="student360-item-action"><small>${escapeWorkspaceHTML(item.status || "Open")}</small>${item.status !== "Done" ? `<button type="button" data-complete-task="${escapeWorkspaceHTML(item.id)}">Mark done</button>` : ""}</div></div>`).join("");
}

function renderRecommendationList(items = []) {
  if (!items.length) return '<div class="student360-empty">No recommendations have been added to this student plan.</div>';
  return items.slice(0, 15).map(item => `<div class="student360-list-item"><div><span>${escapeWorkspaceHTML(item.type || "Recommendation")}</span><strong>${escapeWorkspaceHTML(item.title || "")}</strong></div>${item.note ? `<p>${escapeWorkspaceHTML(item.note)}</p>` : ""}${item.url ? `<a href="${escapeWorkspaceAttr(item.url)}" target="_blank" rel="noopener">Open source <i class="bi bi-box-arrow-up-right"></i></a>` : ""}</div>`).join("");
}

function renderPrivateNoteList(items = []) {
  if (!items.length) return '<div class="student360-empty">No private counsellor notes yet.</div>';
  return items.slice(0, 12).map(item => `<div class="student360-list-item"><div><strong>${escapeWorkspaceHTML(item.counselorName || "Counselor")}</strong><span>${escapeWorkspaceHTML(formatWorkspaceDateTime(item.createdAtLocal))}</span></div><p>${escapeWorkspaceHTML(item.text || "")}</p></div>`).join("");
}

function renderWorkspaceStudentsMessage(message, isError = false) {
  const grid = document.getElementById("workspaceStudentGrid");
  if (grid) grid.innerHTML = `<div class="workspace-empty${isError ? " workspace-error" : ""}">${escapeWorkspaceHTML(message)}</div>`;
  setWorkspaceText("workspaceStudentCount", "—");
  setWorkspaceText("workspaceVisibleStudentCount", "—");
}

function renderOperationsMessage(message, isError = false) {
  ["workspaceRequestGrid", "workspaceFollowupGrid"].forEach(id => {
    const target = document.getElementById(id);
    if (target) target.innerHTML = `<div class="workspace-empty${isError ? " workspace-error" : ""}">${escapeWorkspaceHTML(message)}</div>`;
  });
}

function fact(label, valueText) {
  return `<div><span>${escapeWorkspaceHTML(label)}</span><strong>${escapeWorkspaceHTML(valueText)}</strong></div>`;
}

function selected(valueText, expected) {
  return valueText === expected ? 'selected="selected"' : "";
}

function value(id) {
  return String(document.getElementById(id)?.value || "").trim();
}

function formatRequestType(valueText) {
  return ({ message: "Message", appointment: "Appointment", guidance: "Career Guidance" })[String(valueText || "").toLowerCase()] || "Counselling Request";
}

function formatWorkspaceDateTime(valueText) {
  if (!valueText) return "";
  const date = new Date(valueText);
  return Number.isNaN(date.getTime()) ? String(valueText) : date.toLocaleString();
}

function isoDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function makeWorkspaceId(prefix) {
  if (globalThis.crypto?.randomUUID) return `${prefix}-${globalThis.crypto.randomUUID()}`;
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function structuredCloneSafe(valueText) {
  try { return structuredClone(valueText); } catch { return JSON.parse(JSON.stringify(valueText || {})); }
}

function setWorkspaceText(id, valueText) {
  const target = document.getElementById(id);
  if (target) target.textContent = String(valueText ?? "");
}

function normalizeWorkspaceRole(role) {
  const valueText = String(role || "").trim().toLowerCase().replace(/\s+/g, "");
  if (["schoolcounselor", "school-counselor", "schoolcounsellor", "school-counsellor", "counsellor"].includes(valueText)) return "counselor";
  if (["school", "schoolaccount"].includes(valueText)) return "school";
  if (["admin", "administrator"].includes(valueText)) return "admin";
  if (["student", "studentuser", "learner"].includes(valueText)) return "student";
  return valueText;
}

function normalizeWorkspaceText(valueText) {
  return String(valueText || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function normalizeFirestoreWorkspaceData(valueText) {
  if (Array.isArray(valueText)) return valueText.map(normalizeFirestoreWorkspaceData);
  if (!valueText || typeof valueText !== "object") return valueText;
  if (typeof valueText.toDate === "function") return valueText.toDate().toISOString();
  return Object.fromEntries(Object.entries(valueText).map(([key, item]) => [key, normalizeFirestoreWorkspaceData(item)]));
}

function escapeWorkspaceHTML(valueText) {
  return String(valueText ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

function escapeWorkspaceAttr(valueText) {
  return escapeWorkspaceHTML(valueText).replace(/`/g, "&#96;");
}

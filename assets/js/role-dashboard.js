"use strict";

const USERS_KEY = "scholynAuthUsers.v1";
const SESSION_KEY = "scholynPrototypeSession";

window.addEventListener("DOMContentLoaded", () => {
  const root = document.getElementById("roleDashboard");
  if (!root) return;
  const role = root.dataset.role;
  const session = readSession();
  if (!session) return;
  const profile = session.profile || {};
  const users = readUsers();
  renderShell(root, role, session, profile, users);
});

function renderShell(root, role, session, profile, users) {
  root.innerHTML = `
    <div class="role-shell">
      <aside class="role-sidebar">
        <a class="role-logo" href="../index.html"><img src="../assets/images/logo.png" alt="Scholyn"><div><strong>Scholyn</strong><span>${label(role)}</span></div></a>
        <nav class="role-nav">${nav(role)}</nav>
        <button class="role-logout" id="logoutBtn"><i class="bi bi-box-arrow-right"></i> Logout</button>
      </aside>
      <main class="role-main">
        <header class="role-topbar"><div><h1>${title(role)}</h1><p>${subtitle(role, profile)}</p></div><div class="role-user"><div class="role-avatar">${initials(profile.displayName || session.displayName || profile.name || profile.schoolName)}</div><div><strong>${esc(profile.displayName || session.displayName || profile.name || profile.schoolName || "Scholyn User")}</strong><p>${esc(session.email || profile.email || "")}</p></div></div></header>
        <section class="role-content">${renderByRole(role, session, profile, users)}</section>
      </main>
    </div>`;
  document.getElementById("logoutBtn")?.addEventListener("click", () => { localStorage.removeItem(SESSION_KEY); location.href = "../auth/login.html"; });
  bindLinkForm(session, profile);
  bindCopy();
}

function renderByRole(role, session, profile, users) {
  if (role === "school") return renderSchool(session, profile, users);
  if (role === "counselor") return renderCounselor(session, profile, users);
  return renderStudent(session, profile);
}

function renderSchool(session, profile, users) {
  const code = profile.schoolCode || "Code not generated";
  const counselors = linked(users, "counselor", code);
  const students = linked(users, "student", code);
  return `
    <div class="role-hero"><article class="role-card"><span class="role-badge">School Dashboard</span><h2>${esc(profile.schoolName || session.displayName || "School")}</h2><p>Share this unique school code with your school counselors and students. Accounts using this code will appear in this dashboard.</p><div class="code-box"><div><span>Unique School Code</span><strong>${esc(code)}</strong></div><button class="copy-btn" data-copy="${esc(code)}">Copy</button></div></article><aside class="role-panel alert-card"><h3>Access Workflow</h3><p>School registers first. Scholyn/admin approves the school. Counselors and students then join using the school code. Students may register without code and link later.</p></aside></div>
    <div class="role-grid">${metric("bi-person-workspace", counselors.length, "Linked Counselors")}${metric("bi-mortarboard", students.length, "Linked Students")}${metric("bi-check2-circle", profile.approvalStatus || "Pending", "Approval Status")}${metric("bi-megaphone", "1", "Career Fair for Free Renewal")}</div>
    ${tableSection("Linked Counselors", "Counselors using your school code", counselors, ["name", "email", "mobile", "designation"])}
    ${tableSection("Linked Students", "Students using your school code", students, ["name", "classLevel", "stream", "email"])}
    <div class="section-head"><div><h2>Management Rules</h2><p>School and counselor can manage students connected through the same school code.</p></div></div><div class="resource-grid">${resource("Student Profiles", "View and manage students linked by school code.", "#")}${resource("Counselor Access", "Verify school counselors associated with your school.", "#")}${resource("Reports", "Review student assessment outputs and roadmaps.", "../assessment/index.html")}</div>`;
}

function renderCounselor(session, profile, users) {
  const code = profile.schoolCode || "";
  const students = code ? linked(users, "student", code) : [];
  return `
    <div class="role-hero"><article class="role-card"><span class="role-badge">Counselor Dashboard</span><h2>${esc(profile.name || session.displayName || "School Counselor")}</h2><p>${code ? `You are linked with ${esc(profile.associatedSchoolName || "your school")} through code ${esc(code)}.` : "Ask your school for the Scholyn school code to link your workspace."}</p>${code ? `<div class="code-box"><div><span>Linked School Code</span><strong>${esc(code)}</strong></div></div>` : ""}</article><aside class="role-panel"><h3>Access Logic</h3><p>Counselors should normally register after the school account exists. Students with the same school code appear here.</p></aside></div>
    <div class="role-grid">${metric("bi-mortarboard", students.length, "Students")}${metric("bi-building", profile.associatedSchoolName || "Not linked", "School")}${metric("bi-journal-text", "Notes", "Counseling Records")}${metric("bi-map", "Roadmaps", "Action Plans")}</div>
    ${tableSection("Students Under This School Code", "Manage students connected with your school.", students, ["name", "classLevel", "stream", "email"])}
    <div class="resource-grid">${resource("Career Library", "Use career profiles during counseling.", "../careers/index.html")}${resource("Assessment", "Ask students to complete assessment.", "../assessment/index.html")}${resource("Counselor Academy", "Use professional learning resources.", "../counselor-academy/index.html")}</div>`;
}

function renderStudent(session, profile) {
  const hasCode = Boolean(profile.schoolCode);
  return `
    <div class="role-hero"><article class="role-card"><span class="role-badge">Student Workspace</span><h2>${esc(profile.name || session.displayName || "Student")}</h2><p>${hasCode ? `Your profile is linked with ${esc(profile.associatedSchoolName || "your school")} using code ${esc(profile.schoolCode)}.` : "You can use public resources now. Add your school code later to connect your profile with your school and counselor."}</p>${hasCode ? `<div class="code-box"><div><span>Linked School Code</span><strong>${esc(profile.schoolCode)}</strong></div></div>` : linkForm()}</article><aside class="role-panel"><h3>Profile</h3><p>Class: ${esc(profile.classLevel || "Not added")}<br>Stream: ${esc(profile.stream || "Not added")}</p></aside></div>
    <div class="role-grid">${metric("bi-building", hasCode ? "Linked" : "Not linked", "School Status")}${metric("bi-layers", profile.classLevel || "-", "Class")}${metric("bi-diagram-3", profile.stream || "-", "Stream")}${metric("bi-clipboard2-data", "Open", "Assessment")}</div>
    <div class="resource-grid">${resource("Career Library", "Explore careers without waiting for school linkage.", "../careers/index.html")}${resource("College Library", "Browse colleges and programs.", "../universities/index.html")}${resource("Career Assessment", "Complete the Scholyn assessment.", "../assessment/index.html")}</div>`;
}

function linkForm() { return `<form class="link-form" id="schoolLinkForm"><input id="linkSchoolCode" placeholder="School Code"><input id="linkSchoolName" placeholder="School Name"><button class="role-btn">Link School</button></form>`; }
function bindLinkForm(session, profile) { const form = document.getElementById("schoolLinkForm"); if (!form) return; form.addEventListener("submit", e => { e.preventDefault(); profile.schoolCode = document.getElementById("linkSchoolCode").value.trim().toUpperCase(); profile.associatedSchoolName = document.getElementById("linkSchoolName").value.trim(); saveUpdatedSession({...session, profile}); location.reload(); }); }
function saveUpdatedSession(session) { localStorage.setItem(SESSION_KEY, JSON.stringify(session)); const users = readUsers(); const i = users.findIndex(u => u.uid === session.uid || u.email === session.email); if (i >= 0) users[i] = session; localStorage.setItem(USERS_KEY, JSON.stringify(users)); }
function tableSection(title, note, rows, fields) { return `<div class="section-head"><div><h2>${title}</h2><p>${note}</p></div></div>${rows.length ? `<table class="data-table"><thead><tr>${fields.map(f=>`<th>${labelField(f)}</th>`).join("")}</tr></thead><tbody>${rows.map(row=>`<tr>${fields.map(f=>`<td>${esc(row.profile?.[f] || row[f] || "-")}</td>`).join("")}</tr>`).join("")}</tbody></table>` : `<div class="empty">No records linked yet.</div>`}`; }
function linked(users, role, code) { return users.filter(u => u.role === role && String(u.profile?.schoolCode || u.schoolCode || "").toUpperCase() === String(code || "").toUpperCase()); }
function metric(icon, value, text) { return `<article class="metric"><i class="bi ${icon}"></i><strong>${esc(value)}</strong><span>${esc(text)}</span></article>`; }
function resource(t,p,h){return `<article class="resource-card"><h3>${t}</h3><p>${p}</p><a href="${h}">Open <i class="bi bi-arrow-right"></i></a></article>`}
function nav(role){return `<a class="active" href="#"><i class="bi bi-grid"></i> Dashboard</a><a href="../careers/index.html"><i class="bi bi-journal-bookmark"></i> Career Library</a><a href="../assessment/index.html"><i class="bi bi-clipboard2-data"></i> Assessment</a><a href="../index.html"><i class="bi bi-house"></i> Home</a>`}
function bindCopy(){document.querySelectorAll("[data-copy]").forEach(b=>b.onclick=()=>navigator.clipboard?.writeText(b.dataset.copy));}
function readSession(){try{return JSON.parse(localStorage.getItem(SESSION_KEY)||"null")}catch{return null}}
function readUsers(){try{return JSON.parse(localStorage.getItem(USERS_KEY)||"[]")}catch{return []}}
function title(role){return role==="school"?"School Dashboard":role==="counselor"?"Counselor Dashboard":"Student Workspace"}
function subtitle(role,p){return role==="school"?"Manage school code, students and counselors":role==="counselor"?"Manage students linked with your school":"Manage your profile, school link and career resources"}
function label(role){return role==="school"?"School Account":role==="counselor"?"Counselor Account":"Student Account"}
function labelField(f){return ({name:"Name",email:"Email",mobile:"Mobile",designation:"Designation",classLevel:"Class",stream:"Stream"}[f]||f)}
function initials(n){return String(n||"SC").split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join("").toUpperCase()||"SC"}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]))}

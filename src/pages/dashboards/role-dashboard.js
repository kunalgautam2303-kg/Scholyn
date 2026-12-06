"use strict";

const SESSION_KEY = "scholynPrototypeSession";
let roleDashboardBootPromise = null;

if (document.readyState === "loading") {
  window.addEventListener("DOMContentLoaded", scheduleRoleDashboardBoot, { once: true });
} else {
  setTimeout(scheduleRoleDashboardBoot, 0);
}

function scheduleRoleDashboardBoot() {
  if (!roleDashboardBootPromise) roleDashboardBootPromise = bootRoleDashboard();
  return roleDashboardBootPromise;
}

async function bootRoleDashboard() {
  const root = document.getElementById("roleDashboard");
  if (!root) return;
  const role = root.dataset.role;
  const session = await waitForVerifiedAuthSession();
  if (!session?.uid || !session?.role) return;

  renderShell(root, role, session, session.profile || {});
  root.dataset.workspaceReady = "true";
  if (typeof CustomEvent === "function" && typeof window.dispatchEvent === "function") {
    window.dispatchEvent(new CustomEvent("scholyn-workspace-ready", { detail: { session, role } }));
  }
}

function waitForVerifiedAuthSession() {
  if (window.ScholynVerifiedSession?.uid && window.ScholynVerifiedSession?.role) {
    return Promise.resolve(window.ScholynVerifiedSession);
  }

  return new Promise(resolve => {
    let settled = false;
    const finish = session => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      window.removeEventListener("scholyn-auth-ready", onReady);
      resolve(session?.uid && session?.role ? session : null);
    };
    const onReady = event => finish(event?.detail?.session || window.ScholynVerifiedSession || null);
    const timeout = setTimeout(() => finish(window.ScholynVerifiedSession || null), 20000);

    window.addEventListener("scholyn-auth-ready", onReady, { once: true });
    if (window.ScholynVerifiedSession !== undefined) finish(window.ScholynVerifiedSession);
  });
}

function renderShell(root, role, session, profile) {
  root.innerHTML = `
    <div class="role-shell">
      <aside class="role-sidebar">
        <a class="role-logo" href="../index.html"><img src="../assets/images/logo.png" alt="Scholyn"><div><strong>Scholyn</strong><span>${label(role)}</span></div></a>
        <nav class="role-nav">${nav(role)}</nav>
        <button class="role-logout" id="logoutBtn"><i class="bi bi-box-arrow-right"></i> Logout</button>
      </aside>
      <main class="role-main">
        <header class="role-topbar"><div><h1>${title(role)}</h1><p>${subtitle(role, profile)}</p></div><div class="role-user"><div class="role-avatar">${initials(profile.displayName || session.displayName || profile.name || profile.schoolName)}</div><div><strong>${esc(profile.displayName || session.displayName || profile.name || profile.schoolName || "Scholyn User")}</strong><p>${esc(session.email || profile.email || "")}</p></div></div></header>
        <section class="role-content">${renderByRole(role, session, profile)}</section>
      </main>
    </div>`;
  document.getElementById("logoutBtn")?.addEventListener("click", async () => {
    try { await window.ScholynFirebase?.signOut?.(); } catch {}
    localStorage.removeItem(SESSION_KEY);
    location.href = "../auth/login.html";
  });
  bindLinkForm();
  bindCopy();
}

function renderByRole(role, session, profile) {
  if (role === "school") return renderSchool(session, profile);
  if (role === "counselor") return renderCounselor(session, profile);
  return renderStudent(session, profile);
}

function renderSchool(session, profile) {
  const code = profile.schoolCode || "Being reserved";
  const approved = profile.accountStatus === "active" && profile.approvalStatus === "approved";
  return `
    <div class="role-hero"><article class="role-card"><span class="role-badge">School Dashboard</span><h2>${esc(profile.schoolName || session.displayName || "School")}</h2><p>${approved ? "Your Scholyn school identity is approved. You can share the active school code with counselors and students." : "Your school registration is pending Scholyn approval. The reserved code cannot be used for verified membership until an administrator activates it."}</p><div class="code-box"><div><span>${approved ? "Active School Code" : "Reserved School Code"}</span><strong>${esc(code)}</strong></div>${approved ? `<button class="copy-btn" data-copy="${esc(code)}">Copy</button>` : ""}</div></article><aside class="role-panel alert-card"><h3>Verification Status</h3><p>${approved ? "Approved and active" : esc(profile.approvalStatus || "pending_approval")}</p></aside></div>
    <div class="role-grid">${metric("bi-check2-circle", approved ? "Active" : "Pending", "School Status")}${metric("bi-shield-check", code, "Reserved Code")}${metric("bi-person-check", "Verified", "Membership Model")}${metric("bi-lock", "Protected", "Private Data")}</div>
    <div class="section-head"><div><h2>School Membership</h2><p>Counselor and student relationships are created only after Scholyn validates this approved code in Firestore. Typed or locally edited codes do not create membership.</p></div></div>
    <div class="resource-grid">${resource("University Directory", "Browse programme-verified universities and institutions.", "../universities/index.html")}${resource("Assessment", "Open protected assessment tools after school approval.", "../assessment/index.html")}${resource("Account & Privacy", "Review status or request account deletion.", "../auth/account.html")}</div>`;
}

function renderCounselor(session, profile) {
  const verified = profile.schoolLinkStatus === "verified" && profile.accountStatus === "active";
  return `
    <div class="role-hero"><article class="role-card"><span class="role-badge">Counselor Dashboard</span><h2>${esc(profile.name || session.displayName || "School Counselor")}</h2><p>${verified ? `Your identity is verified with ${esc(profile.associatedSchoolName || "your school")} through Scholyn code ${esc(profile.schoolCode)}.` : "Your counselor account needs an approved Scholyn school code before private counseling features can be used."}</p>${verified ? `<div class="code-box"><div><span>Verified School Code</span><strong>${esc(profile.schoolCode)}</strong></div></div>` : linkForm(true)}</article><aside class="role-panel"><h3>Membership</h3><p>${verified ? "Verified school membership" : "Verification required"}</p></aside></div>
    <div class="role-grid">${metric("bi-building", verified ? profile.associatedSchoolName : "Pending", "School")}${metric("bi-person-check", verified ? "Verified" : "Pending", "Membership")}${metric("bi-journal-text", "Protected", "Counseling Records")}${metric("bi-shield-check", profile.accountStatus || "pending", "Account Status")}</div>
    <div class="resource-grid">${resource("Career Library", "Use career profiles during counseling.", "../careers/index.html")}${resource("Assessment", "Open student assessment resources.", "../assessment/index.html")}${resource("Account & Privacy", "Review status or request account deletion.", "../auth/account.html")}</div>`;
}

function renderStudent(session, profile) {
  const verifiedSchool = profile.schoolLinkStatus === "verified" && Boolean(profile.schoolUid);
  return `
    <div class="role-hero"><article class="role-card"><span class="role-badge">Student Workspace</span><h2>${esc(profile.name || session.displayName || "Student")}</h2><p>${verifiedSchool ? `Your profile is verified with ${esc(profile.associatedSchoolName || "your school")} using code ${esc(profile.schoolCode)}.` : "Your school relationship is not verified yet. An approved Scholyn School Code can link this account to your school."}</p>${verifiedSchool ? `<div class="code-box"><div><span>Verified School Code</span><strong>${esc(profile.schoolCode)}</strong></div></div>` : linkForm(false)}</article><aside class="role-panel"><h3>Profile</h3><p>Class: ${esc(profile.classLevel || "Not added")}<br>Stream: ${esc(profile.stream || "Not added")}</p></aside></div>
    <div class="role-grid">${metric("bi-phone", profile.mobileVerified === true ? "Verified" : "Required", "Mobile OTP")}${metric("bi-building", verifiedSchool ? "Verified" : "Not linked", "School")}${metric("bi-layers", profile.classLevel || "-", "Class")}${metric("bi-shield-check", profile.accountStatus || "pending", "Account")}</div>
    <div class="resource-grid">${resource("Career Planning Guide", "Build your roadmap and next-step action plan.", "../careers/guides.html")}${resource("University Directory", "Browse universities and verified programmes.", "../universities/index.html")}${resource("Account & Privacy", "Review status or request account deletion.", "../auth/account.html")}</div>`;
}

function linkForm(counselor) {
  return `<form class="link-form" id="schoolLinkForm"><input id="linkSchoolCode" placeholder="Approved School Code" required><input id="linkSchoolName" placeholder="Verified School Name" required><button class="role-btn">${counselor ? "Verify School" : "Link School"}</button><p id="schoolLinkMessage" style="grid-column:1/-1;margin:0"></p></form>`;
}

function bindLinkForm() {
  const form = document.getElementById("schoolLinkForm");
  if (!form) return;
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const button = form.querySelector("button");
    const message = document.getElementById("schoolLinkMessage");
    button.disabled = true;
    message.textContent = "Verifying with Scholyn...";
    try {
      const backend = await waitForBackend();
      if (!backend?.linkSchool) throw new Error("Secure school verification is unavailable.");
      await backend.linkSchool({ schoolCode: document.getElementById("linkSchoolCode").value, schoolName: document.getElementById("linkSchoolName").value });
      message.textContent = "School membership verified.";
      location.reload();
    }
    catch (error) {
      message.textContent = error.message || "Could not verify this School Code.";
      button.disabled = false;
    }
  });
}

function waitForBackend() {
  if (window.ScholynFirebase) return Promise.resolve(window.ScholynFirebase);
  return new Promise(resolve => {
    const timeout = setTimeout(() => resolve(window.ScholynFirebase || null), 10000);
    window.addEventListener("scholyn-firebase-ready", () => { clearTimeout(timeout); resolve(window.ScholynFirebase || null); }, { once: true });
  });
}

function metric(icon, value, text) { return `<article class="metric"><i class="bi ${icon}"></i><strong>${esc(value)}</strong><span>${esc(text)}</span></article>`; }
function resource(t,p,h){return `<article class="resource-card"><h3>${t}</h3><p>${p}</p><a href="${h}">Open <i class="bi bi-arrow-right"></i></a></article>`;}
function nav(){return `<a class="active" href="#"><i class="bi bi-grid"></i> Dashboard</a><a href="../careers/index.html"><i class="bi bi-journal-bookmark"></i> Career Library</a><a href="../universities/index.html"><i class="bi bi-building"></i> University Directory</a><a href="../auth/account.html"><i class="bi bi-shield-lock"></i> Account & Privacy</a><a href="../index.html"><i class="bi bi-house"></i> Home</a>`;}
function bindCopy(){document.querySelectorAll("[data-copy]").forEach(button => button.onclick=()=>navigator.clipboard?.writeText(button.dataset.copy));}
function title(role){return role==="school"?"School Dashboard":role==="counselor"?"Counselor Dashboard":"Student Workspace";}
function subtitle(role,p){return role==="school"?"Manage your verified school identity":role==="counselor"?"Verified school counseling workspace":"Manage your verified profile and career resources";}
function label(role){return role==="school"?"School Account":role==="counselor"?"Counselor Account":"Student Account";}
function initials(n){return String(n||"SC").split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join("").toUpperCase()||"SC";}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));}

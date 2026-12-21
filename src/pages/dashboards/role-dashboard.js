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

  const profile = session.profile || {};
  if (role === "school" && session.role === "school"
      && (profile.approvalStatus === "pending_approval" || profile.accountStatus === "pending_approval")) {
    renderSchoolReview(root);
    return;
  }

  renderShell(root, role, session, profile);
  await hydrateRoleDashboard(role, session);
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

function renderSchoolReview(root) {
  root.innerHTML = `
    <div class="school-review-page">
      <section class="school-review-card" aria-labelledby="schoolReviewHeading">
        <div class="school-review-brand"><img src="../assets/images/logo.png" alt="" width="40" height="40"><strong>Scholyn</strong></div>
        <p class="role-badge">School registration</p>
        <h1 id="schoolReviewHeading" tabindex="-1">Your school application is under review</h1>
        <p class="school-review-copy">We’ve received your application. Come back to this page or sign in again to check your status. Once Scholyn approves your school, you’ll be able to open its dashboard.</p>
        <div class="school-review-actions">
          <a class="role-btn" href="../index.html">Back to Scholyn home</a>
          <button class="role-btn secondary" type="button" id="logoutBtn">Log out</button>
        </div>
      </section>
    </div>`;
  root.dataset.workspaceView = "school-review";
  bindRoleLogout();
  root.querySelector("#schoolReviewHeading")?.focus({ preventScroll: true });
}

function bindRoleLogout() {
  document.getElementById("logoutBtn")?.addEventListener("click", async () => {
    try { await window.ScholynFirebase?.signOut?.(); } catch {}
    localStorage.removeItem(SESSION_KEY);
    location.href = "../auth/login.html";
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
      <div class="role-main">
        <header class="role-topbar"><div><h1>${title(role)}</h1><p>${subtitle(role, profile)}</p></div><div class="role-user"><div class="role-avatar">${initials(profile.displayName || session.displayName || profile.name || profile.schoolName)}</div><div><strong>${esc(profile.displayName || session.displayName || profile.name || profile.schoolName || "Scholyn User")}</strong><p>${esc(session.email || profile.email || "")}</p></div></div></header>
        <section class="role-content">${planningLinks(role)}${renderByRole(role, session, profile)}</section>
      </div>
    </div>`;

  bindRoleLogout();
  bindCopy();
}

function planningLinks(role) {
  const links = {
    student: [["discover/", "Explore options"], ["pathways/", "Check my subjects"], ["pathways/#compare", "Compare costs and print"]],
    counselor: [["counselor-library/", "Session guides"], ["pathways/", "Check a route"], ["pathways/#brief", "English / हिन्दी brief"]],
    school: [["schools/#report", "Sample report"], ["schools/#pilot", "Pilot worksheet"], ["counselor-library/", "Staff learning"]]
  };
  return `<nav class="role-planning" aria-label="Public planning tools">${(links[role] || []).map(([path, title]) => `<a href="../${path}">${title}</a>`).join("")}</nav>`;
}

function renderByRole(role, session, profile) {
  if (role === "school") return renderSchool(session, profile);
  if (role === "counselor") return renderCounselor(session, profile);
  return renderStudent(session, profile);
}

function renderSchool(session, profile) {
  const approved = profile.accountStatus === "active" && profile.approvalStatus === "approved";
  const entitled = profile.entitlementActive === true;
  const code = profile.schoolCode || "Being reserved";
  const expiry = formatAccessDate(profile.subscriptionEndsAt);

  return `
    <div class="role-hero">
      <article class="role-card">
        <span class="role-badge">School Dashboard</span>
        <h2>${esc(profile.schoolName || session.displayName || "School")}</h2>
        <p>${schoolAccessCopy(profile, approved, entitled)}</p>
        <div class="code-box"><div><span>${entitled ? "Active Student Enrolment Code" : "Reserved School Code"}</span><strong>${esc(code)}</strong></div>${entitled ? `<button class="copy-btn" data-copy="${esc(code)}">Copy</button>` : ""}</div>
      </article>
      <aside class="role-panel alert-card">
        <h3>Subscription</h3>
        <p>${entitled ? `Active until ${esc(expiry || "expiry date")}` : esc(accessReason(profile))}</p>
      </aside>
    </div>

    <div class="role-grid">
      ${metric("bi-check2-circle", approved ? "Approved" : "Pending", "School Identity")}
      ${metric("bi-shield-check", profile.subscriptionStatus || "inactive", "Subscription")}
      ${metric("bi-people", `${Number(profile.studentSeatsUsed || 0)} / ${Number(profile.studentSeatLimit || 0)}`, "Student Seats")}
      ${metric("bi-person-workspace", `${Number(profile.counselorSeatsUsed || 0)} / ${Number(profile.counselorSeatLimit || 0)}`, "Counselor Seats")}
    </div>

    <section class="role-card" id="schoolMembershipManager" style="margin-bottom:24px">
      <h2>Student Approvals and Counsellor Status</h2>
      <p>Loading school membership requests…</p>
    </section>

    <section class="role-card" id="counselorInvitationManager" style="margin-bottom:24px">
      <h2>Named Counselor Invitations</h2>
      <p>Loading counselor invitation controls…</p>
    </section>

    <div class="resource-grid">
      ${resource("University Directory", "Browse programme-verified universities and institutions.", "../universities/index.html")}
      ${resource("Assessment", entitled ? "Open subscription-protected assessment tools." : "Subscription access is required for protected assessment tools.", "../assessment/index.html")}
      ${resource("Account & Privacy", "Review account status or request deletion.", "../auth/account.html")}
    </div>`;
}

function renderCounselor(session, profile) {
  const approved = profile.membershipStatus === "approved" || profile.schoolLinkStatus === "verified";
  const entitled = profile.entitlementActive === true;
  return `
    <div class="role-hero">
      <article class="role-card">
        <span class="role-badge">Counselor Dashboard</span>
        <h2>${esc(profile.name || session.displayName || "School Counselor")}</h2>
        <p>${approved ? `Your named membership with ${esc(profile.associatedSchoolName || "your school")} is approved.` : "Your named school invitation has been accepted. Scholyn must approve your counsellor access before subscription tools unlock."}</p>
        ${profile.associatedSchoolName ? `<div class="code-box"><div><span>School</span><strong>${esc(profile.associatedSchoolName)}</strong></div></div>` : ""}
      </article>
      <aside class="role-panel">
        <h3>Access</h3>
        <p>${entitled ? "Subscription access active" : esc(accessReason(profile))}</p>
      </aside>
    </div>
    <div class="role-grid">
      ${metric("bi-building", profile.associatedSchoolName || "Pending", "School")}
      ${metric("bi-person-check", profile.membershipStatus || "pending_approval", "Membership")}
      ${metric("bi-journal-text", entitled ? "Available" : "Locked", "Counseling Records")}
      ${metric("bi-shield-check", profile.subscriptionStatus || "inactive", "School Subscription")}
    </div>
    <div class="resource-grid">
      ${resource("Career Library", "Use the public career library during counseling.", "../careers/index.html")}
      ${resource("Assessment", entitled ? "Open protected student assessment resources." : "School subscription and counselor approval are required.", "../assessment/index.html")}
      ${resource("Account & Privacy", "Review account status or request deletion.", "../auth/account.html")}
    </div>`;
}

function renderStudent(session, profile) {
  const membership = profile.membershipStatus || "pending_approval";
  const approved = membership === "approved";
  const entitled = profile.entitlementActive === true;
  return `
    ${renderStudentEmailVerification(profile)}
    <div class="role-hero">
      <article class="role-card">
        <span class="role-badge">Student Workspace</span>
        <h2>${esc(profile.name || session.displayName || "Student")}</h2>
        <p>${studentAccessCopy(profile, approved, entitled)}</p>
        ${profile.associatedSchoolName ? `<div class="code-box"><div><span>Verified School</span><strong>${esc(profile.associatedSchoolName)}</strong></div></div>` : ""}
      </article>
      <aside class="role-panel">
        <h3>Profile</h3>
        <p>Class: ${esc(profile.classLevel || "Not added")}<br>Stream: ${esc(profile.stream || "Not added")}</p>
      </aside>
    </div>
    <div class="role-grid">
      ${metric("bi-envelope", (profile.emailVerified === true || profile.mobileVerified === true) ? "Verified" : "Required", "Account verification")}
      ${metric("bi-building", membership.replaceAll("_", " "), "School Approval")}
      ${metric("bi-layers", profile.classLevel || "-", "Class")}
      ${metric("bi-shield-check", entitled ? "Unlocked" : "Locked", "Paid School Tools")}
    </div>
    <div class="resource-grid">
      ${resource("Career Planning Guide", entitled ? "Build your roadmap and next-step action plan." : "Unlocks after email verification, school approval and an active school subscription.", "../careers/guides.html")}
      ${resource("University Directory", "Browse public universities and verified programmes.", "../universities/index.html")}
      ${resource("Account & Privacy", "Review account status or request deletion.", "../auth/account.html")}
    </div>`;
}

function renderStudentEmailVerification(profile) {
  if (!["pending_email_verification", "pending_mobile_verification"].includes(profile.accountStatus)) return "";
  return `<section class="role-card" id="studentEmailVerification">
    <h2>Verify your email</h2>
    <p>Send a link to your registered email address. Open it, then return here. Your contact number is not used for sign-in.</p>
    <button class="role-btn" type="button" data-verify-email="send">Send verification email</button>
    <button class="role-btn" type="button" data-verify-email="finish">I've verified my email</button>
    <p role="status" aria-live="polite"></p>
  </section>`;
}

async function bindStudentEmailVerification() {
  const section = document.getElementById("studentEmailVerification");
  if (!section) return;
  const buttons = [...section.querySelectorAll("[data-verify-email]")];
  const status = section.querySelector("[role=status]");
  for (const button of buttons) button.addEventListener("click", async () => {
    for (const item of buttons) item.disabled = true;
    status.textContent = "Please wait…";
    try {
      const backend = await waitForBackend();
      if (!backend?.finishStudentEmailVerification) throw new Error("Verification is temporarily unavailable. Please try again.");
      if (button.dataset.verifyEmail === "send") {
        const alreadyVerified = await backend.sendStudentVerificationEmail();
        status.textContent = alreadyVerified ? "Your email is already verified. Select I've verified my email." : "Verification sent. Check your inbox and spam folder.";
        if (!alreadyVerified) {
          setTimeout(() => { button.disabled = false; }, 30000);
          return;
        }
      } else {
        await backend.finishStudentEmailVerification();
        status.textContent = "Email verified. Refreshing your workspace…";
        location.reload();
      }
    } catch (error) {
      status.textContent = error.code === "auth/too-many-requests" ? "Too many requests. Wait before sending another email." : error.message || "Verification could not be completed.";
    } finally {
      for (const item of buttons) {
        if (item.dataset.verifyEmail === "send" && status.textContent.startsWith("Verification sent.")) continue;
        item.disabled = false;
      }
    }
  });
}

async function hydrateRoleDashboard(role, session) {
  if (role === "student") await bindStudentEmailVerification();
  if (role !== "school") return;
  await Promise.allSettled([
    hydrateMembershipManager(session),
    hydrateCounselorInvitations(session)
  ]);
}

async function hydrateMembershipManager(session) {
  const root = document.getElementById("schoolMembershipManager");
  if (!root) return;
  const backend = await waitForBackend();
  if (!backend?.listSchoolMemberships || !backend?.reviewSchoolMembership) {
    root.innerHTML = `<h2>Student Approvals and Counsellor Status</h2><p>Secure membership controls are unavailable.</p>`;
    return;
  }

  try {
    const memberships = await backend.listSchoolMemberships();
    renderMembershipManager(root, memberships, session.profile || {}, backend);
  }
  catch (error) {
    root.innerHTML = `<h2>Student Approvals and Counsellor Status</h2><p>${esc(error.message || "Could not load membership requests.")}</p>`;
  }
}

function renderMembershipManager(root, memberships, profile, backend) {
  const pending = memberships.filter(item => ["pending_approval", "verified"].includes(item.status));
  const active = memberships.filter(item => item.status === "approved");
  const historical = memberships.filter(item => ["rejected", "revoked"].includes(item.status));

  root.innerHTML = `
    <h2>Student Approvals and Counsellor Status</h2>
    <p class="role-counts">${pending.length} awaiting review · ${active.length} active · ${historical.length} closed</p>
    <p>Approving a request assigns one seat from your current subscription. Students cannot approve themselves. Older “verified” memberships are shown here for one-time seat approval.</p>
    <div style="display:grid;gap:12px;margin-top:16px">
      ${pending.length ? pending.map(item => membershipCard(item, "pending")).join("") : `<p style="margin:0">No pending membership requests.</p>`}
    </div>
    ${active.length ? `<h3 style="margin-top:24px">Active Members</h3><div style="display:grid;gap:12px">${active.map(item => membershipCard(item, "active")).join("")}</div>` : ""}
    ${historical.length ? `<details style="margin-top:20px"><summary>Rejected / revoked (${historical.length})</summary><div style="display:grid;gap:10px;margin-top:12px">${historical.map(item => membershipCard(item, "history")).join("")}</div></details>` : ""}
  `;

  root.querySelectorAll("[data-membership-action]").forEach(button => {
    button.addEventListener("click", async () => {
      const memberUid = button.dataset.memberUid;
      const decision = button.dataset.membershipAction;
      button.disabled = true;
      try {
        await backend.reviewSchoolMembership({ memberUid, decision });
        const refreshed = await backend.listSchoolMemberships();
        renderMembershipManager(root, refreshed, profile, backend);
        const current = await backend.getCurrentSession?.();
        if (current?.profile) refreshSeatMetrics(current.profile);
      }
      catch (error) {
        alert(error.message || "Could not update this membership.");
        button.disabled = false;
      }
    });
  });
}

function membershipCard(item, mode) {
  const actions = item.memberRole === "counselor"
    ? "<p>Counsellor requests are reviewed by Scholyn.</p>"
    : mode === "pending"
    ? `<span>Awaiting Scholyn approval</span><button class="role-btn" type="button" data-membership-action="reject" data-member-uid="${esc(item.memberUid)}">Reject</button>`
    : mode === "active"
      ? `<button class="role-btn" type="button" data-membership-action="revoke" data-member-uid="${esc(item.memberUid)}">Revoke Seat</button>`
      : mode === "history"
        ? `<span>Restores require Scholyn approval</span>`
        : "";

  return `<article style="border:1px solid #e2e8f0;border-radius:14px;padding:14px">
    <div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start;flex-wrap:wrap">
      <div><strong>${esc(item.memberName || item.memberEmail || "Member")}</strong><p style="margin:4px 0 0">${esc(item.memberRole || "")} · ${esc(item.memberEmail || "")}${item.classLevel ? ` · ${esc(item.classLevel)}` : ""}</p></div>
      <span class="role-badge">${esc(String(item.status || "").replaceAll("_", " "))}</span>
    </div>
    ${actions ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">${actions}</div>` : ""}
  </article>`;
}

async function hydrateCounselorInvitations(session) {
  const root = document.getElementById("counselorInvitationManager");
  if (!root) return;
  const backend = await waitForBackend();
  if (!backend?.createCounselorInvitation || !backend?.listCounselorInvitations) {
    root.innerHTML = `<h2>Named Counselor Invitations</h2><p>Invitation controls are unavailable.</p>`;
    return;
  }

  const entitled = session.profile?.entitlementActive === true;
  let invitations = [];
  try { invitations = await backend.listCounselorInvitations(); } catch {}

  root.innerHTML = `
    <h2>Named Counselor Invitations</h2>
    <p>Each counselor gets a unique invitation tied to their email. The student enrolment code never grants staff access.</p>
    ${entitled ? `
      <form id="counselorInviteForm" style="display:grid;grid-template-columns:1fr 1fr auto;gap:10px;align-items:end;margin-top:16px">
        <label style="display:grid;gap:6px">Counselor name<input id="inviteCounselorName" required style="padding:11px;border:1px solid #cbd5e1;border-radius:10px"></label>
        <label style="display:grid;gap:6px">Counselor email<input id="inviteCounselorEmail" type="email" required style="padding:11px;border:1px solid #cbd5e1;border-radius:10px"></label>
        <button class="role-btn" type="submit">Create Invitation</button>
      </form>
      <p id="counselorInviteResult" style="margin:12px 0 0"></p>
    ` : `<p><strong>Activate the school subscription before creating counselor invitations.</strong></p>`}
    <div style="display:grid;gap:10px;margin-top:18px" id="counselorInviteList">${renderInvitationList(invitations)}</div>
  `;
  bindInvitationActions(root, backend);

  document.getElementById("counselorInviteForm")?.addEventListener("submit", async event => {
    event.preventDefault();
    const button = event.currentTarget.querySelector("button");
    const result = document.getElementById("counselorInviteResult");
    button.disabled = true;
    try {
      const invitation = await backend.createCounselorInvitation({
        name: document.getElementById("inviteCounselorName")?.value || "",
        email: document.getElementById("inviteCounselorEmail")?.value || ""
      });
      result.innerHTML = `Invitation created for <strong>${esc(invitation.email)}</strong>: <strong>${esc(invitation.invitationId)}</strong> <button type="button" class="copy-btn" data-copy="${esc(invitation.invitationId)}">Copy</button>`;
      bindCopy();
      const refreshed = await backend.listCounselorInvitations();
      const list = document.getElementById("counselorInviteList");
      if (list) {
        list.innerHTML = renderInvitationList(refreshed);
        bindInvitationActions(root, backend);
      }
      event.currentTarget.reset();
    }
    catch (error) {
      result.textContent = error.message || "Could not create counselor invitation.";
    }
    finally { button.disabled = false; }
  });
}

function renderInvitationList(invitations) {
  if (!invitations.length) return `<p style="margin:0">No counselor invitations yet.</p>`;
  return invitations.slice(0, 12).map(item => `
    <div style="border:1px solid #e2e8f0;border-radius:12px;padding:12px;display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap">
      <div><strong>${esc(item.name || item.email)}</strong><p style="margin:3px 0 0">${esc(item.email)} · ${esc(item.status || "invited")}</p></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="copy-btn" data-copy="${esc(item.invitationId || item.id || "")}">Copy Code</button>
        ${item.status === "invited" ? `<button type="button" class="copy-btn" data-revoke-invite="${esc(item.invitationId || item.id || "")}">Revoke</button>` : ""}
      </div>
    </div>`).join("");
}

function bindInvitationActions(root, backend) {
  bindCopy();
  root.querySelectorAll("[data-revoke-invite]").forEach(button => {
    button.onclick = async () => {
      button.disabled = true;
      try {
        await backend.revokeCounselorInvitation(button.dataset.revokeInvite || "");
        const refreshed = await backend.listCounselorInvitations();
        const list = document.getElementById("counselorInviteList");
        if (list) {
          list.innerHTML = renderInvitationList(refreshed);
          bindInvitationActions(root, backend);
        }
      }
      catch (error) {
        alert(error.message || "Could not revoke this counselor invitation.");
        button.disabled = false;
      }
    };
  });
}

function refreshSeatMetrics(profile) {
  const metrics = document.querySelectorAll(".metric");
  metrics.forEach(card => {
    const label = card.querySelector("span")?.textContent || "";
    const value = card.querySelector("strong");
    if (!value) return;
    if (label === "Student Seats") value.textContent = `${Number(profile.studentSeatsUsed || 0)} / ${Number(profile.studentSeatLimit || 0)}`;
    if (label === "Counselor Seats") value.textContent = `${Number(profile.counselorSeatsUsed || 0)} / ${Number(profile.counselorSeatLimit || 0)}`;
  });
}

function waitForBackend() {
  if (window.ScholynFirebase) return Promise.resolve(window.ScholynFirebase);
  return new Promise(resolve => {
    const timeout = setTimeout(() => resolve(window.ScholynFirebase || null), 10000);
    window.addEventListener("scholyn-firebase-ready", () => {
      clearTimeout(timeout);
      resolve(window.ScholynFirebase || null);
    }, { once: true });
  });
}

function schoolAccessCopy(profile, approved, entitled) {
  if (!approved) return "Your school identity is awaiting Scholyn approval. The reserved code cannot enrol students yet.";
  if (!entitled) return "Your school identity is approved, but paid access is inactive. Activate or renew the annual subscription before sharing the enrolment code.";
  return "Your annual Scholyn access is active. Share the student enrolment code with students; approve each membership request from this dashboard.";
}

function studentAccessCopy(profile, approved, entitled) {
  if (profile.emailVerified !== true && profile.mobileVerified !== true) return "Verify your email address first. Your school approval request has been created separately.";
  if (!approved) return "Your mobile is verified. Your school still needs to approve your Scholyn membership seat.";
  if (!entitled) return "Your account and saved work remain available, but paid school tools are locked because the school subscription is not active.";
  return `Your membership with ${esc(profile.associatedSchoolName || "your school")} is approved and subscription access is active.`;
}

function accessReason(profile) {
  const reason = String(profile.entitlementReason || "").replaceAll("_", " ");
  if (!reason || reason === "access unavailable") return "Access is not active";
  if (reason === "membership pending approval") return "School approval pending";
  if (reason === "subscription expired") return "School subscription expired";
  if (reason === "subscription inactive") return "School subscription inactive";
  if (reason === "subscription suspended") return "School subscription suspended";
  if (["email verification required", "mobile verification required"].includes(reason)) return "Email verification required";
  return reason.charAt(0).toUpperCase() + reason.slice(1);
}

function formatAccessDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function metric(icon, value, text) {
  return `<article class="metric"><i class="bi ${icon}"></i><strong>${esc(value)}</strong><span>${esc(text)}</span></article>`;
}
function resource(t, p, h) {
  return `<article class="resource-card"><h3>${t}</h3><p>${p}</p><a href="${h}">Open <i class="bi bi-arrow-right"></i></a></article>`;
}
function nav() {
  return `<a class="active" href="#"><i class="bi bi-grid"></i> Dashboard</a><a href="../careers/index.html"><i class="bi bi-journal-bookmark"></i> Career Library</a><a href="../universities/index.html"><i class="bi bi-building"></i> University Directory</a><a href="../auth/account.html"><i class="bi bi-shield-lock"></i> Account & Privacy</a><a href="../index.html"><i class="bi bi-house"></i> Home</a>`;
}
function bindCopy() {
  document.querySelectorAll("[data-copy]").forEach(button => {
    button.onclick = () => navigator.clipboard?.writeText(button.dataset.copy || "");
  });
}
function title(role) { return role === "school" ? "School Dashboard" : role === "counselor" ? "Counselor Dashboard" : "Student Workspace"; }
function subtitle(role) { return role === "school" ? "Manage subscription access, seats and approvals" : role === "counselor" ? "Named school counseling workspace" : "Your verified school career workspace"; }
function label(role) { return role === "school" ? "School Account" : role === "counselor" ? "Counselor Account" : "Student Account"; }
function initials(n) { return String(n || "SC").split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join("").toUpperCase() || "SC"; }
function esc(v) { return String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[c])); }

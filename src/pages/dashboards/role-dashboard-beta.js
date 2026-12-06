"use strict";

window.addEventListener("DOMContentLoaded", () => setTimeout(enhanceRoleDashboard, 120));

function enhanceRoleDashboard() {
  const root = document.getElementById("roleDashboard");
  if (!root) return;
  formatDashboardStatus();
  bindBetterCopyButtons();
  addProfileLinking(root.dataset.role);
  if (root.dataset.role === "school") addSchoolBetaFlow();
}

function addProfileLinking(role) {
  const session = readBetaSession();
  const profile = session?.profile || {};
  if (!session || profile.schoolCode) return;
  if (!["student", "counselor"].includes(role)) return;
  const card = document.querySelector(".role-card");
  if (!card || document.getElementById("schoolLinkForm") || document.getElementById("betaSchoolLinkForm")) return;
  card.insertAdjacentHTML("beforeend", `<form class="link-form" id="betaSchoolLinkForm"><input id="betaSchoolCode" placeholder="School Code"><input id="betaSchoolName" placeholder="School Name" value="${escapeBeta(profile.associatedSchoolName || "")}"><button class="role-btn">Apply School Code</button></form>`);
  document.getElementById("betaSchoolLinkForm").addEventListener("submit", event => {
    event.preventDefault();
    const code = document.getElementById("betaSchoolCode").value.trim().toUpperCase();
    const name = document.getElementById("betaSchoolName").value.trim();
    if (!code || !name) return alert("Enter school code and school name.");
    const nextProfile = { ...profile, schoolCode: code, associatedSchoolName: name, schoolLinkStatus: "linked" };
    const nextSession = { ...session, profile: nextProfile };
    localStorage.setItem("scholynPrototypeSession", JSON.stringify(nextSession));
    const users = readBetaUsers();
    const index = users.findIndex(user => user.uid === nextSession.uid || user.email === nextSession.email);
    if (index >= 0) users[index] = nextSession;
    localStorage.setItem("scholynAuthUsers.v1", JSON.stringify(users));
    location.reload();
  });
}

function addSchoolBetaFlow() {
  const session = readBetaSession();
  const profile = session?.profile || {};
  const code = profile.schoolCode || "";
  const users = readBetaUsers();
  const counselors = linkedUsers(users, "counselor", code).length;
  const students = linkedUsers(users, "student", code).length;
  const firstSection = document.querySelector(".section-head");
  if (!firstSection || document.getElementById("betaFlowPanel")) return;

  const section = document.createElement("section");
  section.id = "betaFlowPanel";
  section.innerHTML = `
    <div class="section-head"><div><h2>Beta Testing Flow</h2><p>Test Scholyn from school registration to linked counselor and student dashboards.</p></div></div>
    <div class="beta-grid">
      <article class="beta-card done"><h3>1. School Created</h3><p>School code is active: <strong>${escapeBeta(code)}</strong></p></article>
      <article class="beta-card ${counselors ? "done" : "todo"}"><h3>2. Counselor Linked</h3><p>${counselors ? `${counselors} counselor account linked.` : "Register counselor first. The code can be linked from their dashboard."}</p><a href="../auth/register-counselor.html">Register Counselor</a></article>
      <article class="beta-card ${students ? "done" : "todo"}"><h3>3. Student Linked</h3><p>${students ? `${students} student account linked.` : "Register student first. The code can be linked from their dashboard."}</p><a href="../auth/register-student.html">Register Student</a></article>
    </div>`;
  firstSection.parentNode.insertBefore(section, firstSection);
}

function formatDashboardStatus() {
  document.querySelectorAll(".metric strong").forEach(item => {
    const text = item.textContent.trim();
    if (text.includes("_") || text.includes("-")) item.textContent = prettyBeta(text);
  });
}

function bindBetterCopyButtons() {
  document.querySelectorAll("[data-copy]").forEach(button => {
    button.addEventListener("click", () => {
      navigator.clipboard?.writeText(button.dataset.copy || "");
      const old = button.textContent;
      button.textContent = "Copied";
      button.classList.add("copied");
      setTimeout(() => { button.textContent = old || "Copy Code"; button.classList.remove("copied"); }, 1200);
    });
  });
}

function linkedUsers(users, role, code) {
  return users.filter(user => user.role === role && String(user.profile?.schoolCode || "").toUpperCase() === String(code || "").toUpperCase());
}
function readBetaSession() { try { return JSON.parse(localStorage.getItem("scholynPrototypeSession") || "null"); } catch { return null; } }
function readBetaUsers() { try { return JSON.parse(localStorage.getItem("scholynAuthUsers.v1") || "[]"); } catch { return []; } }
function prettyBeta(value) { return String(value || "").replace(/[_-]+/g, " ").replace(/\b\w/g, letter => letter.toUpperCase()); }
function escapeBeta(value) { return String(value ?? "").replace(/[&<>"']/g, character => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[character])); }

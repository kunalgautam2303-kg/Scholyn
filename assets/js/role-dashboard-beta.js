"use strict";

window.addEventListener("DOMContentLoaded", () => setTimeout(enhanceRoleDashboard, 120));

function enhanceRoleDashboard() {
  const root = document.getElementById("roleDashboard");
  if (!root) return;
  formatDashboardStatus();
  bindBetterCopyButtons();
  if (root.dataset.role === "school") addSchoolBetaFlow();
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
      <article class="beta-card ${counselors ? "done" : "todo"}"><h3>2. Counselor Linked</h3><p>${counselors ? `${counselors} counselor account linked.` : "Register counselor using this school code."}</p><a href="../auth/register-counselor.html">Register Counselor</a></article>
      <article class="beta-card ${students ? "done" : "todo"}"><h3>3. Student Linked</h3><p>${students ? `${students} student account linked.` : "Register student using this code or link later."}</p><a href="../auth/register-student.html">Register Student</a></article>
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

"use strict";

const STAFF_ROLES = new Set(["counselor", "school", "admin"]);

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initCounselorAccessMode, { once: true });
} else {
  initCounselorAccessMode();
}

window.addEventListener("scholyn-auth-ready", event => {
  applyCounselorAccessMode(event?.detail?.session || window.ScholynVerifiedSession || null);
});

function initCounselorAccessMode() {
  hideStaffOnlyContent();
  if (window.ScholynVerifiedSession !== undefined) {
    applyCounselorAccessMode(window.ScholynVerifiedSession);
  }
}

function applyCounselorAccessMode(session) {
  if (!session?.uid) return;
  const role = normalizeCounselorAccessRole(session.role);
  const isStaff = STAFF_ROLES.has(role);

  document.body.dataset.counselorAccess = isStaff ? "staff" : "learning";
  document.querySelectorAll("[data-staff-only]").forEach(element => {
    element.hidden = !isStaff;
  });

  if (isStaff) return;

  setAccessText("workspaceHeroBadge", "Career counselor learning access");
  setAccessText("workspaceHeroCopy", "Explore Scholyn's career counselor learning modules, including career coaching, counseling process, STEM and non-STEM pathways, psychometrics, student guidance, study abroad, profile building and parent conversations. School-linked student records remain available only to verified counselor, school and admin accounts.");
  setAccessText("workspacePanelTitle", "Learning Snapshot");
  setAccessText("workspaceRoleLabel", "Learning access");
  setAccessText("workspaceCounselorName", session.displayName || session.profile?.name || session.profile?.displayName || "Scholyn user");
  setAccessText("workspaceSchoolName", session.profile?.associatedSchoolName || session.profile?.schoolName || "Authenticated Scholyn account");
}

function hideStaffOnlyContent() {
  document.querySelectorAll("[data-staff-only]").forEach(element => {
    element.hidden = true;
  });
}

function normalizeCounselorAccessRole(role) {
  const value = String(role || "").trim().toLowerCase().replace(/\s+/g, "");
  if (["schoolcounselor", "school-counselor", "schoolcounsellor", "school-counsellor", "counsellor"].includes(value)) return "counselor";
  if (["school", "schoolaccount"].includes(value)) return "school";
  if (["admin", "administrator"].includes(value)) return "admin";
  if (["student", "studentuser", "learner"].includes(value)) return "student";
  return value;
}

function setAccessText(id, value) {
  const target = document.getElementById(id);
  if (target) target.textContent = String(value || "");
}

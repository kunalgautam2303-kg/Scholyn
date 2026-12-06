"use strict";

window.addEventListener("DOMContentLoaded", () => {
  setTimeout(() => {
    const root = document.getElementById("roleDashboard");
    if (!root) return;
    const role = root.dataset.role;
    const session = readScholynPatchSession();
    const profile = session?.profile || {};

    if (role === "counselor" && !profile.schoolCode) {
      const card = document.querySelector(".role-card");
      if (card && !document.getElementById("schoolLinkForm")) {
        card.insertAdjacentHTML("beforeend", schoolLinkForm(profile));
      }
    }

    const studentProfilePanel = document.querySelector(".role-panel h3")?.parentElement;
    if (studentProfilePanel && role === "student" && profile.subjects && !studentProfilePanel.textContent.includes("Subjects:")) {
      studentProfilePanel.querySelector("p")?.insertAdjacentHTML("beforeend", `<br>Subjects: ${escapeScholynPatch(profile.subjects)}`);
    }

    bindSchoolLinkPatch(session, profile);
  }, 250);
});

function schoolLinkForm(profile) {
  return `<form class="link-form" id="schoolLinkForm"><input id="linkSchoolCode" placeholder="School Code"><input id="linkSchoolName" placeholder="School Name" value="${escapeScholynPatch(profile.associatedSchoolName || "")}"><button class="role-btn">Link School</button></form>`;
}

function bindSchoolLinkPatch(session, profile) {
  const form = document.getElementById("schoolLinkForm");
  if (!form || form.dataset.patchBound === "true") return;
  form.dataset.patchBound = "true";
  form.addEventListener("submit", event => {
    event.preventDefault();
    const code = document.getElementById("linkSchoolCode")?.value.trim().toUpperCase() || "";
    const name = document.getElementById("linkSchoolName")?.value.trim() || "";
    if (!code || !name) return alert("Enter school code and school name.");
    const nextProfile = { ...profile, schoolCode: code, associatedSchoolName: name, schoolLinkStatus: "linked" };
    const nextSession = { ...session, profile: nextProfile };
    localStorage.setItem("scholynPrototypeSession", JSON.stringify(nextSession));
    const users = JSON.parse(localStorage.getItem("scholynAuthUsers.v1") || "[]");
    const index = users.findIndex(user => user.uid === nextSession.uid || user.email === nextSession.email);
    if (index >= 0) users[index] = nextSession;
    localStorage.setItem("scholynAuthUsers.v1", JSON.stringify(users));
    location.reload();
  });
}

function readScholynPatchSession() {
  try { return JSON.parse(localStorage.getItem("scholynPrototypeSession") || "null"); }
  catch { return null; }
}

function escapeScholynPatch(value) {
  return String(value || "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[char]));
}

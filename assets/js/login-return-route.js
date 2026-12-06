"use strict";

// Login-page-only override: after a successful verified sign-in, return the user
// to the protected tool they originally opened instead of unnecessarily dumping
// them on a dashboard. The destination must stay on the Scholyn origin.
window.getRedirectUrl = function getVerifiedLoginRedirect(session = {}) {
  const next = new URLSearchParams(location.search).get("next");
  if (next) {
    try {
      const url = new URL(next, location.href);
      if (url.origin === location.origin && !url.pathname.includes("/auth/login.html")) return url.href;
    } catch {}
  }

  const role = normalizeLoginRole(session.role);
  return {
    admin: "../dashboard/dashboard.html",
    school: "../school/dashboard.html",
    counselor: "../counselor/dashboard.html",
    student: "../student/dashboard.html"
  }[role] || "../student/dashboard.html";
};

function normalizeLoginRole(role) {
  const value = String(role || "").toLowerCase();
  return value === "schoolcounselor" || value === "school-counselor" ? "counselor" : value;
}

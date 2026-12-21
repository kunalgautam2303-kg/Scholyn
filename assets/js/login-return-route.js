"use strict";

const SHARED_ADMIN_DASHBOARD = "../dashboard/dashboard.html";
const SHARED_ADMIN_ACCESS_DENIED = "This account doesn’t have Scholyn admin access. Use your existing admin email and password.";

function verifiedSharedLoginNext() {
  const next = new URLSearchParams(location.search).get("next");
  if (!next) return null;
  try {
    const url = new URL(next, location.href);
    if (url.origin === location.origin && !decodeURIComponent(url.pathname).includes("/auth/login.html")) return url;
  } catch {}
  return null;
}

function isSharedAdminPath(url) {
  if (!url) return false;
  const path = decodeURIComponent(url.pathname);
  return /(?:^|\/)(?:dashboard|university-connect)(?:\/|$)/i.test(path)
    && !/\/(?:school|student|counselor)\/dashboard(?:[./]|$)/i.test(path);
}

function sharedAdminLoginRequested() {
  return new URLSearchParams(location.search).get("mode") === "admin" || isSharedAdminPath(verifiedSharedLoginNext());
}

window.checkSharedAdminLogin = async function checkSharedAdminLogin(backend, session) {
  if (!sharedAdminLoginRequested()) return;
  if (normalizeLoginRole(session?.role) !== "admin" || !session?.uid || session.provider !== "firebase"
      || !(await backend.hasCurrentAdminAccess?.(session.uid))) {
    throw new Error(SHARED_ADMIN_ACCESS_DENIED);
  }
};

window.getRedirectUrl = function getVerifiedLoginRedirect(session = {}) {
  const next = verifiedSharedLoginNext();
  const role = normalizeLoginRole(session.role);
  if (sharedAdminLoginRequested()) {
    if (role !== "admin") return "";
    return isSharedAdminPath(next) ? next.href : SHARED_ADMIN_DASHBOARD;
  }
  if (next) return next.href;
  return {
    admin: SHARED_ADMIN_DASHBOARD,
    school: "../school/dashboard.html",
    counselor: "../counselor/dashboard.html",
    student: "../student/dashboard.html",
    "career-guide": "../careers/stream-guide.html"
  }[role] || "../student/dashboard.html";
};

function normalizeLoginRole(role) {
  const value = String(role || "").toLowerCase();
  return value === "schoolcounselor" || value === "school-counselor" ? "counselor" : value;
}

if (document.getElementById?.("admin-signin") && sharedAdminLoginRequested()) {
  document.getElementById("admin-signin").setAttribute("aria-current", "page");
  document.getElementById("regular-signin").removeAttribute("aria-current");
  document.getElementById("signin-title").textContent = "Admin sign-in";
  document.getElementById("signin-badge").textContent = "Scholyn administration";
  document.getElementById("signin-intro").textContent = "Use your existing Scholyn admin email and password. Only approved administrators can open this workspace.";
  document.getElementById("signin-create").hidden = true;
  document.querySelector("#loginForm button[type='submit']").textContent = "Sign in as admin";
  document.title = "Admin Sign In | Scholyn";
}

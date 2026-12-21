"use strict";

const SHARED_ADMIN_DASHBOARD = "../dashboard/dashboard.html";
const SHARED_ADMIN_ACCESS_DENIED = "This account doesn’t have Scholyn admin access. Use your existing admin email and password.";

function verifiedSharedLoginNext() {
  const next = new URLSearchParams(location.search).get("next");
  if (!next) return null;
  try {
    const url = new URL(next, location.href);
    if (url.origin === location.origin && /^(https?:)$/.test(url.protocol)
        && !decodeURIComponent(url.pathname).includes("/auth/login.html")) return url;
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

window.resolveSharedSignInDestination = async function resolveSharedSignInDestination(backend, session = {}) {
  // Admin intent always uses the existing matching-UID Firebase claim check first.
  await window.checkSharedAdminLogin(backend, session);
  const role = normalizeLoginRole(session.role);
  if (role && role !== "career-guide") return window.getRedirectUrl(session);
  if (sharedSchoolLoginRequested()) {
    throw new Error("Use an approved school account to sign in here. A Career Guidance account does not include School Dashboard access.");
  }

  // The dedicated Firebase check refreshes the identity and reads the owner-only
  // guide record. A role-less credential, local profile, or query parameter alone grants nothing.
  if (session.uid && session.provider === "firebase") {
    let guide;
    try {
      guide = await backend.getCareerGuideSession?.();
    } catch {
      throw new Error("We couldn’t verify access to the Class 10 guide. Please try again.");
    }
    if (guide?.uid === session.uid && guide.role === "career-guide" && guide.provider === "firebase") {
      return "../careers/stream-guide.html";
    }
  }
  // Existing dedicated flow explains email verification or an incomplete guide profile.
  return "student-guide-login.html";
};

window.getRedirectUrl = function getVerifiedLoginRedirect(session = {}) {
  const next = verifiedSharedLoginNext();
  const role = normalizeLoginRole(session.role);
  if (sharedAdminLoginRequested()) {
    if (role !== "admin") return "";
    return isSharedAdminPath(next) ? next.href : SHARED_ADMIN_DASHBOARD;
  }
  if (role === "career-guide") return sharedSchoolLoginRequested() ? "" : "../careers/stream-guide.html";
  if (next && canFollowSharedLoginNext(role, session.profile || {}, next)) return next.href;
  return {
    admin: SHARED_ADMIN_DASHBOARD,
    school: "../school/dashboard.html",
    counselor: "../counselor/dashboard.html",
    student: "../student/dashboard.html"
  }[role] || "../student/dashboard.html";
};

function canFollowSharedLoginNext(role, profile, url) {
  const path = decodeURIComponent(url.pathname);
  const schoolTool = /\/(?:assessment|counselor-academy|school-connect)(?:\/|$)|\/careers\/(?:guides?|stream-guide)\.html$/i.test(path);
  if (!schoolTool || role === "admin") return true;
  if (profile.accountStatus !== "active" || profile.entitlementActive !== true) return false;
  if (role === "student") return profile.emailVerified === true || profile.mobileVerified === true;
  if (role === "counselor") return profile.schoolLinkStatus === "verified";
  return role === "school";
}

function normalizeLoginRole(role) {
  const value = String(role || "").toLowerCase();
  return value === "schoolcounselor" || value === "school-counselor" ? "counselor" : value;
}

function sharedSchoolLoginRequested() {
  if (new URLSearchParams(location.search).get("mode") === "school") return true;
  const next = verifiedSharedLoginNext();
  return Boolean(next && /\/(?:school|student|counselor)\/dashboard(?:\.html)?\/?$|\/school-connect(?:\/|$)/i.test(decodeURIComponent(next.pathname)));
}

// This only labels the form. The verified backend session and existing route guards still decide access.
const sharedLoginTitle = document.getElementById?.("signin-title");
if (sharedLoginTitle && sharedAdminLoginRequested()) {
  sharedLoginTitle.textContent = "Admin sign-in";
  document.getElementById("signin-badge").textContent = "Scholyn administration";
  document.getElementById("signin-intro").textContent = "Use your existing Scholyn admin email and password. Only approved administrators can open this workspace.";
  document.getElementById("signin-create").hidden = true;
  document.querySelector("#loginForm button[type='submit']").textContent = "Sign in as admin";
  document.title = "Admin Sign In | Scholyn";
} else if (sharedLoginTitle && sharedSchoolLoginRequested()) {
  sharedLoginTitle.textContent = "School Dashboard sign-in";
  document.getElementById("signin-badge").textContent = "Scholyn for schools";
  document.getElementById("signin-intro").textContent = "Use the email and password registered for your school account.";
  document.getElementById("signin-create").hidden = true;
  document.getElementById("signin-school-return").hidden = false;
  document.title = "School Dashboard Sign In | Scholyn";
}

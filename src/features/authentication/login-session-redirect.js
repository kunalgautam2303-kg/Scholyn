"use strict";

let loginSessionCheck = null;

window.addEventListener("DOMContentLoaded", () => { verifyExistingLoginSession(); }, { once: true });
window.addEventListener("pageshow", () => { verifyExistingLoginSession(); });

async function verifyExistingLoginSession() {
  if (window.SCHOLYN_PAGES_PREVIEW) return;
  if (loginSessionCheck) return loginSessionCheck;
  loginSessionCheck = runVerifiedSessionCheck().finally(() => { loginSessionCheck = null; });
  return loginSessionCheck;
}

async function runVerifiedSessionCheck() {
  setLoginCheckState(true, "Checking your persistent session…");

  try {
    if (window.ScholynAuthPersistenceReady) {
      await Promise.race([
        window.ScholynAuthPersistenceReady,
        new Promise(resolve => setTimeout(resolve, 5000))
      ]);
    }

    const backend = await waitForBackend();
    if (!backend?.getCurrentSession) {
      setLoginCheckState(false, "Your saved session is preserved. Sign in only if you intentionally signed out.");
      return;
    }

    const session = await backend.getCurrentSession();
    if (!session?.uid) {
      clearCachedSession();
      setLoginCheckState(false, "");
      return;
    }

    let next;
    try {
      next = window.resolveSharedSignInDestination
        ? await window.resolveSharedSignInDestination(backend, session)
        : (session.role ? (typeof window.getRedirectUrl === "function" ? window.getRedirectUrl(session) : safeNextUrl() || dashboardFor(session.role)) : "");
    } catch (error) {
      // Stay on the form so an existing account can switch when the selected context is unavailable.
      setLoginCheckState(false, error.message, true);
      return;
    }
    if (session.role) cacheVerifiedSession(session);
    else clearCachedSession();
    if (next) location.replace(next);
    else setLoginCheckState(false, "");

  } catch (error) {
    console.warn("Existing Scholyn session check failed.", error);
    setLoginCheckState(false, "Your saved session was not cleared. Retry when your connection is stable.");
  }
}

function waitForBackend() {
  if (window.ScholynFirebase) return Promise.resolve(window.ScholynFirebase);
  return new Promise(resolve => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      window.removeEventListener("scholyn-firebase-ready", onReady);
      resolve(window.ScholynFirebase || null);
    };
    const onReady = () => finish();
    const timeout = setTimeout(finish, 6000);
    window.addEventListener("scholyn-firebase-ready", onReady, { once: true });
    if (window.ScholynFirebase) finish();
  });
}

function safeNextUrl() {
  const value = new URLSearchParams(location.search).get("next");
  if (!value) return "";
  try {
    const url = new URL(value, location.href);
    if (url.origin !== location.origin) return "";
    if (url.pathname.includes("/auth/login.html")) return "";
    return url.href;
  } catch {
    return "";
  }
}

function dashboardFor(role) {
  const normalized = normalizeRole(role);
  return {
    admin: "../dashboard/dashboard.html",
    school: "../school/dashboard.html",
    counselor: "../counselor/dashboard.html",
    student: "../student/dashboard.html"
  }[normalized] || "../student/dashboard.html";
}

function normalizeRole(role) {
  const value = String(role || "").toLowerCase();
  return value === "schoolcounselor" || value === "school-counselor" ? "counselor" : value;
}

function cacheVerifiedSession(session) {
  if (!window.localStorage || typeof window.localStorage.setItem !== "function") return;
  const { password, passwordHash, salt, ...safeSession } = session;
  try {
    window.localStorage.setItem("scholynPrototypeSession", JSON.stringify({
      ...safeSession,
      savedAt: new Date().toISOString()
    }));
  } catch {}
}

function clearCachedSession() {
  try {
    if (window.localStorage && typeof window.localStorage.removeItem === "function") {
      window.localStorage.removeItem("scholynPrototypeSession");
    }
  } catch {}
}

function setLoginCheckState(checking, message, denied = false) {
  document.documentElement.classList.toggle("scholyn-login-checking", Boolean(checking));
  const target = document.getElementById("loginSessionStatus");
  if (target) {
    target.hidden = !message;
    target.toggleAttribute("data-denied", denied);
    target.textContent = message || "";
  }
  const form = document.getElementById("loginForm");
  if (form) form.toggleAttribute("aria-busy", Boolean(checking));
}

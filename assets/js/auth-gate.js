"use strict";

const SESSION_KEY = "scholynPrototypeSession";
let gateDone = false;
let gatePromise = null;

const publicLibraryPaths = [
  "/", "/index.html", "/careers/", "/careers/index.html", "/careers/details.html",
  "/careers/exams.html", "/careers/exam.html", "/universities/", "/universities/index.html",
  "/universities/details.html", "/campus/", "/campus/index.html"
];

const protectedPathRules = [
  { match: "/student/", roles: ["student", "admin"] },
  { match: "/school/dashboard", roles: ["school", "admin"] },
  { match: "/counselor/dashboard", roles: ["counselor", "admin"] },
  { match: "/dashboard/", roles: ["admin"] },
  { match: "/auth/account.html", roles: ["student", "counselor", "school", "admin"] },
  { match: "/assessment/", roles: ["student", "counselor", "school", "admin"] },
  { match: "/careers/guides.html", roles: ["student", "counselor", "school", "admin"] },
  { match: "/careers/guide.html", roles: ["student", "counselor", "school", "admin"] },
  { match: "/careers/stream-guide.html", roles: ["student", "counselor", "school", "admin", "career-guide"] },
  { match: "/counselor-academy/", roles: [] },
  { match: "/school-connect/", roles: ["school", "admin"] },
  { match: "/university-connect/", roles: ["admin"] }
];

const paidToolPaths = [
  "/assessment/",
  "/careers/guides.html",
  "/careers/guide.html",
  "/careers/stream-guide.html",
  "/counselor-academy/",
  "/school-connect/"
];

if (document.readyState === "loading" || typeof document.readyState !== "string") {
  document.addEventListener("DOMContentLoaded", bootGate, { once: true });
} else {
  setTimeout(bootGate, 0);
}
window.addEventListener("scholyn-firebase-ready", scheduleGate);

function bootGate() {
  if ((document.body?.dataset.authGate || modeFromPath()) === "protected") installGateOverlay();
  scheduleGate();
}

function scheduleGate() {
  if (gateDone) return gatePromise;
  if (!gatePromise) gatePromise = runGate().finally(() => { if (!gateDone) gatePromise = null; });
  return gatePromise;
}

async function runGate() {
  if (gateDone) return;
  const mode = document.body?.dataset.authGate || modeFromPath();
  const session = await readSession();

  if (mode === "protected") {
    if (!session) return redirectToLogin();

    const roles = rolesForPath(location.pathname);
    if (roles.length && !roles.includes(session.role)) {
      gateDone = true;
      showRoleMessage(session, roles);
      return;
    }

    const integrityTarget = requiredIntegrityRoute(session, location.pathname);
    if (integrityTarget) {
      gateDone = true;
      showIntegrityRedirect(session, integrityTarget);
      setTimeout(() => location.replace(integrityTarget), 500);
      return;
    }
  }

  if (mode === "home") setupHome(session);
  markProtectedLinks(session);
  applySessionUi(session);
  publishVerifiedSession(session);
  releaseGateOverlay();
  gateDone = true;
}

function publishVerifiedSession(session) {
  window.ScholynVerifiedSession = session || null;
  if (typeof CustomEvent === "function" && typeof window.dispatchEvent === "function") {
    window.dispatchEvent(new CustomEvent("scholyn-auth-ready", { detail: { session: session || null } }));
  }
}

function requiredIntegrityRoute(session, pathname) {
  const role = normalizeRole(session.role);
  const profile = session.profile || {};
  const path = cleanPath(pathname);
  const isAccountPage = path.includes("/auth/account.html");
  const isOwnDashboard = (role === "student" && path.includes("/student/dashboard"))
    || (role === "school" && path.includes("/school/dashboard"))
    || (role === "counselor" && path.includes("/counselor/dashboard"))
    || (role === "admin" && path.includes("/dashboard/"));

  if (isAccountPage) return "";
  if (profile.accountStatus === "deletion_requested") return rel("auth/account.html");
  if (role === "career-guide" && path === "/careers/stream-guide.html") return "";
  if (isOwnDashboard) return "";

  if (role === "student" && ((profile.emailVerified !== true && profile.mobileVerified !== true) || profile.accountStatus !== "active")) {
    return rel("student/dashboard.html");
  }
  if (role === "counselor" && profile.accountStatus !== "active") {
    return rel("counselor/dashboard.html");
  }
  if (role === "school" && profile.accountStatus !== "active") {
    return rel("school/dashboard.html");
  }

  if (role !== "admin" && isPaidToolPath(path) && profile.entitlementActive !== true) {
    return dashboardFor(role);
  }
  return "";
}

function isPaidToolPath(pathname) {
  const path = cleanPath(pathname);
  return paidToolPaths.some(match => path.includes(match));
}

function modeFromPath() {
  const p = cleanPath(location.pathname);
  if (publicLibraryPaths.includes(p)) return p === "/" || p.endsWith("/index.html") ? "home" : "public";
  if (protectedPathRules.some(rule => p.includes(rule.match))) return "protected";
  return "public";
}

function rolesForPath(pathname) {
  const p = cleanPath(pathname);
  const rule = protectedPathRules.find(item => p.includes(item.match));
  return rule ? rule.roles : [];
}

async function readSession() {
  if (isLocalDevelopment()) {
    const local = readPersistedSession();
    if (local?.role && local?.uid && String(local.provider || "").includes("local")) return normalize(local);
  }

  const backend = await waitBackend();
  if (backend?.getCurrentSession) {
    try {
      const session = await backend.getCurrentSession();
      if (cleanPath(location.pathname) === "/careers/stream-guide.html"
          && session?.profile?.accountStatus !== "deletion_requested"
          && (!session?.role || requiredIntegrityRoute(session, location.pathname))) {
        const guidance = await backend.getCareerGuideSession?.().catch(() => null);
        if (guidance?.uid && guidance.role === "career-guide") return normalize(guidance);
      }
      if (session?.role && session?.uid) {
        persistSession(session);
        return normalize(session);
      }
      clearPersistedSession();
      return null;
    } catch (error) {
      console.warn("Could not verify the current Scholyn session.", error);
      return null;
    }
  }

  if (!isLocalDevelopment()) return null;
  const persisted = readPersistedSession();
  return persisted?.role && persisted?.uid ? normalize(persisted) : null;
}

function readPersistedSession() {
  try {
    if (!window.localStorage || typeof window.localStorage.getItem !== "function") return null;
    const session = JSON.parse(window.localStorage.getItem(SESSION_KEY) || "null");
    return session && typeof session === "object" ? session : null;
  } catch {
    return null;
  }
}

function persistSession(session) {
  if (!session?.uid || !session?.role) return;
  if (!window.localStorage || typeof window.localStorage.setItem !== "function") return;
  const { password, passwordHash, salt, ...safeSession } = session;
  try {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify({
      ...safeSession,
      savedAt: safeSession.savedAt || new Date().toISOString()
    }));
  } catch (error) {
    console.warn("Could not persist Scholyn session", error);
  }
}

function clearPersistedSession() {
  try {
    if (window.localStorage && typeof window.localStorage.removeItem === "function") {
      window.localStorage.removeItem(SESSION_KEY);
    }
  } catch {}
}

function normalize(session) {
  return { ...session, role: normalizeRole(session.role) };
}

function normalizeRole(role) {
  const value = String(role || "").trim().toLowerCase().replace(/\s+/g, "");
  if (["schoolcounselor", "school-counselor", "schoolcounsellor", "school-counsellor", "counsellor"].includes(value)) return "counselor";
  if (["student", "studentuser", "learner"].includes(value)) return "student";
  if (["school", "schoolaccount"].includes(value)) return "school";
  if (["admin", "administrator"].includes(value)) return "admin";
  return value;
}

function waitBackend() {
  if (window.ScholynFirebase) return Promise.resolve(window.ScholynFirebase);
  return new Promise(resolve => {
    let settled = false;
    const finish = backend => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      window.removeEventListener("scholyn-firebase-ready", onReady);
      resolve(backend || null);
    };
    const onReady = () => finish(window.ScholynFirebase);
    const timeout = setTimeout(() => finish(window.ScholynFirebase), 8000);
    window.addEventListener("scholyn-firebase-ready", onReady, { once: true });
    if (window.ScholynFirebase) finish(window.ScholynFirebase);
  });
}

function redirectToLogin() {
  gateDone = true;
  clearPersistedSession();
  updateGateOverlay("Your session is not active. Opening sign in…");
  location.replace(loginUrl());
}

function setupHome(session) {
  if (!session?.role) return;
  document.querySelectorAll(".desktop-btn,.mobile-menu .btn-primary,#getStartedBtn2").forEach(anchor => {
    anchor.href = dashboardFor(session.role);
    anchor.textContent = "Open Dashboard";
  });
}

function markProtectedLinks(session) {
  document.querySelectorAll("a[href]").forEach(anchor => {
    const href = anchor.getAttribute("href") || "";
    if (!isProtected(href)) return;
    if (!session) {
      anchor.setAttribute("data-login-required", "true");
      anchor.addEventListener("click", event => {
        event.preventDefault();
        location.href = loginUrl(href);
      });
    }
  });
}

function applySessionUi(session) {
  if (!session?.role) return;
  const dashboard = dashboardFor(session.role);
  document.querySelectorAll("[data-session-dashboard]").forEach(anchor => {
    anchor.href = dashboard;
    if (anchor.dataset.sessionDashboardLabel !== "keep") anchor.textContent = "Dashboard";
  });
  document.querySelectorAll("[data-session-email]").forEach(target => {
    target.textContent = session.email || session.displayName || "Signed in";
  });
}

function isProtected(href) {
  try {
    const p = cleanPath(new URL(href, location.href).pathname);
    return protectedPathRules.some(rule => p.includes(rule.match));
  } catch {
    return false;
  }
}

function cleanPath(pathname) {
  return String(pathname || "/").toLowerCase().replace(/\\/g, "/");
}

function dashboardFor(role) {
  return rel({
    admin: "dashboard/dashboard.html",
    school: "school/dashboard.html",
    counselor: "counselor/dashboard.html",
    student: "student/dashboard.html"
  }[normalizeRole(role)] || "student/dashboard.html");
}

function loginUrl(nextHref = location.href) {
  const next = new URL(nextHref, location.href);
  const dedicated = next.origin === location.origin && cleanPath(next.pathname) === "/careers/stream-guide.html";
  const url = new URL(rel(dedicated ? "auth/student-guide-login.html" : "auth/login.html"));
  url.searchParams.set("next", next.href);
  return url.href;
}

function rel(path) {
  return new URL(`/${String(path).replace(/^\//, "")}`, location.origin).href;
}

function installGateOverlay() {
  if (!document.body || document.getElementById("scholynAuthOverlay")) return;
  const style = document.createElement("style");
  style.id = "scholynAuthOverlayStyle";
  style.textContent = `
    #scholynAuthOverlay{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:24px;background:#f8fafc;font-family:Poppins,system-ui,sans-serif;color:#0f172a}
    #scholynAuthOverlay .gate-card{width:min(430px,100%);padding:28px;border:1px solid #dbe4f0;border-radius:22px;background:#fff;box-shadow:0 24px 70px rgba(15,23,42,.12);text-align:center}
    #scholynAuthOverlay .gate-spinner{width:38px;height:38px;margin:0 auto 16px;border:4px solid #dbeafe;border-top-color:#2563eb;border-radius:50%;animation:scholynSpin .8s linear infinite}
    #scholynAuthOverlay strong{display:block;margin-bottom:6px;font-size:1.05rem}#scholynAuthOverlay p{margin:0;color:#64748b;font-size:.9rem;line-height:1.55}
    @keyframes scholynSpin{to{transform:rotate(360deg)}}
  `;
  if (document.head && typeof document.head.appendChild === "function") document.head.appendChild(style);
  const overlay = document.createElement("div");
  overlay.id = "scholynAuthOverlay";
  overlay.innerHTML = '<div class="gate-card"><div class="gate-spinner"></div><strong>Opening Scholyn</strong><p id="scholynAuthOverlayMessage">Checking your secure session…</p></div>';
  if (document.body && typeof document.body.appendChild === "function") document.body.appendChild(overlay);
}

function updateGateOverlay(message) {
  const target = document.getElementById("scholynAuthOverlayMessage");
  if (target) target.textContent = message;
}

function releaseGateOverlay() {
  document.getElementById("scholynAuthOverlay")?.remove();
  document.getElementById("scholynAuthOverlayStyle")?.remove();
}

function showRoleMessage(session, roles) {
  releaseGateOverlay();
  document.body.innerHTML = `<main class="auth-blocked-page"><section class="auth-blocked-card"><h1>Access restricted</h1><p>This page is for ${roles.join(" or ")} accounts.</p><a class="btn-primary" href="${dashboardFor(session.role)}">Open My Dashboard</a></section></main>`;
}

function showIntegrityRedirect(session, href) {
  releaseGateOverlay();
  document.body.innerHTML = `<main class="auth-blocked-page"><section class="auth-blocked-card"><h1>Account verification required</h1><p>Complete the required Scholyn account verification before opening this private feature.</p><a class="btn-primary" href="${href}">Continue</a></section></main>`;
}

function isLocalDevelopment() {
  return ["localhost", "127.0.0.1", "::1"].includes(location.hostname);
}

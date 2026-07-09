"use strict";

let gateDone = false;
document.addEventListener("DOMContentLoaded", runGate);
window.addEventListener("scholyn-firebase-ready", runGate, { once: true });

const publicLibraryPaths = ["/","/index.html","/careers/","/careers/index.html","/careers/details.html","/careers/exams.html","/careers/exam.html","/universities/","/universities/index.html","/universities/details.html","/campus/","/campus/index.html"];
const protectedPathRules = [
  { match: "/student/", roles: ["student", "admin"] },
  { match: "/school/dashboard", roles: ["school", "admin"] },
  { match: "/counselor/dashboard", roles: ["counselor", "admin"] },
  { match: "/dashboard/", roles: ["admin"] },
  { match: "/assessment/", roles: ["student", "counselor", "school", "admin"] },
  { match: "/careers/guides.html", roles: ["student", "counselor", "school", "admin"] },
  { match: "/careers/guide.html", roles: ["student", "counselor", "school", "admin"] },
  { match: "/counselor-academy/", roles: ["counselor", "school", "admin"] },
  { match: "/school-connect/", roles: ["school", "admin"] },
  { match: "/university-connect/", roles: ["admin"] }
];

async function runGate() {
  if (gateDone) return;
  gateDone = true;
  const mode = document.body?.dataset.authGate || modeFromPath();
  const session = await readSession();
  if (mode === "protected") {
    if (!session) { location.replace(loginUrl()); return; }
    const roles = rolesForPath(location.pathname);
    if (roles.length && !roles.includes(session.role)) { showRoleMessage(session, roles); return; }
  }
  if (mode === "home") setupHome(session);
  markProtectedLinks(session);
}

function modeFromPath() { const p = cleanPath(location.pathname); if (publicLibraryPaths.includes(p)) return p === "/" || p.endsWith("/index.html") ? "home" : "public"; if (protectedPathRules.some(rule => p.includes(rule.match))) return "protected"; return "public"; }
function rolesForPath(pathname) { const p = cleanPath(pathname); const rule = protectedPathRules.find(item => p.includes(item.match)); return rule ? rule.roles : []; }
async function readSession() { const backend = await waitBackend(); if (backend?.getCurrentSession) { try { const s = await backend.getCurrentSession(); return s?.role ? normalize(s) : null; } catch (e) { console.warn(e); return null; } } if (!isLocalDevelopment()) return null; try { const s = JSON.parse(localStorage.getItem("scholynPrototypeSession") || "null"); return s?.role ? normalize(s) : null; } catch (e) { return null; } }
function normalize(s) { let role = String(s.role || "").toLowerCase(); if (role === "schoolcounselor" || role === "school-counselor") role = "counselor"; return { ...s, role }; }
function waitBackend() { if (window.ScholynFirebase) return Promise.resolve(window.ScholynFirebase); return new Promise(resolve => { const t = setTimeout(() => resolve(window.ScholynFirebase), 1000); window.addEventListener("scholyn-firebase-ready", () => { clearTimeout(t); resolve(window.ScholynFirebase); }, { once: true }); }); }

function setupHome(session) {
  if (!session?.role) return;
  document.querySelectorAll(".desktop-btn,.mobile-menu .btn-primary,#getStartedBtn2").forEach(a => { a.href = dashboardFor(session.role); a.textContent = "Open Dashboard"; });
  const nav = document.querySelector(".nav-container");
  if (nav && !document.getElementById("homeLogoutBtn")) {
    const logout = document.createElement("button");
    logout.id = "homeLogoutBtn";
    logout.textContent = "Logout";
    logout.className = "btn-outline";
    logout.style.marginLeft = "10px";
    logout.addEventListener("click", async () => {
      try { await window.ScholynFirebase?.signOut?.(); } catch (e) {}
      localStorage.removeItem("scholynPrototypeSession");
      location.href = rel("index.html");
    });
    nav.appendChild(logout);
  }
}

function markProtectedLinks(session) { document.querySelectorAll("a[href]").forEach(a => { const h = a.getAttribute("href") || ""; if (!isProtected(h)) return; if (!session) { a.setAttribute("data-login-required", "true"); a.addEventListener("click", e => { e.preventDefault(); showLoginPrompt(h); }); } }); }
function isProtected(href) { try { const u = new URL(href, location.href); const p = cleanPath(u.pathname); return protectedPathRules.some(rule => p.includes(rule.match)); } catch (e) { return false; } }
function cleanPath(pathname) { return String(pathname || "/").toLowerCase().replace(/\\/g, "/"); }
function dashboardFor(role) { return rel({ admin: "dashboard/dashboard.html", school: "school/dashboard.html", counselor: "counselor/dashboard.html", student: "student/dashboard.html" }[role] || "student/dashboard.html"); }
function loginUrl(nextHref = location.href) { const u = new URL(rel("auth/login.html")); u.searchParams.set("next", new URL(nextHref, location.href).href); return u.href; }
function rel(path) { return new URL(path, location.origin + location.pathname.replace(/[^/]*$/, "")).href; }
function showLoginPrompt(nextHref) { location.href = loginUrl(nextHref || location.href); }
function showRoleMessage(session, roles) { document.body.innerHTML = `<main class="auth-blocked-page"><section class="auth-blocked-card"><h1>Access restricted</h1><p>This page is for ${roles.join(" or ")} accounts.</p><a class="btn-primary" href="${dashboardFor(session.role)}">Open My Dashboard</a></section></main>`; }
function isLocalDevelopment() { return ["localhost", "127.0.0.1", "::1"].includes(location.hostname); }

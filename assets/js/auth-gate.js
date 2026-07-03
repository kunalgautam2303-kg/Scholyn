/* ==========================================================
   Scholyn Auth Gate
========================================================== */

"use strict";

document.addEventListener("DOMContentLoaded", initializeAuthGate);
window.addEventListener("scholyn-firebase-ready", initializeAuthGate, { once: true });

let authGateInitialized = false;

async function initializeAuthGate() {
    if (authGateInitialized) return;
    authGateInitialized = true;

    const backend = await waitForScholynBackend();
    const session = backend?.getCurrentSession ? await backend.getCurrentSession() : readStoredSession();
    const mode = getAuthGateMode();

    if (mode === "protected" && !session) {
        window.location.replace(buildAuthUrl("auth/login.html"));
        return;
    }

    if (mode === "protected" && (session.needsProfile || !session.role)) {
        window.location.replace(buildAuthUrl("auth/role-selection.html", {
            completeProfile: "1"
        }));
        return;
    }

    if (mode === "protected" && !canAccessCurrentRoute(session)) {
        renderBlockedAccess(session);
        return;
    }

    if (mode === "home") {
        configureHomeAuth(session);
    }
}

function getAuthGateMode() {
    const explicitMode = document.body?.dataset.authGate;
    if (explicitMode) return explicitMode;

    const path = window.location.pathname.replace(/\\/g, "/").toLowerCase();

    if (
        path.includes("/student/") ||
        path.includes("/admin/") ||
        path.includes("/school/dashboard") ||
        path.includes("/counselor/") ||
        path.includes("/school-connect/") ||
        path.includes("/university/dashboard") ||
        path.includes("/university-connect/")
    ) {
        return "protected";
    }

    if (path.endsWith("/") || path.endsWith("/index.html")) return "home";

    return "public";
}

function configureHomeAuth(session) {
    wireProtectedHomeLinks(session);

    if (session) {
        updateHomeAccountCtas(session);
        return;
    }

    showHomeLoginPrompt();
}

function wireProtectedHomeLinks(session) {
    document.querySelectorAll("a[href]").forEach(link => {
        const href = link.getAttribute("href") || "";
        if (!isProtectedHref(href)) return;

        if (session) {
            return;
        }

        link.addEventListener("click", event => {
            event.preventDefault();
            showHomeLoginPrompt(href);
        });
    });
}

function updateHomeAccountCtas(session) {
    if (session.needsProfile || !session.role) {
        document.querySelectorAll(".desktop-btn, .mobile-menu .btn-primary, #getStartedBtn2").forEach(link => {
            link.setAttribute("href", buildAuthUrl("auth/role-selection.html", { completeProfile: "1" }));
            link.textContent = "Complete Profile";
        });
        ensureHomeLogoutButton(session);
        return;
    }

    const dashboardUrl = getDashboardUrlForRole(session.role);
    const label = session.displayName ? `Hi, ${session.displayName.split(" ")[0]}` : "Open Dashboard";

    document.querySelectorAll(".desktop-btn, .mobile-menu .btn-primary, #getStartedBtn2").forEach(link => {
        link.setAttribute("href", dashboardUrl);
        link.textContent = label;
    });

    ensureHomeLogoutButton(session);
}

function ensureHomeLogoutButton(session) {
    if (!session || document.getElementById("homeLogoutBtn")) return;

    const desktopButton = document.querySelector(".desktop-btn");
    const desktopLogout = document.createElement("button");
    desktopLogout.id = "homeLogoutBtn";
    desktopLogout.className = "home-logout-btn";
    desktopLogout.type = "button";
    desktopLogout.innerHTML = '<i class="bi bi-box-arrow-right"></i> Logout';
    desktopLogout.addEventListener("click", signOutAndGoHome);
    desktopButton?.insertAdjacentElement("afterend", desktopLogout);

    const mobileNav = document.querySelector(".mobile-menu nav");
    if (mobileNav && !document.getElementById("mobileLogoutBtn")) {
        const mobileLogout = document.createElement("button");
        mobileLogout.id = "mobileLogoutBtn";
        mobileLogout.className = "mobile-logout-btn";
        mobileLogout.type = "button";
        mobileLogout.innerHTML = '<i class="bi bi-box-arrow-right"></i> Logout';
        mobileLogout.addEventListener("click", signOutAndGoHome);
        mobileNav.appendChild(mobileLogout);
    }
}

async function signOutAndGoHome() {
    const backend = await waitForScholynBackend();

    try {
        if (backend?.signOut) {
            await backend.signOut();
        }
    }
    catch (error) {
        console.warn("Could not sign out", error);
    }

    localStorage.removeItem("scholynPrototypeSession");
    window.location.href = buildAuthUrl("index.html");
}

function canAccessCurrentRoute(session) {
    const allowedRoles = getAllowedRolesForPath(window.location.pathname);
    if (!allowedRoles.length) return true;
    return allowedRoles.includes(session?.role);
}

function getRequiredRoleForPath(pathname) {
    const roles = getAllowedRolesForPath(pathname);
    return roles[0] || "";
}

function getAllowedRolesForPath(pathname) {
    const path = String(pathname || "").replace(/\\/g, "/").toLowerCase();

    if (path.includes("/student/")) return ["student"];
    if (path.includes("/admin/")) return ["admin"];
    if (path.includes("/school/dashboard")) return ["school"];
    if (path.includes("/counselor/")) return ["counselor"];
    if (path.includes("/school-connect/")) return ["school", "admin"];
    if (path.includes("/university/dashboard") || path.includes("/university-connect/")) return ["admin"];

    return [];
}

function renderBlockedAccess(session) {
    const allowedRoles = getAllowedRolesForPath(window.location.pathname);
    const roleLabel = allowedRoles.map(getRoleLabel).join(" or ") || "Premium";
    const currentRole = getRoleLabel(session?.role || "student");
    const dashboardUrl = buildAuthUrl(getDashboardUrlForRole(session?.role || "student"));
    const allowedCopy = allowedRoles.length > 1
        ? `${roleLabel} accounts`
        : `verified ${roleLabel.toLowerCase()} accounts`;

    document.body.innerHTML = `
        <main class="auth-blocked-page">
            <section class="auth-blocked-card">
                <div class="auth-blocked-logo">
                    <img src="${escapeAttribute(buildAuthUrl("assets/images/logo.png"))}" alt="Scholyn">
                </div>
                <span><i class="bi bi-gem"></i> Premium role required</span>
                <h1>${escapeHTML(roleLabel)} access is required</h1>
                <p>You are logged in as ${escapeHTML(currentRole)}. This workspace is reserved for ${escapeHTML(allowedCopy)}. Open your own dashboard, or create the correct role account to continue.</p>
                <div class="auth-blocked-actions">
                    <a class="btn-primary" href="${escapeAttribute(dashboardUrl)}">Open My Dashboard</a>
                    <a class="btn-outline" href="${escapeAttribute(buildAuthUrl("auth/role-selection.html"))}">Create Premium Account</a>
                </div>
            </section>
        </main>
    `;
}

function getRoleLabel(role) {
    const labels = {
        student: "Student",
        admin: "Admin",
        school: "School",
        counselor: "School Counselor",
        schoolConnect: "School Connect"
    };
    return labels[role] || "Account";
}

function showHomeLoginPrompt(redirectHref = "") {
    const existing = document.getElementById("authGateOverlay");
    if (existing) {
        existing.classList.add("active");
        return;
    }

    const overlay = document.createElement("div");
    overlay.id = "authGateOverlay";
    overlay.className = "auth-gate-overlay active";
    overlay.innerHTML = `
        <div class="auth-gate-card">
            <span><i class="bi bi-shield-lock-fill"></i> Login required</span>
            <h2>Sign in to continue with Scholyn</h2>
            <p>Create an account or log in to save your school-linked profile, dashboard data, counselor sessions and guidance activity.</p>
            <div class="auth-gate-actions">
                <a class="btn-primary" href="${escapeAttribute(buildAuthUrl("auth/login.html"))}">
                    Login
                </a>
                <a class="btn-outline" href="${escapeAttribute(buildAuthUrl("auth/role-selection.html"))}">
                    Create Account
                </a>
            </div>
            <a class="auth-gate-link" href="careers/index.html">Explore public Career Library</a>
        </div>
    `;

    document.body.appendChild(overlay);
}

function isProtectedHref(href) {
    return [
        "student/dashboard.html",
        "admin/dashboard.html",
        "school/dashboard.html",
        "counselor/dashboard.html",
        "school-connect/index.html"
    ].some(path => href.includes(path));
}

function getDashboardUrlForRole(role) {
    const routes = {
        admin: "admin/dashboard.html",
        student: "student/dashboard.html",
        school: "school/dashboard.html",
        counselor: "counselor/dashboard.html"
    };

    return routes[role] || routes.student;
}

function buildAuthUrl(path, params = {}) {
    const root = getSiteRootUrl();
    const url = new URL(path, root);

    Object.entries(params).forEach(([key, value]) => {
        if (value) url.searchParams.set(key, value);
    });

    return url.href;
}

function getSiteRootUrl() {
    const script = document.currentScript || document.querySelector('script[src$="assets/js/auth-gate.js"]');
    if (script?.src) {
        return script.src.replace(/assets\/js\/auth-gate\.js(?:\?.*)?$/, "");
    }

    return new URL("./", window.location.href).href;
}

function toAbsoluteUrl(href) {
    return new URL(href, getSiteRootUrl()).href;
}

function readStoredSession() {
    try {
        return JSON.parse(localStorage.getItem("scholynPrototypeSession") || "null");
    }
    catch (error) {
        return null;
    }
}

async function waitForScholynBackend() {
    if (window.ScholynFirebase) return window.ScholynFirebase;

    return new Promise(resolve => {
        const timeout = window.setTimeout(() => resolve(window.ScholynFirebase), 1200);
        window.addEventListener("scholyn-firebase-ready", () => {
            window.clearTimeout(timeout);
            resolve(window.ScholynFirebase);
        }, { once: true });
    });
}

function escapeAttribute(value) {
    return escapeHTML(value)
        .replace(/"/g, "&quot;")
        .replace(/`/g, "&#096;");
}

function escapeHTML(value) {
    return String(value || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

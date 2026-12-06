"use strict";

(function protectScholynPrivatePages() {
  const LOGIN_PATH = "auth/login.html";
  const SESSION_KEY = "scholynPrototypeSession";
  const script = document.currentScript;
  const loginUrl = script?.dataset.loginUrl || resolveLoginUrl();
  const pageType = script?.dataset.pageType || "private resource";
  const assetBase = script?.src ? new URL("./", script.src) : new URL("/assets/js/", window.location.origin);
  let finished = false;

  document.documentElement.classList.add("scholyn-auth-checking");
  injectGuardStyles();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run, { once: true });
  else run();

  async function run() {
    if (finished) return;
    finished = true;
    const session = await secureSession();
    if (session?.uid && session?.role) {
      document.documentElement.classList.remove("scholyn-auth-checking");
      document.documentElement.classList.add("scholyn-authenticated");
      return;
    }

    localStorage.removeItem(SESSION_KEY);
    const next = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    const redirectTarget = new URL(loginUrl, window.location.href);
    redirectTarget.searchParams.set("next", next);
    showRedirectNotice(pageType, redirectTarget.href);
    window.setTimeout(() => window.location.replace(redirectTarget.href), 700);
  }

  async function secureSession() {
    const localSession = readPersistedSession();
    if (localSession?.uid && localSession?.role) return localSession;

    try {
      const backend = await ensureFirebaseBackend();
      if (!backend?.getCurrentSession) return null;
      const session = await backend.getCurrentSession();
      if (session?.uid && session?.role) {
        persistSession(session);
        return session;
      }
    }
    catch (error) {
      console.warn("Could not verify the current Scholyn session.", error);
    }
    return null;
  }

  function readPersistedSession() {
    if (!["localhost", "127.0.0.1", "::1"].includes(window.location.hostname)) return null;
    try {
      const session = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
      return session && typeof session === "object" ? session : null;
    }
    catch {
      return null;
    }
  }

  function persistSession(session) {
    if (!session?.uid || !session?.role) return;
    const { password, passwordHash, salt, ...safeSession } = session;
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify({ ...safeSession, savedAt: safeSession.savedAt || new Date().toISOString() }));
    }
    catch (error) {
      console.warn("Could not cache the verified Scholyn session.", error);
    }
  }

  async function ensureFirebaseBackend() {
    if (window.ScholynFirebase) return window.ScholynFirebase;

    if (!window.SCHOLYN_FIREBASE_CONFIG) {
      await loadRuntimeScript("scholyn-auth-dynamic-config", new URL("firebase-config.js", assetBase).href, false);
    }

    if (!window.ScholynFirebase) {
      await loadRuntimeScript("scholyn-auth-dynamic-service", new URL("firebase-service.js", assetBase).href, true);
    }

    return waitForBackend();
  }

  function loadRuntimeScript(id, src, module) {
    const existing = document.getElementById(id);
    if (existing) {
      if (existing.dataset.loaded === "true") return Promise.resolve();
      return new Promise((resolve, reject) => {
        existing.addEventListener("load", resolve, { once: true });
        existing.addEventListener("error", reject, { once: true });
      });
    }

    return new Promise((resolve, reject) => {
      const runtimeScript = document.createElement("script");
      runtimeScript.id = id;
      runtimeScript.src = src;
      if (module) runtimeScript.type = "module";
      runtimeScript.addEventListener("load", () => {
        runtimeScript.dataset.loaded = "true";
        resolve();
      }, { once: true });
      runtimeScript.addEventListener("error", () => reject(new Error(`Could not load ${src}`)), { once: true });
      document.head.appendChild(runtimeScript);
    });
  }

  function waitForBackend() {
    if (window.ScholynFirebase) return Promise.resolve(window.ScholynFirebase);
    return new Promise(resolve => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeout);
        window.removeEventListener("scholyn-firebase-ready", onReady);
        resolve(window.ScholynFirebase || null);
      };
      const onReady = () => finish();
      const timeout = window.setTimeout(finish, 12000);
      window.addEventListener("scholyn-firebase-ready", onReady, { once: true });
      if (window.ScholynFirebase) finish();
    });
  }

  function resolveLoginUrl() {
    const depth = window.location.pathname.split("/").filter(Boolean).length - 1;
    const prefix = depth > 0 ? "../".repeat(depth) : "";
    return `${prefix}${LOGIN_PATH}`;
  }

  function injectGuardStyles() {
    const style = document.createElement("style");
    style.textContent = `
      html.scholyn-auth-checking body > * { display: none !important; }
      html.scholyn-auth-checking body .scholyn-auth-gate { display: grid !important; }
      .scholyn-auth-gate { min-height: 100vh; place-items: center; padding: 32px; background: #f8fafc; font-family: Poppins, Arial, sans-serif; color: #0f172a; }
      .scholyn-auth-gate-card { width: min(460px, 100%); padding: 32px; border-radius: 24px; background: #fff; box-shadow: 0 22px 60px rgba(15,23,42,.12); border: 1px solid rgba(148,163,184,.28); text-align: center; }
      .scholyn-auth-gate-card h1 { font-size: 1.45rem; margin-bottom: 10px; }
      .scholyn-auth-gate-card p { color: #475569; margin-bottom: 20px; line-height: 1.6; }
      .scholyn-auth-gate-card a { display: inline-flex; align-items: center; justify-content: center; min-height: 46px; padding: 0 22px; border-radius: 999px; background: #2563eb; color: #fff; font-weight: 700; text-decoration: none; }
    `;
    document.head.appendChild(style);
  }

  function showRedirectNotice(type, href) {
    const gate = document.createElement("main");
    gate.className = "scholyn-auth-gate";
    gate.innerHTML = `<section class="scholyn-auth-gate-card"><h1>Login required</h1><p>${escapeHTML(type)} is available after login. Career, college and exam search remain free for public discovery.</p><a href="${escapeHTML(href)}">Continue to Login</a></section>`;
    document.body.prepend(gate);
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
  }
})();

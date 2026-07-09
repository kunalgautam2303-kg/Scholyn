"use strict";

(function protectScholynPrivatePages() {
  const LOGIN_PATH = "auth/login.html";
  const script = document.currentScript;
  const loginUrl = script?.dataset.loginUrl || resolveLoginUrl();
  const pageType = script?.dataset.pageType || "private resource";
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

    const next = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    const redirectTarget = new URL(loginUrl, window.location.href);
    redirectTarget.searchParams.set("next", next);
    showRedirectNotice(pageType, redirectTarget.href);
    window.setTimeout(() => window.location.replace(redirectTarget.href), 700);
  }

  async function secureSession() {
    const backend = await waitForBackend();
    if (backend?.getCurrentSession) {
      try {
        return await backend.getCurrentSession();
      } catch (error) {
        console.warn("Could not verify the current session.", error);
        return null;
      }
    }
    if (!["localhost", "127.0.0.1", "::1"].includes(window.location.hostname)) return null;
    try {
      return JSON.parse(localStorage.getItem("scholynPrototypeSession") || "null");
    } catch {
      return null;
    }
  }

  function waitForBackend() {
    if (window.ScholynFirebase) return Promise.resolve(window.ScholynFirebase);
    return new Promise((resolve) => {
      const timeout = window.setTimeout(() => resolve(window.ScholynFirebase || null), 1500);
      window.addEventListener("scholyn-firebase-ready", () => {
        window.clearTimeout(timeout);
        resolve(window.ScholynFirebase || null);
      }, { once: true });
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

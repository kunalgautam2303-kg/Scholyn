"use strict";

(() => {
  function applyHomeSession(session) {
    const signedIn = Boolean(session?.uid && session?.role);
    document.querySelectorAll("header .scholyn-public-signin").forEach(link => { link.hidden = signedIn; });
    document.querySelectorAll("[data-scholyn-logout]").forEach(button => {
      button.hidden = !signedIn;
    });
  }

  window.addEventListener("scholyn-auth-ready", event => {
    applyHomeSession(event?.detail?.session || null);
  });

  if (window.ScholynVerifiedSession !== undefined) {
    applyHomeSession(window.ScholynVerifiedSession);
  }
})();

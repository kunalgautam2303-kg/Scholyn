"use strict";

(() => {
  function applyHomeSession(session) {
    const signedIn = Boolean(session?.uid && session?.role);
    document.querySelectorAll("header .scholyn-public-signin, [data-guest]").forEach((link) => {
      link.hidden = signedIn;
    });
    document.querySelectorAll("[data-scholyn-logout]").forEach((button) => {
      button.hidden = !signedIn;
    });
    document.querySelectorAll("[data-session-dashboard]").forEach((link) => {
      link.hidden = !signedIn || !link.hasAttribute("href");
    });
  }

  window.addEventListener("scholyn-auth-ready", (event) => {
    applyHomeSession(event?.detail?.session || null);
  });
  applyHomeSession(window.ScholynVerifiedSession);
  if (window.SCHOLYN_PAGES_PREVIEW) {
    document.title = "Preview · " + document.title;
    document.querySelectorAll('meta[name="robots"],meta[name="googlebot"]').forEach((meta) => {
      meta.content = "noindex,nofollow";
    });
    const label = document.createElement("span");
    label.className = "preview-label";
    label.textContent = "Preview";
    document.querySelector(".scholyn-public-brand").append(label);
    const dialog = document.getElementById("preview-info");
    const base = new URL("./", location.href).href;
    for (const link of document.querySelectorAll("a[href]")) {
      const path = link.href.slice(base.length);
      if (
        !/^(auth\/|assessment\/|career-assessment\/|counselor-academy\/|careers\/guides?\.html)/.test(
          path,
        )
      )
        continue;
      link.href = "#preview-info";
      link.setAttribute("aria-haspopup", "dialog");
      link.addEventListener("click", (event) => {
        event.preventDefault();
        dialog.querySelector("a").href = "https://scholyn.in/" + path;
        dialog.showModal();
      });
    }
  }
  const menu = document.querySelector(".scholyn-public-menu");
  document.addEventListener("click", (event) => {
    if (!menu.contains(event.target) || event.target.closest("a,button")) menu.open = false;
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.open) {
      menu.open = false;
      menu.querySelector("summary").focus();
    }
  });
})();

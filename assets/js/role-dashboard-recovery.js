"use strict";

(function recoverRoleDashboardTools() {
  const root = document.getElementById("roleDashboard");
  if (!root) return;
  const role = root.dataset.role || "student";
  let failureTimer = null;

  if (!root.innerHTML.trim()) {
    root.innerHTML = `<div id="roleRecoveryLoading" style="min-height:100vh;display:grid;place-items:center;padding:28px;background:#f8fafc;font-family:Poppins,system-ui,sans-serif;text-align:center"><div><i class="bi bi-arrow-repeat" style="font-size:30px;color:#2563eb"></i><h2>Opening your Scholyn workspace…</h2><p style="color:#64748b">Verifying your session and loading your tools.</p></div></div>`;
  }

  const observer = new MutationObserver(() => {
    if (!root.querySelector(".role-shell") && !isSchoolReview()) return;
    clearFailureTimer();
    if (!isSchoolReview()) enhanceDashboard();
    observer.disconnect();
  });
  observer.observe(root, { childList: true, subtree: true });

  window.addEventListener("scholyn-workspace-ready", () => {
    clearFailureTimer();
    if (root.querySelector(".role-shell")) enhanceDashboard();
  }, { once: true });

  const startWorkspaceWatchdog = () => {
    if (isSchoolReview()) return;
    if (root.querySelector(".role-shell")) return enhanceDashboard();
    clearFailureTimer();
    failureTimer = setTimeout(showWorkspaceFailure, 8000);
  };

  if (window.ScholynVerifiedSession !== undefined) startWorkspaceWatchdog();
  else window.addEventListener("scholyn-auth-ready", startWorkspaceWatchdog, { once: true });

  function clearFailureTimer() {
    if (!failureTimer) return;
    clearTimeout(failureTimer);
    failureTimer = null;
  }

  function isSchoolReview() {
    return root.dataset.workspaceView === "school-review";
  }

  function showWorkspaceFailure() {
    if (isSchoolReview()) return;
    if (root.querySelector(".role-shell")) return enhanceDashboard();
    root.innerHTML = `<div style="min-height:100vh;display:grid;place-items:center;padding:28px;background:#f8fafc;font-family:Poppins,system-ui,sans-serif"><section style="width:min(520px,100%);padding:28px;border:1px solid #dbe4f0;border-radius:22px;background:#fff;text-align:center;box-shadow:0 20px 55px rgba(15,23,42,.08)"><i class="bi bi-exclamation-circle" style="font-size:30px;color:#2563eb"></i><h2>Workspace did not finish loading</h2><p style="color:#64748b;line-height:1.6">Your secure session is verified, but the dashboard renderer did not finish. Retry the workspace without signing in again.</p><button type="button" id="retryRoleWorkspace" class="role-btn">Retry Workspace</button></section></div>`;
    document.getElementById("retryRoleWorkspace")?.addEventListener("click", () => location.reload());
  }

  function enhanceDashboard() {
    if (root.dataset.toolsRecovered === "true") return;
    root.dataset.toolsRecovered = "true";
    addNavigationLinks();
    addResourceCards();
  }

  function addNavigationLinks() {
    const nav = root.querySelector(".role-nav");
    if (!nav) return;
    const account = [...nav.querySelectorAll("a")].find(link => /account/i.test(link.textContent || ""));
    const insert = html => {
      if (nav.querySelector(`[data-recovery-link="${html.key}"]`)) return;
      const holder = document.createElement("div");
      holder.innerHTML = html.markup;
      const link = holder.firstElementChild;
      if (account) nav.insertBefore(link, account); else nav.appendChild(link);
    };
    if (["counselor", "school"].includes(role)) insert({ key: "academy", markup: '<a data-recovery-link="academy" href="../counselor-academy/index.html"><i class="bi bi-people"></i> Career Counselor Workspace</a>' });
    insert({ key: "assessment", markup: '<a data-recovery-link="assessment" href="../assessment/index.html"><i class="bi bi-clipboard2-pulse"></i> Career Assessment</a>' });
    insert({ key: "planning", markup: '<a data-recovery-link="planning" href="../careers/guides.html"><i class="bi bi-signpost-split"></i> Planning Tools</a>' });
  }

  function addResourceCards() {
    const grid = root.querySelector(".resource-grid");
    if (!grid) return;
    const cards = [];
    if (["counselor", "school"].includes(role)) cards.push(card("Career Counselor Workspace", "See students linked to your approved School Code and access counseling learning, STEM/non-STEM pathways, psychometrics and guidance resources.", "../counselor-academy/index.html", "academy"));
    cards.push(card("Career Assessment", "Open the full career discovery assessment and report flow.", "../assessment/index.html", "assessment"));
    cards.push(card("Career Planning Tools", "Use Class 10, Class 12, career comparison and entrance-exam planning tools.", "../careers/guides.html", "planning"));
    for (const item of cards.reverse()) {
      if (grid.querySelector(`[data-recovery-card="${item.key}"]`)) continue;
      const holder = document.createElement("div");
      holder.innerHTML = item.markup;
      grid.prepend(holder.firstElementChild);
    }
  }

  function card(title, description, href, key) {
    return { key, markup: `<article class="resource-card" data-recovery-card="${key}"><h3>${title}</h3><p>${description}</p><a href="${href}">Open <i class="bi bi-arrow-right"></i></a></article>` };
  }
})();

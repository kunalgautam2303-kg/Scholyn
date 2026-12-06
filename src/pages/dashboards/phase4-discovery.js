"use strict";

let discoveryBooted = false;
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bootPhase4Discovery, { once: true });
else setTimeout(bootPhase4Discovery, 0);
window.addEventListener("scholyn-workspace-ready", bootPhase4Discovery);

async function bootPhase4Discovery() {
  if (discoveryBooted) return;
  const root = document.getElementById("roleDashboard");
  if (!root || normalizeDiscoveryRole(root.dataset.role) !== "student") return;
  await waitForDiscoveryWorkspace();
  const grid = document.querySelector("#phase4Workspace .scale-grid");
  if (!grid || document.getElementById("phase4Discovery")) return;
  discoveryBooted = true;

  grid.insertAdjacentHTML("beforeend", `
    <article class="scale-card" id="phase4Discovery">
      <h3>University Discovery</h3>
      <p>Search the University Directory from your private workspace. Scholyn records only aggregate usage counters, never your search text.</p>
      <form id="phase4DirectorySearch" class="scale-form two">
        <input class="wide" id="phase4DirectoryQuery" type="search" maxlength="120" required autocomplete="off" placeholder="University, course, exam, city or state">
        <button class="scale-btn wide" type="submit">Search University Directory</button>
      </form>
      <div class="scale-item-actions" style="margin-top:12px">
        <a class="scale-btn secondary" id="phase4UniversityConnect" href="../university-connect/index.html">Explore University Connect</a>
      </div>
      <div class="scale-notice">Search and conversion analytics are stored only as bounded owner-scoped counters. Queries, profile text and browsing history are not written to analytics.</div>
    </article>`);

  document.getElementById("phase4DirectorySearch")?.addEventListener("submit", async event => {
    event.preventDefault();
    const query = String(document.getElementById("phase4DirectoryQuery")?.value || "").trim().slice(0, 120);
    if (!query) return;
    await trackDiscovery("directory_search_used", "discovery");
    window.location.href = `../universities/index.html?search=${encodeURIComponent(query)}`;
  });

  document.getElementById("phase4UniversityConnect")?.addEventListener("click", async event => {
    event.preventDefault();
    const href = event.currentTarget.href;
    await trackDiscovery("application_intent_opened", "conversion");
    window.location.href = href;
  });
}

function trackDiscovery(eventName, pageCategory) {
  return Promise.resolve(window.ScholynAnalytics?.track?.(eventName, pageCategory)).catch(() => false);
}
function normalizeDiscoveryRole(value) {
  const role = String(value || "").trim().toLowerCase();
  return role === "school-counselor" || role === "schoolcounselor" ? "counselor" : role;
}
function waitForDiscoveryWorkspace() {
  if (document.getElementById("phase4Workspace")) return Promise.resolve();
  return new Promise(resolve => {
    const started = Date.now();
    const timer = setInterval(() => {
      if (document.getElementById("phase4Workspace") || Date.now() - started > 12000) { clearInterval(timer); resolve(); }
    }, 100);
  });
}

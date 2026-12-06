"use strict";

(function installScholynToolFallback() {
  let rendered = false;
  const rootIds = ["psychometricTest", "psychometricReport", "planningGuideGrid", "guideApp", "academyGrid", "academyDetail"];

  window.addEventListener("error", event => {
    const message = event?.error?.message || event?.message || "A required tool file could not be loaded.";
    showFallback(message);
  });
  window.addEventListener("unhandledrejection", event => {
    const message = event?.reason?.message || String(event?.reason || "A required tool file could not be loaded.");
    showFallback(message);
  });

  setTimeout(() => {
    if (hasUsefulContent()) return;
    showFallback("This tool is taking longer than expected to open.");
  }, 12000);

  function hasUsefulContent() {
    const assessment = document.getElementById("psychometricTest");
    if (assessment?.querySelector("form, .psy-hero")) return true;

    const report = document.getElementById("psychometricReport");
    if (report && !/loading your report/i.test(report.textContent || "") && (report.textContent || "").trim().length > 80) return true;

    const library = document.getElementById("planningGuideGrid");
    if (library?.querySelector(".guide-card.library-item")) return true;

    const guideTitle = document.getElementById("guideTitle");
    if (guideTitle && !/loading planning tool/i.test(guideTitle.textContent || "") && (guideTitle.textContent || "").trim()) return true;

    const academy = document.getElementById("academyGrid");
    if (academy?.querySelector(".academy-module")) return true;

    const academyDetail = document.getElementById("academyDetail");
    if (academyDetail?.querySelector(".academy-detail-hero")) return true;

    return false;
  }

  function showFallback(message) {
    if (rendered || hasUsefulContent()) return;
    const root = rootIds.map(id => document.getElementById(id)).find(Boolean);
    if (!root) return;
    rendered = true;
    root.innerHTML = `
      <section style="min-height:60vh;display:grid;place-items:center;padding:32px 18px;background:#f8fafc">
        <div style="width:min(560px,100%);padding:28px;border:1px solid #dbe4f0;border-radius:20px;background:#fff;box-shadow:0 18px 50px rgba(15,23,42,.08);font-family:Poppins,system-ui,sans-serif;text-align:center">
          <div style="font-size:30px;margin-bottom:10px">↻</div>
          <h2 style="margin:0 0 8px;color:#0f172a">This tool did not finish loading</h2>
          <p style="margin:0 0 18px;color:#64748b;line-height:1.6">${escapeHTML(message)} Your login is preserved. Retry the tool without signing in again.</p>
          <button type="button" id="scholynToolRetry" style="border:0;border-radius:999px;padding:12px 22px;background:#2563eb;color:#fff;font-weight:700;cursor:pointer">Retry Tool</button>
        </div>
      </section>`;
    document.getElementById("scholynToolRetry")?.addEventListener("click", () => location.reload());
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[char]));
  }
})();

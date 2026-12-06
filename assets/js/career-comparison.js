/* Scholyn Career comparison — public, source-reviewed profiles only */
"use strict";

(() => {
  if (typeof renderCareers !== "function") return;

  const selectedCareerKeys = new Set();
  const originalRenderCareers = renderCareers;

  renderCareers = function renderCareersWithComparison(...args) {
    originalRenderCareers(...args);
    decorateCareerCards();
    renderCareerComparison();
  };

  function decorateCareerCards() {
    document.querySelectorAll("#careerGrid .career-card").forEach(card => {
      if (card.querySelector("[data-compare-career]")) return;
      const link = card.querySelector('a[href*="details.html"]');
      if (!link) return;
      const url = new URL(link.href, window.location.href);
      const domainId = url.searchParams.get("domain") || "";
      const careerId = url.searchParams.get("career") || "";
      const key = `${domainId}:${careerId}`;
      const career = getCareer(domainId, careerId);
      if (!career?.profileComplete) return;

      const header = document.createElement("div");
      header.className = "career-compare-row";
      header.innerHTML = `<label class="career-compare-toggle" title="Compare up to three source-reviewed careers"><input type="checkbox" data-compare-career="${escapeAttribute(key)}"${selectedCareerKeys.has(key) ? " checked" : ""}><span>Compare</span></label>`;
      card.prepend(header);
      header.querySelector("input")?.addEventListener("change", event => {
        if (event.currentTarget.checked) {
          if (selectedCareerKeys.size >= 3) {
            event.currentTarget.checked = false;
            return;
          }
          selectedCareerKeys.add(key);
        } else {
          selectedCareerKeys.delete(key);
        }
        renderCareerComparison();
      });
    });
  }

  function getCareer(domainId, careerId) {
    return careerLibraryState.careers.find(career => career.domainId === domainId && career.id === careerId) || null;
  }

  function renderCareerComparison() {
    const container = document.querySelector(".featured-careers .container");
    if (!container) return;
    let panel = document.getElementById("careerComparisonPanel");
    if (!panel) {
      panel = document.createElement("section");
      panel.id = "careerComparisonPanel";
      panel.className = "career-comparison-panel";
      container.appendChild(panel);
    }

    const selected = [...selectedCareerKeys]
      .map(key => {
        const [domainId, careerId] = key.split(":");
        return getCareer(domainId, careerId);
      })
      .filter(career => career?.profileComplete);

    if (selected.length < 2) {
      panel.hidden = true;
      panel.innerHTML = "";
      return;
    }

    const rows = [
      ["Career family", career => career.identity?.careerFamily || career.domainName || "—"],
      ["Main focus", career => career.summary?.oneLine || career.overview || "—"],
      ["Class 11–12 subjects", career => join(career.schoolPathway?.class11And12Subjects)],
      ["Minimum qualification", career => career.education?.minimumQualification || career.educationPath || "—"],
      ["Typical education duration", career => career.education?.typicalEducationDuration || "Varies by route"],
      ["Technical skills", career => join(career.skillProfile?.technical || career.skills, 4)],
      ["Entry roles", career => join(career.progression?.entryRoles, 4)],
      ["Industries", career => join(career.employment?.industries, 4)],
      ["Remote work", career => career.work?.remoteWork || "Role/employer dependent"],
      ["Travel / fieldwork", career => join([career.work?.travel, career.work?.fieldwork].filter(Boolean), 2)],
      ["Growing specialisations", career => join(career.future?.growingSpecialisations, 4)],
      ["Key challenges", career => join(career.reality?.challenges, 3)],
      ["Regulated profession", career => career.identity?.regulatedProfession ? `Yes${career.identity?.regulator?.name ? ` — ${career.identity.regulator.name}` : ""}` : "No"]
    ];

    panel.hidden = false;
    panel.innerHTML = `
      <div class="career-compare-heading">
        <div><span>Compare Careers</span><h2>${selected.map(career => escapeHTML(career.name)).join(" vs ")}</h2><p>Comparison uses only source-reviewed Career Profile V2 fields.</p></div>
        <button id="clearCareerComparison" type="button">Clear comparison</button>
      </div>
      <div class="career-comparison-scroll">
        <table>
          <thead><tr><th>Factor</th>${selected.map(career => `<th><a href="details.html?domain=${encodeURIComponent(career.domainId)}&career=${encodeURIComponent(career.id)}">${escapeHTML(career.name)}</a></th>`).join("")}</tr></thead>
          <tbody>${rows.map(([label, getValue]) => `<tr><th>${escapeHTML(label)}</th>${selected.map(career => `<td>${escapeHTML(getValue(career))}</td>`).join("")}</tr>`).join("")}</tbody>
        </table>
      </div>
    `;

    document.getElementById("clearCareerComparison")?.addEventListener("click", () => {
      selectedCareerKeys.clear();
      document.querySelectorAll("[data-compare-career]").forEach(input => { input.checked = false; });
      renderCareerComparison();
    });
  }

  function join(values, limit = 5) {
    const items = Array.isArray(values) ? values.filter(Boolean).map(String) : [];
    return items.length ? items.slice(0, limit).join("; ") : "—";
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#039;");
  }
  function escapeAttribute(value) { return escapeHTML(value).replace(/`/g,"&#096;"); }
})();
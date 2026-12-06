"use strict";

(function renderGovernmentCourseInstitutions() {
  const root = document.getElementById("courseGovernmentInstitutions");
  if (!root) return;

  const courseId = String(root.dataset.courseId || "").trim();
  const courseName = String(root.dataset.courseName || "").trim();
  const countNode = document.getElementById("courseGovernmentInstitutionCount");
  const grid = document.getElementById("courseGovernmentInstitutionGrid");
  const more = document.getElementById("courseGovernmentInstitutionMore");
  const status = document.getElementById("courseGovernmentInstitutionStatus");
  const nf = new Intl.NumberFormat("en-IN");
  let matches = [];
  let visibleLimit = 12;

  fetch("/data/generated/courses/government-institution-index.json", { credentials: "same-origin", cache: "force-cache" })
    .then(response => {
      if (!response.ok) throw new Error(`Government institution index failed with ${response.status}`);
      return response.json();
    })
    .then(payload => {
      const rows = Array.isArray(payload?.courses) ? payload.courses : [];
      const row = rows.find(item => item.courseId === courseId)
        || rows.find(item => normalize(item.name) === normalize(courseName));
      matches = Array.isArray(row?.institutions) ? row.institutions : [];
      render();
    })
    .catch(error => {
      console.error("Unable to load public-institution programme records", error);
      if (status) status.textContent = "Public-institution programme records are temporarily unavailable. No alternatives are inferred.";
      if (countNode) countNode.textContent = "—";
      if (grid) grid.replaceChildren();
      if (more) more.hidden = true;
    });

  more?.addEventListener("click", () => {
    visibleLimit = matches.length;
    render();
  });

  function render() {
    if (countNode) countNode.textContent = nf.format(matches.length);
    if (!grid) return;
    grid.replaceChildren();

    if (!matches.length) {
      const empty = document.createElement("p");
      empty.className = "seo-muted";
      empty.textContent = "No exact programme-name match is available in this public-institution index yet. This does not mean no public institution offers the course. Check the guide's named official example, where available, and current admission sources.";
      grid.append(empty);
      if (status) status.textContent = "Missing index matches are not evidence that a qualification is unavailable.";
      if (more) more.hidden = true;
      return;
    }

    const fragment = document.createDocumentFragment();
    for (const item of matches.slice(0, visibleLimit)) {
      const card = document.createElement("article");
      card.className = "government-college-card";

      const title = document.createElement("h3");
      const detailLink = document.createElement("a");
      detailLink.href = item.detailUrl || `/institutions/details.html?id=${encodeURIComponent(item.id || "")}`;
      detailLink.textContent = item.name || "Government/public institution";
      title.append(detailLink);

      const location = document.createElement("p");
      location.className = "seo-muted";
      location.textContent = [item.city, item.state].filter(Boolean).join(", ") || item.type || "India";

      const programme = document.createElement("p");
      const strong = document.createElement("strong");
      strong.textContent = "Programme listed: ";
      programme.append(strong, document.createTextNode(item.programme || courseName));

      const facts = document.createElement("p");
      facts.className = "government-college-facts";
      facts.textContent = "Programme-name association only. Confirm the teaching campus and its ownership; fees, placements and other profile fields require their own evidence.";

      const actions = document.createElement("p");
      actions.className = "government-college-actions";
      const details = document.createElement("a");
      details.className = "seo-chip";
      details.href = detailLink.href;
      details.textContent = "View institution details";
      actions.append(details);

      if (isSafeHttpUrl(item.officialProgrammeSource)) {
        const source = document.createElement("a");
        source.className = "seo-chip";
        source.href = item.officialProgrammeSource;
        source.target = "_blank";
        source.rel = "noopener noreferrer";
        source.textContent = item.evidenceLevel === "exact-programme-official-source" ? "Official programme source" : "Official institution source";
        actions.append(document.createTextNode(" "), source);
      }

      const verified = document.createElement("p");
      verified.className = "seo-muted government-college-verified";
      verified.textContent = item.lastVerifiedAt ? `Profile source date: ${String(item.lastVerifiedAt).slice(0, 10)}` : "";

      card.append(title, location, programme, facts, actions, verified);
      fragment.append(card);
    }
    grid.append(fragment);

    if (status) {
      status.textContent = `${nf.format(matches.length)} programme-name match${matches.length === 1 ? "" : "es"} in public-institution records. Teaching-campus ownership and current availability must be checked separately.`;
    }
    if (more) {
      more.hidden = visibleLimit >= matches.length;
      if (!more.hidden) more.textContent = `Show all ${nf.format(matches.length)} programme records`;
    }
  }

  function normalize(value) {
    return String(value || "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
  }

  function isSafeHttpUrl(value) {
    try {
      const url = new URL(String(value || ""), window.location.origin);
      return ["http:", "https:"].includes(url.protocol);
    } catch {
      return false;
    }
  }
})();

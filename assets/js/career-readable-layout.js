/* Scholyn Career Detail — final readable presentation controller */
"use strict";

(() => {
  const original = window.renderCareerDetails;
  if (typeof original !== "function") return;

  const GENERIC_ROUTE = /selection follows the chosen course|depends on the chosen course|check the current official admission|no single universal entrance/i;

  window.renderCareerDetails = function renderCareerDetailsReadable(career, domain, allCareers) {
    original(career, domain, allCareers);
    document.body.classList.add("career-readable-layout");

    polishQuickRead(career);
    repairStudyRoutes(career);
    polishEntranceRoutes();

    if (career?.schemaVersion === 2) {
      applyV2PageStructure();
    } else {
      polishLegacyWorkSnapshot(career);
    }
  };

  function polishQuickRead(career) {
    setText("careerOverview", summarise(scalar(career?.overview), 260));
    setText("futureScope", summarise(scalar(career?.futureScope || career?.future?.demand), 120));
    setText("aiImpact", summarise(scalar(career?.aiImpact || career?.future?.aiImpact), 120));
    setText("futureScopeCard", summarise(scalar(career?.futureScope || career?.future?.demand), 230));
    setText("futureScopeDetail", summarise(scalar(career?.futureScope || career?.future?.demand), 320));
    setText("aiImpactDetail", summarise(scalar(career?.aiImpact || career?.future?.aiImpact), 320));

    const overview = document.getElementById("overviewText");
    if (overview && overview.textContent.trim().length > 420) overview.textContent = summarise(overview.textContent, 360);
    const fit = document.getElementById("whyChoose");
    if (fit && fit.textContent.trim().length > 420) fit.textContent = summarise(fit.textContent, 360);
  }

  function applyV2PageStructure() {
    document.body.classList.add("career-v2-page");

    ["careerWorkSection", "careerEducationSection", "careerSkillsSection"].forEach(id => {
      document.getElementById(id)?.classList.add("career-v2-redundant");
    });

    ["Employer Types", "Career Progression & Adjacent Roles"].forEach(title => {
      findBaseSection(title)?.classList.add("career-v2-redundant");
    });
    document.querySelector(".pros-cons-grid")?.closest("section.career-section")?.classList.add("career-v2-redundant");

    const nav = document.querySelector(".career-quick-nav nav");
    if (nav) {
      nav.innerHTML = [
        ["#careerOverviewSection", "Overview"],
        ["#careerV2Fit", "Fit"],
        ["#careerGlanceSection", "Salary & Outlook"],
        ["#careerV2Pathway", "Pathway"],
        ["#careerV2Work", "Work"],
        ["#careerV2Skills", "Skills"],
        ["#careerV2Future", "Future"],
        ["#careerStudyRoutesSection", "Study Routes"]
      ].map(([href, label]) => `<a href="${href}">${label}</a>`).join("");
    }

    const dossier = document.getElementById("careerV2DecisionDossier");
    const glance = document.getElementById("careerGlanceSection");
    if (dossier && glance && dossier.previousElementSibling !== glance) {
      glance.insertAdjacentElement("afterend", dossier);
    }
  }

  function polishEntranceRoutes() {
    const grid = document.getElementById("entranceExamGrid");
    if (!grid) return;

    const items = [...grid.children].map(node => clean(node.textContent)).filter(Boolean);
    if (!items.length) {
      grid.closest("section.career-section")?.classList.add("career-optional-empty");
      return;
    }

    if (items.length === 1 && GENERIC_ROUTE.test(items[0])) {
      grid.className = "career-route-note-wrap";
      grid.innerHTML = `<p class="career-route-note"><i class="bi bi-signpost-split"></i><span>${escapeHtml(items[0])}</span></p>`;
    }
  }

  function repairStudyRoutes(career) {
    const container = document.getElementById("collegeGrid");
    if (!container) return;

    const candidates = [];
    [career?.topColleges, career?.studyRoutes, career?.education?.recommendedRoutes].forEach(source => {
      if (Array.isArray(source)) source.forEach(item => candidates.push(item));
    });

    let cards = candidates.map(toStudyCard).filter(Boolean);
    cards = uniqueBy(cards, item => `${normalise(item.label)}|${normalise(item.note)}`).slice(0, 6);

    if (!cards.length) {
      const route = scalar(career?.education?.minimumQualification || career?.educationPath || career?.eligibility);
      if (route) cards = [{ label: "Recommended education route", note: summarise(route, 210), type: "route" }];
    }

    if (!cards.length) {
      container.innerHTML = `<p class="career-route-note"><i class="bi bi-info-circle"></i><span>Study-route details are not available on this profile yet.</span></p>`;
      return;
    }

    container.className = "career-study-route-grid";
    container.innerHTML = cards.map(item => `
      <article class="study-route-card">
        <span class="study-route-icon"><i class="bi ${item.type === "institution" ? "bi-building" : "bi-mortarboard"}"></i></span>
        <div>
          <h3>${escapeHtml(item.label)}</h3>
          ${item.note ? `<p>${escapeHtml(item.note)}</p>` : ""}
        </div>
      </article>
    `).join("");

    const title = document.querySelector("#careerStudyRoutesSection .section-title h2");
    const hasInstitution = cards.some(item => item.type === "institution");
    if (title) title.textContent = hasInstitution ? "Relevant Study Routes & Institutions" : "Recommended Study Routes";
  }

  function toStudyCard(item) {
    if (item == null) return null;
    if (typeof item === "string" || typeof item === "number") {
      const label = scalar(item);
      return label ? { label: summarise(label, 120), note: "", type: "route" } : null;
    }
    if (typeof item !== "object" || Array.isArray(item)) return null;

    const institution = firstScalar(item.institutionName, item.institution, item.college, item.university, item.provider, item.school);
    const qualification = firstScalar(item.qualification, item.course, item.programme, item.program, item.title, item.name, item.label, item.route);
    const note = firstScalar(item.notes, item.note, item.description, item.pathway);
    const label = institution || qualification;
    if (!label) return null;

    return {
      label: summarise(label, 120),
      note: note && normalise(note) !== normalise(label) ? summarise(note, 210) : "",
      type: institution ? "institution" : "route"
    };
  }

  function polishLegacyWorkSnapshot(career) {
    const list = document.getElementById("dailyWorkList");
    const tasks = listValues(career?.dailyWork, career?.work?.responsibilities, career?.responsibilities).slice(0, 6);
    if (list && tasks.length) list.innerHTML = tasks.map(item => `<li>${escapeHtml(summarise(item, 155))}</li>`).join("");

    const card = document.querySelector(".work-environment-card");
    if (!card) return;
    const facts = [
      ["Setting", career?.work?.workEnvironment || career?.workEnvironment],
      ["Fieldwork", career?.work?.fieldwork],
      ["Travel", career?.work?.travel],
      ["Hours", career?.work?.shiftWork],
      ["Remote", career?.work?.remoteWork]
    ].map(([label, value]) => [label, scalar(value)]).filter(([, value]) => value);

    const heading = card.querySelector(".card-label")?.outerHTML || '<div class="card-label"><i class="bi bi-building"></i> Work Environment</div>';
    card.innerHTML = heading + (facts.length
      ? `<dl class="career-base-facts">${facts.map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(summarise(value, 150))}</dd></div>`).join("")}</dl>`
      : "");
  }

  function listValues(...sources) {
    const output = [];
    sources.forEach(source => {
      if (Array.isArray(source)) source.forEach(item => {
        const value = scalar(item);
        if (value) output.push(value);
      });
    });
    return uniqueBy(output, normalise);
  }

  function scalar(value) {
    if (value == null) return "";
    if (typeof value === "string" || typeof value === "number") return clean(String(value));
    if (typeof value === "object" && !Array.isArray(value)) {
      return firstScalar(
        value.label, value.name, value.title, value.qualification, value.course,
        value.programme, value.program, value.route, value.description, value.note,
        value.notes, value.text, value.value, value.institutionName
      );
    }
    return "";
  }

  function firstScalar(...values) {
    for (const value of values) {
      const text = scalar(value);
      if (text) return text;
    }
    return "";
  }

  function clean(value) {
    return String(value || "").replace(/\[object Object\]/gi, "").replace(/\s+/g, " ").trim();
  }

  function summarise(value, max) {
    const text = clean(value);
    if (!text || text.length <= max) return text;
    const slice = text.slice(0, max + 1);
    const sentence = slice.lastIndexOf(". ");
    if (sentence > max * 0.58) return slice.slice(0, sentence + 1).trim();
    const space = slice.lastIndexOf(" ");
    return `${slice.slice(0, space > max * 0.68 ? space : max).replace(/[,:;\-\s]+$/, "")}…`;
  }

  function normalise(value) {
    return clean(value).toLowerCase();
  }

  function uniqueBy(values, keyFn) {
    const seen = new Set();
    return values.filter(value => {
      const key = keyFn(value);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  function setText(id, value) {
    const element = document.getElementById(id);
    if (element && value) element.textContent = value;
  }

  function findBaseSection(title) {
    const target = normalise(title);
    return [...document.querySelectorAll("body > section.career-section, body > main > section.career-section")].find(section =>
      normalise(section.querySelector(".section-title h2")?.textContent) === target
    ) || [...document.querySelectorAll("section.career-section")].find(section =>
      !section.closest("#careerV2DecisionDossier") && normalise(section.querySelector(".section-title h2")?.textContent) === target
    ) || null;
  }

  function escapeHtml(value) {
    return clean(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
  }
})();

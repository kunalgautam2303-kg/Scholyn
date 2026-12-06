/* Scholyn Career Profile V2 — authoritative student decision dossier */
"use strict";

(() => {
  const original = window.renderCareerDetails;
  if (typeof original !== "function") return;

  const PLACEHOLDER = /^(?:not published until verified|check programme rules\.?|varies by employer\.?|depends on (?:the )?selected programme(?: or employer)?\.?|check the exact course or employer requirement\.?|depends on the profession and regulation\.?)$/i;

  window.renderCareerDetails = function renderCareerDetailsV2(career, domain, allCareers) {
    original(career, domain, allCareers);
    if (career?.schemaVersion !== 2) return;
    renderCareerV2Sections(career);
  };

  function renderCareerV2Sections(career) {
    document.getElementById("careerV2DecisionDossier")?.remove();

    const anchor = findBaseSection("Relevant Entrance Routes")
      || document.getElementById("relatedCareers")
      || document.querySelector(".career-cta")
      || document.querySelector("footer");
    if (!anchor?.parentNode) return;

    const wrapper = document.createElement("div");
    wrapper.id = "careerV2DecisionDossier";
    wrapper.className = "career-decision-dossier";
    wrapper.innerHTML = [
      fitSection(career),
      pathwaySection(career),
      workSection(career),
      skillsSection(career),
      progressionSection(career),
      employmentSection(career),
      futureSection(career),
      realitySection(career),
      comparisonsSection(career),
      faqSection(career)
    ].filter(Boolean).join("");

    anchor.parentNode.insertBefore(wrapper, anchor);
  }

  function fitSection(c) {
    const requirements = requirementItems(c.fit?.requirements || {});
    return section("careerV2Fit", "Who This Career Suits", `
      <div class="career-fit-summary-grid">
        ${listCard("Good fit if you…", c.fit?.suitedFor, "bi-check-circle")}
        ${listCard("May not suit you if…", c.fit?.mayNotSuitIf, "bi-slash-circle")}
        ${chipCard("Academic strengths", c.fit?.academicStrengths, "bi-journal-check")}
        ${chipCard("Work style", c.fit?.workStyle, "bi-person-workspace")}
      </div>
      <article class="career-dossier-card career-requirements-panel">
        <div class="career-card-heading"><i class="bi bi-list-check"></i><h3>Subject & practical requirements</h3></div>
        ${requirements.length
          ? `<div class="career-requirement-grid">${requirements.join("")}</div>`
          : compactNote("Requirements depend on the exact qualification or regulated route. Check the current institution or professional-body eligibility before choosing subjects.")}
      </article>
    `);
  }

  function requirementItems(req) {
    const definitions = [
      ["mathematics", "Mathematics", "bi-calculator"],
      ["biology", "Biology", "bi-heart-pulse"],
      ["coding", "Coding", "bi-code-slash"],
      ["drawingOrPortfolio", "Drawing / Portfolio", "bi-pencil-square"],
      ["communication", "Communication", "bi-chat-dots"],
      ["physicalFitness", "Physical fitness", "bi-activity"]
    ];

    return definitions.map(([key, label, icon]) => {
      const value = clean(req?.[key]);
      if (!value || PLACEHOLDER.test(value) || WEAK_GUIDANCE.test(value)) return "";
      return `<article class="career-requirement-item">
        <div class="career-requirement-head">
          <span class="career-requirement-icon"><i class="bi ${icon}"></i></span>
          <div><strong>${esc(label)}</strong><span class="career-requirement-badge">${esc(requirementBadge(value))}</span></div>
        </div>
        <p>${esc(shorten(value, 190))}</p>
      </article>`;
    }).filter(Boolean);
  }

  function requirementBadge(value) {
    const v = value.toLowerCase();
    if (/not (?:a )?universal|not required|not mandatory|no universal/.test(v)) return "Not universal";
    if (/mandatory|required|essential|must have/.test(v)) return "Usually required";
    if (/important|helpful|useful|recommended|advantage/.test(v)) return "Helpful";
    if (/var(?:y|ies)|depend|route|programme|speciali[sz]ation/.test(v)) return "Route-specific";
    return "Guidance";
  }

  function pathwaySection(c) {
    const stream = c.schoolPathway?.streamEligibility || {};
    const streams = [
      ["PCM", stream.sciencePCM],
      ["PCB", stream.sciencePCB],
      ["Commerce", stream.commerce],
      ["Humanities", stream.humanities]
    ].map(([label, value]) => {
      const text = clean(value);
      return text && !PLACEHOLDER.test(text) && !WEAK_GUIDANCE.test(text)
        ? `<div class="career-stream-row"><strong>${esc(label)}</strong><span>${esc(shorten(text, 180))}</span></div>`
        : "";
    }).filter(Boolean).join("");

    const routes = routeCards(c.education?.recommendedRoutes);

    return section("careerV2Pathway", "Pathway & Education", `
      <div class="career-pathway-top-grid">
        ${textCard("Minimum qualification", c.education?.minimumQualification, "bi-mortarboard")}
        ${textCard("Training / licence / registration", c.education?.trainingAndLicensing, "bi-patch-check")}
        ${textCard("Portfolio / audition", c.education?.portfolioOrAudition, "bi-folder2-open")}
      </div>
      <div class="career-subsection-heading"><span>School pathway</span><h3>Class 10 to Class 12</h3></div>
      <div class="career-school-grid">
        ${listCard("After Class 10", c.schoolPathway?.afterClass10, "bi-signpost-split")}
        ${chipCard("Class 11–12 subjects", c.schoolPathway?.class11And12Subjects, "bi-book")}
        ${listCard("After Class 12 routes", c.schoolPathway?.afterClass12Routes, "bi-arrow-right-circle")}
        ${streams ? `<article class="career-dossier-card career-stream-card"><div class="career-card-heading"><i class="bi bi-diagram-3"></i><h3>Stream eligibility</h3></div><div class="career-stream-grid">${streams}</div></article>` : ""}
      </div>
      ${routes ? `<div class="career-subsection-heading"><span>Next step</span><h3>Recommended education routes</h3></div><div class="career-route-grid">${routes}</div>` : ""}
    `);
  }

  function routeCards(values) {
    const routes = Array.isArray(values) ? values : [];
    return routes.map(route => {
      if (route == null) return "";
      if (typeof route !== "object") {
        const label = clean(route);
        return label ? `<article class="career-route-card"><i class="bi bi-mortarboard"></i><div><strong>${esc(shorten(label, 120))}</strong></div></article>` : "";
      }
      const label = first(route.qualification, route.name, route.title, route.course, route.programme, route.program, route.route);
      const note = first(route.notes, route.note, route.description, route.pathway);
      if (!label) return "";
      return `<article class="career-route-card"><i class="bi bi-mortarboard"></i><div><strong>${esc(shorten(label, 120))}</strong>${note ? `<p>${esc(shorten(note, 190))}</p>` : ""}</div></article>`;
    }).filter(Boolean).join("");
  }

  function workSection(c) {
    const facts = [
      ["Setting", c.work?.workEnvironment],
      ["Fieldwork", c.work?.fieldwork],
      ["Travel", c.work?.travel],
      ["Hours", c.work?.shiftWork],
      ["Remote", c.work?.remoteWork]
    ].map(([label, value]) => fact(label, value)).filter(Boolean).join("");

    return section("careerV2Work", "What the Work Is Really Like", `
      <div class="career-work-primary-grid">
        ${listCard("Core responsibilities", c.work?.responsibilities, "bi-list-check")}
        ${listCard("A typical day", c.work?.typicalDay, "bi-clock-history")}
      </div>
      <div class="career-work-support-grid">
        ${listCard("Common projects", c.work?.commonProjects, "bi-kanban")}
        ${listCard("Typical deliverables", c.work?.deliverables, "bi-box-seam")}
        ${chipCard("Who you work with", c.work?.collaborators, "bi-people")}
      </div>
      ${facts ? `<article class="career-dossier-card career-work-environment"><div class="career-card-heading"><i class="bi bi-building"></i><h3>Work environment</h3></div><dl class="career-inline-facts">${facts}</dl></article>` : ""}
    `);
  }

  function skillsSection(c) {
    const s = c.skillProfile || {};
    return section("careerV2Skills", "Skills You Need to Build", `
      <div class="career-skill-grid">
        ${chipCard("Technical skills", s.technical, "bi-tools")}
        ${chipCard("Core knowledge", s.coreKnowledge, "bi-lightbulb")}
        ${chipCard("Soft skills", s.softSkills, "bi-people")}
        ${chipCard("Digital tools", s.digitalTools, "bi-laptop")}
        ${chipCard("Emerging skills", s.emergingSkills, "bi-stars")}
      </div>
    `);
  }

  function progressionSection(c) {
    const p = c.progression || {};
    const ladder = [
      ["1", "Entry roles", p.entryRoles],
      ["2", "Mid-career", p.midCareerRoles],
      ["3", "Senior roles", p.seniorRoles]
    ].map(([number, title, values]) => {
      const chipsHtml = chipList(values);
      return chipsHtml ? `<article class="career-progression-step"><span>${number}</span><div><h3>${esc(title)}</h3>${chipsHtml}</div></article>` : "";
    }).filter(Boolean).join("");

    return section("careerV2Progression", "Career Progression", `
      ${ladder ? `<div class="career-progression-ladder">${ladder}</div>` : ""}
      <div class="career-progression-support-grid">
        ${chipCard("Specialist tracks", p.specialistTracks, "bi-signpost-2")}
        ${independentCard(p)}
      </div>
    `);
  }

  function independentCard(p) {
    const entrepreneurship = clean(p.entrepreneurshipRoute);
    const freelance = clean(p.freelanceRoute);
    const facts = [fact("Entrepreneurship", entrepreneurship), fact("Freelance", freelance)].filter(Boolean).join("");
    return facts ? `<article class="career-dossier-card"><div class="career-card-heading"><i class="bi bi-briefcase"></i><h3>Independent / entrepreneurial routes</h3></div><dl class="career-stacked-facts">${facts}</dl></article>` : "";
  }

  function employmentSection(c) {
    const e = c.employment || {};
    return section("careerV2Employment", "Where You Can Work", `
      <div class="career-employment-grid">
        ${chipCard("Industries", e.industries, "bi-buildings")}
        ${chipCard("Employer types", e.employerTypes, "bi-building-check")}
        ${textCard("Government scope", e.governmentScope, "bi-bank", 4)}
        ${textCard("Private-sector scope", e.privateScope, "bi-building", 4)}
        ${textCard("International scope", e.internationalScope, "bi-globe2", 4)}
      </div>
    `);
  }

  function futureSection(c) {
    const f = c.future || {};
    return section("careerV2Future", "Future Scope & AI", `
      <div class="career-future-primary-grid">
        ${textCard("Demand & future direction", f.demand || c.futureScope, "bi-graph-up-arrow", 5)}
        ${textCard("AI impact", f.aiImpact || c.aiImpact, "bi-cpu", 5)}
      </div>
      <div class="career-future-support-grid">
        ${listCard("Growing specialisations", f.growingSpecialisations, "bi-stars")}
        ${listCard("Tasks likely to automate / change", f.decliningOrAutomatingTasks, "bi-robot")}
        ${listCard("Skills for an AI-enabled future", f.skillsToBuildForAI, "bi-lightning-charge")}
      </div>
    `);
  }

  function realitySection(c) {
    const r = c.reality || {};
    return section("careerV2Reality", "Career Reality Check", `
      <div class="career-reality-primary-grid">
        ${listCard("Advantages", r.advantages, "bi-check-circle")}
        ${listCard("Challenges", r.challenges, "bi-exclamation-circle")}
      </div>
      <div class="career-reality-support-grid">
        ${listCard("Entry barriers", r.entryBarriers, "bi-door-closed")}
        ${textCard("Stress & working hours", r.stressAndHours, "bi-clock", 4)}
        ${textCard("Portfolio / evidence of work", r.portfolioImportance, "bi-folder-check", 3)}
        ${listCard("Common misconceptions", r.commonMisconceptions, "bi-question-circle")}
      </div>
    `);
  }

  function comparisonsSection(c) {
    const similar = chipList(c.comparisons?.similarCareers);
    const notes = listHtml(c.comparisons?.comparisonNotes, 5);
    if (!similar && !notes) return "";
    return section("careerV2Compare", "How This Career Differs From Similar Careers", `
      <div class="career-comparison-layout">
        ${similar ? `<article class="career-dossier-card"><div class="career-card-heading"><i class="bi bi-intersect"></i><h3>Similar careers</h3></div>${similar}</article>` : ""}
        ${notes ? `<article class="career-dossier-card"><div class="career-card-heading"><i class="bi bi-arrows-angle-contract"></i><h3>Key distinctions</h3></div>${notes}</article>` : ""}
      </div>
    `);
  }

  function faqSection(c) {
    const faqs = Array.isArray(c.faqs) ? c.faqs : [];
    const items = faqs.map(faq => {
      const question = clean(faq?.question);
      const answer = clean(faq?.answer);
      if (!question || !answer) return "";
      return `<details class="career-faq-item"><summary>${esc(question)}</summary><p>${esc(answer)}</p></details>`;
    }).filter(Boolean).join("");
    return items ? section("careerV2Faqs", "Frequently Asked Questions", `<div class="career-faq-grid">${items}</div>`) : "";
  }

  function section(id, title, body) {
    if (!body || !body.replace(/<[^>]+>/g, "").trim()) return "";
    return `<section class="career-section career-dossier-section" id="${esc(id)}"><div class="container"><div class="section-title"><h2>${esc(title)}</h2></div>${body}</div></section>`;
  }

  function listCard(title, values, icon) {
    const body = listHtml(values, 6);
    return body ? `<article class="career-dossier-card"><div class="career-card-heading"><i class="bi ${icon}"></i><h3>${esc(title)}</h3></div>${body}</article>` : "";
  }

  function chipCard(title, values, icon) {
    const body = chipList(values);
    return body ? `<article class="career-dossier-card"><div class="career-card-heading"><i class="bi ${icon}"></i><h3>${esc(title)}</h3></div>${body}</article>` : "";
  }

  function textCard(title, value, icon, maxPoints = 4) {
    const text = clean(value);
    if (!text || PLACEHOLDER.test(text)) return "";
    const points = splitPoints(text, maxPoints);
    const body = points.length > 1
      ? `<ul class="career-dossier-list">${points.map(item => `<li>${esc(item)}</li>`).join("")}</ul>`
      : `<p class="career-card-copy">${esc(shorten(text, 320))}</p>`;
    return `<article class="career-dossier-card"><div class="career-card-heading"><i class="bi ${icon}"></i><h3>${esc(title)}</h3></div>${body}</article>`;
  }

  function listHtml(values, limit = 6) {
    const items = normaliseList(values).slice(0, limit);
    return items.length ? `<ul class="career-dossier-list">${items.map(item => `<li>${esc(shorten(item, 190))}</li>`).join("")}</ul>` : "";
  }

  function chipList(values) {
    const items = normaliseList(values).slice(0, 12);
    return items.length ? `<div class="career-dossier-chips">${items.map(item => `<span>${esc(shorten(item, 110))}</span>`).join("")}</div>` : "";
  }

  function compactNote(value) {
    return `<p class="career-compact-note"><i class="bi bi-info-circle"></i><span>${esc(value)}</span></p>`;
  }

  function fact(label, value) {
    const text = clean(value);
    if (!text || PLACEHOLDER.test(text)) return "";
    return `<div><dt>${esc(label)}</dt><dd>${esc(shorten(text, 180))}</dd></div>`;
  }

  function splitPoints(value, maxPoints) {
    return unique(clean(value).split(/(?<=[.!?])\s+|;\s+/).map(clean).filter(Boolean)).slice(0, maxPoints).map(item => shorten(item, 180));
  }

  function normaliseList(value) {
    const source = Array.isArray(value) ? value : value == null ? [] : [value];
    return unique(source.flatMap(item => {
      if (Array.isArray(item)) return item.map(clean);
      const text = clean(item);
      return text ? [text] : [];
    }).filter(item => item && !PLACEHOLDER.test(item)));
  }

  function clean(value) {
    if (value == null) return "";
    if (typeof value === "string" || typeof value === "number") {
      return String(value).replace(/\[object Object\]/gi, "").replace(/\s+/g, " ").trim();
    }
    if (Array.isArray(value)) return value.map(clean).filter(Boolean).join("; ");
    if (typeof value === "object") {
      return first(
        value.label, value.name, value.title, value.qualification, value.course,
        value.programme, value.program, value.route, value.description, value.note,
        value.notes, value.text, value.value, value.institutionName, value.institution,
        value.college, value.university, value.provider, value.school
      );
    }
    return "";
  }

  function first(...values) {
    for (const value of values) {
      const text = clean(value);
      if (text) return text;
    }
    return "";
  }

  function unique(values) {
    const seen = new Set();
    return values.filter(value => {
      const key = value.toLowerCase().replace(/\s+/g, " ").trim();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  function shorten(value, max) {
    const text = clean(value);
    if (text.length <= max) return text;
    const sliced = text.slice(0, max + 1);
    const cut = sliced.lastIndexOf(" ");
    return `${sliced.slice(0, cut > max * 0.65 ? cut : max).replace(/[,:;\-\s]+$/, "")}…`;
  }

  function findBaseSection(title) {
    const target = title.toLowerCase();
    return [...document.querySelectorAll("section.career-section")].find(section =>
      clean(section.querySelector(".section-title h2")?.textContent).toLowerCase() === target
    ) || null;
  }

  function esc(value) {
    return clean(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
  }
})();

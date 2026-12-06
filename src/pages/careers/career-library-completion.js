/* Scholyn Career Library — complete-page presentation and non-placeholder safeguards */
"use strict";

(() => {
  const original = window.renderCareerDetails;
  if (typeof original !== "function") return;

  const placeholder = /not published until verified|check programme rules|varies by employer|depends on the selected programme or employer|depends on selected programme\/employer|check the exact course or employer requirement|not a universal requirement|check the exact course|check the current|where applicable/i;

  window.renderCareerDetails = function renderCompletedCareerDetails(career, domain, allCareers) {
    original(career, domain, allCareers);
    completeBaseProfile(career);
    completeV2Dossier(career, domain);
    renderConciseRelatedCareers(career, domain, allCareers);
  };

  function completeBaseProfile(career) {
    setIfWeak("whyChoose", (career.fit?.suitedFor || []).slice(0, 3).join(" ") || career.summary?.overview || career.whyChoose || career.overview);
    setIfWeak("futureScope", career.future?.demand || career.futureScope);
    setIfWeak("futureScopeCard", career.future?.demand || career.futureScope);
    setIfWeak("aiImpact", career.future?.aiImpact || career.aiImpact);
    setIfWeak("education", career.education?.minimumQualification || career.eligibility || career.educationSummary || career.educationPath);
    setIfWeak("workEnvironment", career.work?.workEnvironment || career.workEnvironment);

    // Salary stays unpublished when a role-specific source is absent. Never replace missing evidence with a synthetic benchmark.

    fillListIfWeak("dailyWorkList", array(career.work?.responsibilities, career.dailyWork));
    fillListIfWeak("prosList", array(career.reality?.advantages, career.pros));
    fillListIfWeak("consList", array(career.reality?.challenges, career.challenges, career.cons));
    fillChipsIfWeak("skillsGrid", array(career.skillProfile?.technical, career.skillProfile?.coreKnowledge, career.skills));
    fillChipsIfWeak("recruiterGrid", array(career.employment?.employerTypes, career.employerTypes));
    fillChipsIfWeak("opportunityGrid", array(career.progression?.entryRoles, career.progression?.midCareerRoles, career.progression?.seniorRoles, career.careerOpportunities));
    const entranceRoutes = array(career.education?.entranceRoutes?.map(route => route?.name), career.entranceExams);
    if (entranceRoutes.length) fillChipsIfWeak("entranceExamGrid", entranceRoutes);
  }

  function completeV2Dossier(career, domain) {
    const wrapper = document.getElementById("careerV2DecisionDossier");
    if (!wrapper) return;

    for (const section of wrapper.querySelectorAll("section.career-section")) {
      const title = section.querySelector(".section-title h2")?.textContent?.trim() || "";
      const grid = section.querySelector(":scope .container > .card-grid");
      if (!grid) continue;
      if (/School Pathway/i.test(title)) grid.classList.add("career-v2-pathway-grid");
      if (/Education, Training|What the Work|Future Scope|Career Reality/i.test(title)) grid.classList.add("career-v2-longform-grid");
      if (/Skills You Need|Career Progression|Where You Can Work/i.test(title)) grid.classList.add("career-v2-balanced-grid");
    }

    for (const card of wrapper.querySelectorAll(".content-card")) {
      const heading = card.querySelector("h3")?.textContent?.trim() || "";
      if (/Class 11–12 subjects/i.test(heading)) card.classList.add("career-v2-subject-card");
      if (/Stream eligibility/i.test(heading)) card.classList.add("career-v2-stream-card");
      replaceWeakCardContent(card, heading, career, domain);
    }

    for (const node of wrapper.querySelectorAll("p, li, .info-chip")) {
      if (!isWeak(node.textContent)) continue;
      node.remove();
    }
  }

  function replaceWeakCardContent(card, heading, career, domain) {
    if (/Stream eligibility/i.test(heading)) {
      const stream = career.schoolPathway?.streamEligibility || {};
      const current = card.querySelectorAll("p");
      const values = [
        ["PCM", stream.sciencePCM], ["PCB", stream.sciencePCB], ["Commerce", stream.commerce], ["Humanities", stream.humanities]
      ];
      if (!current.length || [...current].some(node => isWeak(node.textContent))) {
        const usable = values.filter(([, value]) => value && !isWeak(value));
        if (usable.length) card.querySelector("h3")?.insertAdjacentHTML("afterend", `<div class="career-stream-list">${usable.map(([label,value]) => `<div><strong>${escapeHtml(label)}</strong><span>${escapeHtml(value)}</span></div>`).join("")}</div>`);
        else card.remove();
        current.forEach(node => node.remove());
      }
    }

    if (/Portfolio \/ audition/i.test(heading)) {
      const paragraph = card.querySelector("p");
      if (paragraph && isWeak(paragraph.textContent)) {
        const replacement = career.education?.portfolioOrAudition || career.fit?.requirements?.drawingOrPortfolio;
        if (replacement && !isWeak(replacement)) paragraph.textContent = replacement;
        else card.remove();
      }
    }

    if (/Recommended routes/i.test(heading) && [...card.querySelectorAll("p")].some(node => isWeak(node.textContent))) {
      const route = career.educationPath || career.schoolPathway?.afterClass12Routes?.[0] || career.education?.minimumQualification;
      card.querySelectorAll("p").forEach(node => node.remove());
      card.insertAdjacentHTML("beforeend", `<p>${escapeHtml(route)}</p>`);
    }
  }

  function renderConciseRelatedCareers(career, domain, allCareers) {
    const container = document.getElementById("relatedCareerGrid");
    if (!container) return;
    const preferred = new Set((career.relatedCareers || []).map(normalizeName));
    const candidates = (allCareers || []).filter(item => item?.id && item.id !== career.id && item.profileComplete !== false);
    const ordered = [...candidates.filter(item => preferred.has(normalizeName(item.name))), ...candidates.filter(item => !preferred.has(normalizeName(item.name)))].slice(0, 3);
    container.innerHTML = ordered.map(item => {
      const summary = conciseSummary(item);
      return `<a href="details.html?domain=${encodeURIComponent(domain.id)}&career=${encodeURIComponent(item.id)}" class="career-card career-related-card"><h3>${escapeHtml(item.name)}</h3><p>${escapeHtml(summary)}</p><span>View Career <i class="bi bi-arrow-right"></i></span></a>`;
    }).join("");
  }

  function conciseSummary(item) {
    const oneLine = String(item.summary?.oneLine || item.focus || "").trim();
    if (oneLine) return limit(oneLine, 150);
    const sentence = String(item.overview || "").trim().split(/(?<=[.!?])\s+/)[0];
    return limit(sentence || `Explore the education, work and progression path for ${item.name}.`, 150);
  }


  function setIfWeak(id, value) {
    const node = document.getElementById(id);
    if (node && isWeak(node.textContent) && value) node.textContent = value;
  }
  function fillListIfWeak(id, items) {
    const node = document.getElementById(id);
    const values = array(items);
    if (!node || !values.length || !isWeak(node.textContent)) return;
    node.innerHTML = values.map(value => `<li>${escapeHtml(value)}</li>`).join("");
  }
  function fillChipsIfWeak(id, items) {
    const node = document.getElementById(id);
    const values = array(items);
    if (!node || !values.length || !isWeak(node.textContent)) return;
    node.innerHTML = values.map(value => `<span>${escapeHtml(value)}</span>`).join("");
  }
  function isWeak(value) { const text = String(value || "").trim(); return !text || text === "--" || placeholder.test(text); }
  function array(...values) { return [...new Set(values.flat(Infinity).filter(Boolean).map(value => typeof value === "object" ? value.name || value.qualification || value.note || "" : String(value)).map(value => value.trim()).filter(Boolean))]; }
  function normalizeName(value) { return String(value || "").toLowerCase().replace(/&/g,"and").replace(/[^a-z0-9]+/g," ").trim(); }
  function limit(value, max) { const text = String(value || "").trim(); return text.length <= max ? text : `${text.slice(0, max - 1).replace(/\s+\S*$/, "").trim()}…`; }
  function escapeHtml(value) { return String(value || "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#039;"); }
})();

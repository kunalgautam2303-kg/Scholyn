/* Scholyn decision dossier cross-links — explicit relationship index only */
"use strict";

(() => {
  let relationshipPromise;

  function loadRelationships() {
    if (!relationshipPromise) {
      relationshipPromise = fetch("../data/decision-relationships.json", { cache: "no-store" })
        .then(response => {
          if (!response.ok) throw new Error("Unable to load decision relationships");
          return response.json();
        });
    }
    return relationshipPromise;
  }

  function section(title, body) {
    return `<section class="career-section decision-crosslinks"><div class="container"><div class="section-title"><h2>${escapeHTML(title)}</h2></div>${body}</div></section>`;
  }
  function card(title, body) {
    return `<article class="content-card"><h3>${escapeHTML(title)}</h3>${body}</article>`;
  }
  function linkList(items, emptyText) {
    const values = Array.isArray(items) ? items.filter(Boolean) : [];
    if (!values.length) return `<p>${escapeHTML(emptyText)}</p>`;
    return `<div class="chip-grid">${values.map(item => `<a class="info-chip" href="${escapeAttribute(item.href)}">${escapeHTML(item.name)}</a>`).join("")}</div>`;
  }
  function plainList(items, emptyText) {
    const values = Array.isArray(items) ? items.filter(Boolean) : [];
    if (!values.length) return `<p>${escapeHTML(emptyText)}</p>`;
    return `<div class="chip-grid">${values.map(item => `<span class="info-chip">${escapeHTML(typeof item === "string" ? item : item.name)}</span>`).join("")}</div>`;
  }
  function insertBeforeRelated(html, id) {
    document.getElementById(id)?.remove();
    const anchor = document.getElementById("relatedCareers") || document.querySelector(".career-cta") || document.querySelector("footer");
    if (!anchor?.parentNode) return;
    const wrapper = document.createElement("div");
    wrapper.id = id;
    wrapper.innerHTML = html;
    anchor.parentNode.insertBefore(wrapper, anchor);
  }

  if (typeof window.renderCareerDetails === "function") {
    const originalCareerRender = window.renderCareerDetails;
    window.renderCareerDetails = function renderCareerDetailsWithConnections(career, domain, allCareers) {
      originalCareerRender(career, domain, allCareers);
      if (career?.schemaVersion !== 2 || !career?.id || !domain?.id) return;
      loadRelationships().then(index => {
        const relation = index.careers?.[`${domain.id}:${career.id}`];
        if (!relation) return;
        const body = `<div class="card-grid">
          ${card("Relevant entrance exams", linkList(relation.exams, "No canonical exam match is published from this career's explicit entrance-route fields yet."))}
          ${card("Source-backed course routes", linkList(relation.courses, "No canonical Course Library match is published from this career's explicit education-route fields yet."))}
          ${card("Explore institutions", `<p>Use the University Directory after choosing the exact course and entrance route. Institution-specific eligibility, fees, seats and dates remain separate checks.</p><p><a class="info-chip" href="../universities/">Open University Directory</a></p>`)}
        </div>`;
        insertBeforeRelated(section("Connected Exams, Courses & Universities", body), "careerDecisionCrosslinks");
      }).catch(error => console.warn("Decision cross-links unavailable", error));
    };
  }

  if (typeof window.renderExam === "function") {
    const originalExamRender = window.renderExam;
    window.renderExam = function renderExamWithConnections(exam) {
      originalExamRender(exam);
      if (exam?.schemaVersion !== 2 || !exam?.id) return;
      loadRelationships().then(index => {
        const relation = index.exams?.[exam.id];
        if (!relation) return;
        const unresolved = relation.unresolvedCourseOrPostNames || [];
        const body = `<div class="card-grid">
          ${card("Connected careers", linkList(relation.careers, "No exact Career Library entity match is currently published for this exam."))}
          ${card("Connected course pages", `${linkList(relation.courses, "No exact Course Library entity match is currently published for the exam's outcome names.")}${unresolved.length ? `<p><strong>Other course/post outcomes recorded:</strong></p>${plainList(unresolved, "")}` : ""}<p><a class="info-chip" href="../courses/">Browse Course Library</a></p>`)}
          ${card("Participating institutions / services", `${linkList(relation.institutions, "Institution or service names are being verified for this route.")}<p><a class="info-chip" href="../universities/">Browse University Directory</a></p>`)}
        </div>`;
        insertBeforeRelated(section("Connected Careers, Courses & Institutions", body), "examDecisionCrosslinks");
      }).catch(error => console.warn("Decision cross-links unavailable", error));
    };
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#039;");
  }
  function escapeAttribute(value) { return escapeHTML(value).replace(/`/g,"&#096;"); }
})();

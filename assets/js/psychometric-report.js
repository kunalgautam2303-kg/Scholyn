"use strict";

window.ScholynPsychometricReport = (() => {
  function render(data) {
    const root = document.getElementById("psychometricReport");
    if (!root) return;
    const report = window.ScholynPsychometricCore.read();
    if (!report) {
      root.innerHTML = `<section class="psy-report"><div class="container"><div class="report-card"><h1>No report found</h1><p>Please complete the assessment first.</p><a class="btn-primary" href="index.html">Start Assessment</a></div></div></section>`;
      return;
    }
    const student = report.student || {};
    const result = report.result || {};
    const confidence = result.confidence || { level: "Moderate", score: 0 };
    root.innerHTML = `
      <section class="psy-report"><div class="container">
        <div class="report-header"><span class="psy-badge">Career Discovery Report</span><h1>${escapeHTML(student.name || "Student")}</h1><p>Class: ${escapeHTML(student.classLevel || "-")} · Board: ${escapeHTML(student.board || "-")} · School: ${escapeHTML(student.school || "-")}</p><p>${escapeHTML(result.summary || "")}</p><div class="print-actions"><button class="btn-primary" onclick="window.print()">Print / Save PDF</button><a class="btn-outline" href="../student/dashboard.html">Open My Career Plan</a><a class="btn-outline" href="index.html">Retake Assessment</a></div></div>
        ${renderConfidence(confidence)}
        ${renderGuidanceSnapshot(result)}
        ${renderSection("Orientation Style", result.ranked?.orientation)}
        ${renderSection("Interest", result.ranked?.interests)}
        ${renderSection("Personality", result.ranked?.personality)}
        ${renderSection("Aptitude", result.ranked?.aptitude)}
        ${renderSection("Emotional Quotient", result.ranked?.eq)}
        ${renderStreams(result.streams)}${renderCareers(result.careers)}${renderNextSteps(result)}${renderNotes(result)}
        <div class="report-card notice"><h2>Guidance, Not Diagnosis</h2><p>${escapeHTML(data.test.disclaimer || "This is a career-guidance tool, not a psychological diagnosis or a final career decision. Review it with academic performance, eligibility rules, real exposure and a qualified counselor where appropriate.")}</p></div>
      </div></section>`;
  }

  function renderConfidence(c = {}) {
    return `<div class="report-section"><h2>Report Confidence</h2><div class="report-card"><h3>${escapeHTML(c.level || "Moderate")}</h3><div class="score-bar"><div class="score-fill" style="width:${safePercent(c.score)}%"></div></div><p>Completion: ${safePercent(c.completion)}% · Reverse-item risk: ${safePercent(c.reverseRisk)}% · Overlap flags: ${Number(c.flatnessPenalty || 0)}</p><p>${confidenceMeaning(c)}</p></div></div>`;
  }

  function renderGuidanceSnapshot(result = {}) {
    const strengths = unique([
      result.ranked?.interests?.[0]?.name,
      result.ranked?.aptitude?.[0]?.name,
      result.ranked?.orientation?.[0]?.name
    ]).slice(0, 3);
    const cues = unique([result.ranked?.orientation?.[0]?.summary, result.ranked?.personality?.[0]?.summary]).filter(Boolean).slice(0, 2);
    const watchouts = buildWatchouts(result);
    return `<div class="report-section"><h2>Guidance Snapshot</h2><div class="report-grid"><article class="report-card"><h3>Strengths to Validate</h3><ul>${strengths.map(value => `<li>${escapeHTML(value)}</li>`).join("") || '<li>Review your strongest patterns with real examples.</li>'}</ul><p>Validate these through subjects, projects, activities and real-world exposure.</p></article><article class="report-card"><h3>Work & Learning Cues</h3>${cues.map(value => `<p>${escapeHTML(value)}</p>`).join("") || '<p>Use your top orientation and personality patterns to discuss preferred environments.</p>'}</article><article class="report-card"><h3>Watch-outs</h3><ul>${watchouts.map(value => `<li>${escapeHTML(value)}</li>`).join("")}</ul></article></div></div>`;
  }

  function renderSection(title, items = []) {
    return `<div class="report-section"><h2>${escapeHTML(title)}</h2><div class="report-card">${items.map(item => `<div class="chart-row"><div>${escapeHTML(item.name || item.key)}</div><div class="chart-track"><div class="chart-fill" style="width:${safePercent(item.percent)}%"></div></div><strong>${safePercent(item.percent)}%</strong></div>${item.summary ? `<p>${escapeHTML(item.summary)}</p>` : ""}`).join("")}</div></div>`;
  }
  function renderStreams(streams = []) { return `<div class="report-section"><h2>Suggested Stream Discussion</h2><div class="report-grid">${streams.map(stream => `<article class="report-card"><h3>${escapeHTML(stream.stream)}</h3><p>${escapeHTML(stream.description || "")}</p><p><strong>Match Score: ${Number(stream.matchScore || 0)}</strong></p></article>`).join("")}</div></div>`; }
  function renderCareers(careers = []) { return `<div class="report-section"><h2>Career Directions to Explore</h2><div class="report-card"><div class="tag-list">${careers.map(career => `<span>${escapeHTML(career)}</span>`).join("")}</div><p>These directions are automatically saved to your Student Workspace when cloud saving is available.</p></div></div>`; }

  function renderNextSteps(result = {}) {
    const topCareer = result.careers?.[0] || "your top career direction";
    return `<div class="report-section"><h2>Practical Next Steps</h2><div class="report-grid"><article class="report-card"><h3>1. Reality-check the fit</h3><p>Find two reliable descriptions of ${escapeHTML(topCareer)} and list the actual tasks, skills and working conditions.</p></article><article class="report-card"><h3>2. Check eligibility</h3><p>Use official course, entrance-exam and institution sources to verify subjects, eligibility, duration and admission routes.</p></article><article class="report-card"><h3>3. Get exposure</h3><p>Complete a project, workshop, shadowing conversation or introductory course before treating an interest as a final choice.</p></article><article class="report-card"><h3>4. Add a milestone</h3><p>Open your Student Workspace and turn the next decision into a dated milestone.</p></article></div></div>`;
  }

  function renderNotes(result = {}) {
    const interest = result.ranked?.interests?.[0]?.name || "the top interest area";
    const aptitude = result.ranked?.aptitude?.[0]?.name || "the strongest aptitude";
    return `<div class="report-section"><h2>Counselor Review Notes</h2><div class="report-card"><p>Review whether ${escapeHTML(interest)} is supported by subjects, marks, projects and real exposure.</p><p>Check whether ${escapeHTML(aptitude)} matches classroom performance and activities.</p><p>Use this report with student interview, parent input and current eligibility rules before final decisions.</p></div></div>`;
  }

  function buildWatchouts(result) {
    const items = [];
    const confidence = Number(result.confidence?.score || 0);
    if (confidence < 80) items.push("Confidence is not high enough to treat small score differences as decisive.");
    for (const key of ["interests", "aptitude", "personality"]) {
      const ranked = result.ranked?.[key] || [];
      if (ranked.length > 1 && Math.abs(Number(ranked[0].percent || 0) - Number(ranked[1].percent || 0)) < 10) items.push(`Your top ${key} scores are close; explore more than one pathway.`);
    }
    if (!items.length) items.push("Strong scores still need eligibility checks and real-world exposure before a final choice.");
    return unique(items).slice(0, 4);
  }
  function confidenceMeaning(c) { return Number(c.score || 0) >= 80 ? "High confidence means the response pattern is internally usable for exploration; it does not make the recommendations certain." : "Treat close scores as discussion prompts and use additional academic, experiential and counseling evidence."; }
  function safePercent(value) { return Math.max(0, Math.min(100, Math.round(Number(value || 0)))); }
  function unique(values) { return [...new Set((values || []).filter(Boolean).map(value => String(value)))]; }
  function escapeHTML(value) { return String(value ?? "").replace(/[&<>"']/g, ch => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;" }[ch])); }
  return { render };
})();

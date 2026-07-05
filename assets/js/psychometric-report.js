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
        <div class="report-header"><span class="psy-badge">Career Discovery Report</span><h1>${escapeHTML(student.name || "Student")}</h1><p>Class: ${escapeHTML(student.classLevel || "-")} · Board: ${escapeHTML(student.board || "-")} · School: ${escapeHTML(student.school || "-")}</p><p>${escapeHTML(result.summary || "")}</p><div class="print-actions"><button class="btn-primary" onclick="window.print()">Print / Save PDF</button><a class="btn-outline" href="index.html">Retake Assessment</a></div></div>
        ${renderConfidence(confidence)}
        ${renderSection("Orientation Style", result.ranked?.orientation)}
        ${renderSection("Interest", result.ranked?.interests)}
        ${renderSection("Personality", result.ranked?.personality)}
        ${renderSection("Aptitude", result.ranked?.aptitude)}
        ${renderSection("Emotional Quotient", result.ranked?.eq)}
        ${renderStreams(result.streams)}${renderCareers(result.careers)}${renderNotes(result)}
        <div class="report-card notice"><h2>Important Note</h2><p>${escapeHTML(data.test.disclaimer || "This is a guidance tool and should be reviewed with a counselor.")}</p></div>
      </div></section>`;
  }
  function renderConfidence(c = {}) { return `<div class="report-section"><h2>Report Confidence</h2><div class="report-card"><h3>${escapeHTML(c.level || "Moderate")}</h3><div class="score-bar"><div class="score-fill" style="width:${c.score || 0}%"></div></div><p>Completion: ${c.completion || 0}% · Reverse-item risk: ${c.reverseRisk || 0}% · Overlap flags: ${c.flatnessPenalty || 0}</p></div></div>`; }
  function renderSection(title, items = []) { return `<div class="report-section"><h2>${escapeHTML(title)}</h2><div class="report-card">${items.map(item => `<div class="chart-row"><div>${escapeHTML(item.name || item.key)}</div><div class="chart-track"><div class="chart-fill" style="width:${item.percent}%"></div></div><strong>${item.percent}%</strong></div>${item.summary ? `<p>${escapeHTML(item.summary)}</p>` : ""}`).join("")}</div></div>`; }
  function renderStreams(streams = []) { return `<div class="report-section"><h2>Suggested Stream Discussion</h2><div class="report-grid">${streams.map(stream => `<article class="report-card"><h3>${escapeHTML(stream.stream)}</h3><p>${escapeHTML(stream.description || "")}</p><p><strong>Match Score: ${stream.matchScore}</strong></p></article>`).join("")}</div></div>`; }
  function renderCareers(careers = []) { return `<div class="report-section"><h2>Career Directions to Explore</h2><div class="report-card"><div class="tag-list">${careers.map(career => `<span>${escapeHTML(career)}</span>`).join("")}</div></div></div>`; }
  function renderNotes(result = {}) { const interest = result.ranked?.interests?.[0]?.name || "the top interest area"; const aptitude = result.ranked?.aptitude?.[0]?.name || "the strongest aptitude"; return `<div class="report-section"><h2>Counselor Review Notes</h2><div class="report-card"><p>Review whether ${escapeHTML(interest)} is supported by subjects, marks, projects and real exposure.</p><p>Check whether ${escapeHTML(aptitude)} matches classroom performance and activities.</p><p>Use this report with student interview, parent input and eligibility rules before final decisions.</p></div></div>`; }
  function escapeHTML(value) { return String(value ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[ch])); }
  return { render };
})();

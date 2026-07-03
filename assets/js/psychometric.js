"use strict";

const psychoState = { data: null, answers: {} };

document.addEventListener("DOMContentLoaded", initPsychometric);

async function initPsychometric() {
    const testRoot = document.getElementById("psychometricTest");
    const reportRoot = document.getElementById("psychometricReport");
    if (!testRoot && !reportRoot) return;
    const response = await fetch("../data/psychometric-test.json", { cache: "no-store" });
    psychoState.data = await response.json();
    if (testRoot) renderTest(testRoot);
    if (reportRoot) renderReport(reportRoot);
}

function renderTest(root) {
    const { test, questions } = psychoState.data;
    root.innerHTML = `
        <section class="psy-hero"><div class="container psy-wrap"><div><span class="psy-badge">Scholyn Assessment</span><h1>${escapeHTML(test.title)}</h1><p>${escapeHTML(test.purpose)}</p><div class="psy-actions"><a class="btn-outline" href="../index.html">Back Home</a></div></div><aside class="psy-card"><h3>Before You Start</h3><div class="psy-meta"><div><strong>${questions.length}</strong><br>Questions</div><div><strong>5-point scale</strong><br>Strongly disagree to strongly agree</div><div><strong>Report output</strong><br>Orientation, interests, traits and stream suggestions</div></div></aside></div></section>
        <section class="psy-main"><div class="container"><form id="assessmentForm" class="psy-form"><div class="student-info"><input id="studentName" placeholder="Student Name" required><input id="studentClass" placeholder="Class / Grade" required><select id="studentBoard"><option value="">Board</option><option>CBSE</option><option>CISCE</option><option>IB</option><option>Cambridge</option><option>State Board</option><option>Other</option></select><input id="studentSchool" placeholder="School Name"></div><div id="questionList"></div><div class="psy-actions"><button type="button" class="btn-outline" id="saveDraftBtn">Save Draft</button><button type="submit" class="btn-primary">Generate Report</button></div></form></div></section>
    `;
    renderQuestions();
    document.getElementById("assessmentForm").addEventListener("submit", submitAssessment);
    document.getElementById("saveDraftBtn").addEventListener("click", saveDraft);
}

function renderQuestions() {
    const list = document.getElementById("questionList");
    list.innerHTML = psychoState.data.questions.map((q, index) => `
        <article class="question-card"><div class="question-top"><div class="q-number">${index + 1}</div><h3>${escapeHTML(q.text)}</h3></div><div class="scale-row">${psychoState.data.test.scale.map(scale => `<label class="scale-option"><input type="radio" name="${q.id}" value="${scale.value}" required><span>${scale.value}</span><small>${escapeHTML(scale.label)}</small></label>`).join("")}</div></article>
    `).join("");
}

function submitAssessment(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const answers = {};
    psychoState.data.questions.forEach(q => { answers[q.id] = Number(form.querySelector(`[name="${q.id}"]:checked`)?.value || 0); });
    const result = calculateResult(answers);
    const payload = {
        student: { name: value("studentName"), classLevel: value("studentClass"), board: value("studentBoard"), school: value("studentSchool") },
        answers,
        result,
        generatedAt: new Date().toISOString(),
        testId: psychoState.data.test.id
    };
    localStorage.setItem("scholynPsychometricReport.v1", JSON.stringify(payload));
    window.location.href = "report.html";
}

function saveDraft() {
    const draft = { name: value("studentName"), classLevel: value("studentClass"), board: value("studentBoard"), school: value("studentSchool") };
    localStorage.setItem("scholynPsychometricDraft.v1", JSON.stringify(draft));
    alert("Draft saved in this browser.");
}

function calculateResult(answers) {
    const scores = { orientation: {}, interests: {}, personality: {} };
    psychoState.data.questions.forEach(q => {
        scores[q.dimension][q.key] = (scores[q.dimension][q.key] || 0) + Number(answers[q.id] || 0);
    });
    const ranked = {};
    Object.keys(scores).forEach(group => ranked[group] = Object.entries(scores[group]).sort((a,b) => b[1] - a[1]).map(([key, score]) => ({ key, score, percent: Math.round((score / maxScore(group, key)) * 100), ...psychoState.data.dimensions[group][key] })));
    return { scores, ranked, streams: recommendStreams(ranked), summary: makeSummary(ranked) };
}

function maxScore(group, key) { return psychoState.data.questions.filter(q => q.dimension === group && q.key === key).length * 5 || 5; }

function recommendStreams(ranked) {
    const topKeys = [...ranked.orientation.slice(0,2), ...ranked.interests.slice(0,3), ...ranked.personality.slice(0,2)].map(item => item.key);
    return psychoState.data.streamRules.map(rule => ({ ...rule, matchScore: rule.matchKeys.filter(key => topKeys.includes(key)).length })).filter(rule => rule.matchScore > 0).sort((a,b) => b.matchScore - a.matchScore).slice(0,4);
}

function makeSummary(ranked) {
    const orientation = ranked.orientation[0];
    const interest = ranked.interests[0];
    const personality = ranked.personality[0];
    return `The student's strongest pattern is ${orientation.name}, with primary interest in ${interest.name}. A key supporting trait is ${personality.name}. This indicates that career exploration should begin with ${interest.suggestions.slice(0,4).join(", ")} while also discussing academic eligibility and student motivation with a counselor.`;
}

function renderReport(root) {
    const payload = JSON.parse(localStorage.getItem("scholynPsychometricReport.v1") || "null");
    if (!payload) { root.innerHTML = `<section class="psy-report"><div class="container"><div class="report-card"><h1>No report found</h1><p>Please complete the assessment first.</p><a class="btn-primary" href="index.html">Start Assessment</a></div></div></section>`; return; }
    const { student, result } = payload;
    root.innerHTML = `<section class="psy-report"><div class="container"><div class="report-header"><span class="psy-badge">Career Discovery Report</span><h1>${escapeHTML(student.name || "Student")}</h1><p>Class: ${escapeHTML(student.classLevel || "-")} · Board: ${escapeHTML(student.board || "-")} · School: ${escapeHTML(student.school || "-")}</p><p>${escapeHTML(result.summary)}</p><div class="print-actions"><button class="btn-primary" onclick="window.print()">Print / Save PDF</button><a class="btn-outline" href="index.html">Retake Test</a></div></div>${renderGroup("Orientation Style", result.ranked.orientation)}${renderGroup("Interest Areas", result.ranked.interests)}${renderGroup("Personality Indicators", result.ranked.personality)}${renderStreams(result.streams)}<div class="report-card"><h2>Important Note</h2><p>This is a Scholyn guidance report, not a clinical diagnosis. Final stream or career decisions should include student interview, academic performance, parent discussion and official eligibility checks.</p></div></div></section>`;
}

function renderGroup(title, items) {
    return `<div class="report-section"><h2>${escapeHTML(title)}</h2><div class="report-grid">${items.map(item => `<article class="report-card"><h3>${escapeHTML(item.name)}</h3><div class="score-bar"><div class="score-fill" style="width:${item.percent}%"></div></div><p><strong>${item.percent}% match</strong></p><p>${escapeHTML(item.summary)}</p>${item.suggestions ? `<div class="tag-list">${item.suggestions.slice(0,6).map(tag => `<span>${escapeHTML(tag)}</span>`).join("")}</div>` : ""}</article>`).join("")}</div></div>`;
}

function renderStreams(streams) {
    return `<div class="report-section"><h2>Suggested Stream / Pathway Discussion</h2><div class="report-grid">${streams.map(stream => `<article class="report-card"><h3>${escapeHTML(stream.stream)}</h3><p>${escapeHTML(stream.description)}</p><div class="tag-list">${stream.matchKeys.map(key => `<span>${escapeHTML(key)}</span>`).join("")}</div></article>`).join("")}</div></div>`;
}

function value(id) { return document.getElementById(id)?.value.trim() || ""; }
function escapeHTML(value) { return String(value ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#039;"); }

/* ==========================================================
   Scholyn
   Exam Details — canonical Exam Profile V2 runtime
========================================================== */

"use strict";

document.addEventListener("DOMContentLoaded", initializeExamDetails);

async function initializeExamDetails() {
    const params = new URLSearchParams(window.location.search);
    const examId = params.get("exam");

    if (!examId) {
        showExamError("Exam not found.");
        return;
    }

    try {
        const data = await loadExamRuntime();
        const exam = (data.exams || []).find(item => item.id === examId);

        if (!exam) {
            showExamError("This exam is not listed in the current Scholyn Exam Library.");
            return;
        }

        document.documentElement.dataset.examSourceLayer = data.sourceLayer || "content/exams";
        renderExam(exam);
    }
    catch (error) {
        console.error(error);
        showExamError("Unable to load this exam guide right now.");
    }
}

async function loadExamRuntime() {
    const primary = await fetch("../data/exam-profiles-v2.json");
    if (primary.ok) return primary.json();
    const fallback = await fetch("../data/exam-details.json");
    if (!fallback.ok) throw new Error("Unable to load the Exam Profile V2 runtime bundle.");
    return fallback.json();
}

function renderExam(exam) {
    document.title = `${exam.name} Exam Guide | Scholyn`;

    setText("examDomain", exam.category || exam.domain || "Exam");
    setText("examName", exam.name, "Exam");
    setText("examOverview", exam.overview, `${exam.name} is an examination or selection route described in the detailed sections below.`);
    setText("examFullName", exam.fullName, exam.name);
    setText("examLevel", exam.level, "See eligibility below");
    setText("examMode", exam.patternFramework?.mode || exam.mode, "See detailed pattern below");
    setText("examFrequency", exam.frequency, exam.cyclePolicy?.summary || "See Current Cycle & Key Dates below");
    setText("examEligibility", exam.eligibilityFramework?.academicQualification || exam.eligibility, `Eligibility for ${exam.name} is detailed in the checklist below.`);
    setText("examPattern", exam.currentCycleRecord?.currentPatternOverrides?.marking || exam.patternFramework?.markingNotes || exam.examPattern, `The ${exam.name} pattern is detailed in the sections below.`);

    renderOfficialLink(exam.authority?.officialWebsite || exam.officialWebsite);
    renderAdmissionOptions(exam.admissionOrRecruitmentOutcomes?.coursesOrPosts || exam.admissionOptions, exam.name);
    renderChips("examSyllabus", (exam.syllabusFramework || []).map(section => section.subject).filter(Boolean).length
        ? (exam.syllabusFramework || []).map(section => section.subject)
        : exam.syllabus, `${exam.name} syllabus areas are detailed below.`);
    renderTimeline("applicationProcess", exam.applicationProcess, `Use the official ${exam.name} application portal and follow the active cycle instructions shown below.`);
    renderTips("preparationTips", exam.preparation?.coreStrategy || exam.preparationTips, `Prepare from the current ${exam.name} syllabus and practice the assessment format shown below.`);
    renderChips("acceptedBy", exam.admissionOrRecruitmentOutcomes?.institutionsOrServices || exam.acceptedBy, `${exam.name} is accepted for the programmes, posts or services listed in the detailed outcome section below.`);
    renderRelatedCareers(exam.relatedCareers, exam.name);
}

function renderOfficialLink(url) {
    const link = document.getElementById("officialExamLink");
    const textLink = document.getElementById("officialExamTextLink");
    const card = document.getElementById("officialExamCard");
    if (!link && !textLink && !card) return;
    if (!url) {
        if (link) link.hidden = true;
        if (card) card.hidden = true;
        return;
    }
    if (link) { link.hidden = false; link.href = url; }
    if (card) card.hidden = false;
    if (textLink) { textLink.href = url; textLink.textContent = url; }
}

function renderAdmissionOptions(items, examName) {
    const container = document.getElementById("admissionOptions");
    if (!container) return;
    const values = normalizeItems(items);
    container.innerHTML = values.length > 0
        ? values.slice(0, 8).map(item => `<article class="mini-card admission-card"><i class="bi bi-mortarboard-fill"></i><h3>${escapeHTML(toText(item))}</h3></article>`).join("")
        : `<article class="mini-card admission-card"><i class="bi bi-mortarboard-fill"></i><h3>${escapeHTML(`${examName} leads to the admission, recruitment or qualification outcomes described below.`)}</h3></article>`;
}

function renderChips(containerId, items, fallbackText) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const values = normalizeItems(items).map(toText).filter(Boolean);
    container.innerHTML = values.length
        ? values.map(item => `<span class="info-chip">${escapeHTML(item)}</span>`).join("")
        : `<span class="info-chip">${escapeHTML(fallbackText)}</span>`;
}

function renderTimeline(containerId, items, fallbackText) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const values = normalizeItems(items).map(toText).filter(Boolean);
    container.innerHTML = (values.length ? values : [fallbackText]).map((item, index) => `<div class="timeline-item"><span>${index + 1}</span><p>${escapeHTML(item)}</p></div>`).join("");
}

function renderTips(containerId, items, fallbackText) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const values = normalizeItems(items).map(toText).filter(Boolean);
    container.innerHTML = (values.length ? values : [fallbackText]).slice(0, 6).map(item => `<article class="mini-card"><i class="bi bi-check-circle-fill"></i><h3>${escapeHTML(item)}</h3></article>`).join("");
}

function renderRelatedCareers(careers, examName) {
    const container = document.getElementById("relatedCareerGrid");
    if (!container) return;
    const values = normalizeItems(careers).slice(0, 4);
    container.innerHTML = values.length > 0
        ? values.map(item => {
            const career = typeof item === "string"
                ? { name: item, domainName: "Related career", href: `index.html?search=${encodeURIComponent(item)}` }
                : item;
            return `<article class="mini-card related-card"><i class="bi bi-compass-fill"></i><h3>${escapeHTML(career.name || "Related career")}</h3><p>${escapeHTML(career.domainName || career.domain || `Connected to ${examName}`)}</p><a href="${escapeAttribute(career.href || `index.html?search=${encodeURIComponent(career.name || "")}`)}">View Career <i class="bi bi-arrow-right"></i></a></article>`;
        }).join("")
        : `<article class="mini-card related-card"><i class="bi bi-compass-fill"></i><h3>Explore connected outcomes</h3><p>${escapeHTML(`${examName} connects to the courses, posts or professional outcomes listed above.`)}</p></article>`;
}

function setText(id, value, fallbackText = "See the detailed exam section below.") {
    const element = document.getElementById(id);
    if (!element) return;
    element.textContent = value || fallbackText;
}

function normalizeItems(items) { return Array.isArray(items) ? items.filter(Boolean) : []; }
function toText(item) { return typeof item === "string" ? item : (item?.name || item?.title || item?.label || item?.value || ""); }
function escapeHTML(value) { return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;"); }
function escapeAttribute(value) { return escapeHTML(value).replace(/`/g, "&#096;"); }
function showExamError(message) { setText("examName", "Exam Not Found", "Exam Not Found"); setText("examOverview", message, message); }

/* ==========================================================
   Scholyn
   Entrance Exam Library — filters, sorting and comparison
========================================================== */

"use strict";

let examLibrary = [];
const examFilters = {
    search: "",
    levelGroup: "",
    domain: "",
    scope: "",
    examType: "",
    modeGroup: "",
    mathRequirement: "",
    biologyRequirement: "",
    cycle: "",
    sort: "name"
};
const selectedExamIds = new Set();

document.addEventListener("DOMContentLoaded", initializeExamLibrary);

async function initializeExamLibrary() {
    try {
        const params = new URLSearchParams(window.location.search);
        const data = await loadExamLibraryJSON("exams.json");
        examLibrary = Array.isArray(data.exams) ? data.exams : [];
        examFilters.search = params.get("search") || "";
        examFilters.levelGroup = params.get("level") || "";
        examFilters.domain = params.get("domain") || "";
        examFilters.scope = params.get("scope") || "";
        examFilters.examType = params.get("type") || "";
        examFilters.modeGroup = params.get("mode") || "";
        examFilters.mathRequirement = params.get("math") || "";
        examFilters.biologyRequirement = params.get("biology") || "";
        examFilters.cycle = params.get("cycle") || "";
        examFilters.sort = params.get("sort") || "name";

        renderExamFilterBar();
        initializeExamSearch();
        applyExamFilters();
    }
    catch (error) {
        console.error(error);
        renderExamLibraryError();
    }
}

async function loadExamLibraryJSON(fileName) {
    const response = await fetch(`../data/${fileName}`);
    if (!response.ok) throw new Error(`Unable to load ${fileName}`);
    return response.json();
}

function renderExamFilterBar() {
    const container = document.querySelector(".exam-guides .container");
    const title = container?.querySelector(".section-title");
    if (!container || !title || document.getElementById("examDecisionFilters")) return;

    const domains = [...new Set(examLibrary.map(exam => exam.domain || exam.category).filter(Boolean))]
        .sort((a, b) => String(a).localeCompare(String(b)));

    const filters = document.createElement("div");
    filters.id = "examDecisionFilters";
    filters.className = "exam-filter-panel";
    filters.innerHTML = `
        <div class="exam-filter-heading">
            <div>
                <strong>Decision filters</strong>
                <span id="examResultCount"></span>
            </div>
            <button id="clearExamFilters" type="button" class="exam-filter-clear">Clear filters</button>
        </div>
        <div class="exam-filter-grid">
            ${selectMarkup("examLevelFilter", "Stage", [
                ["", "All stages"],
                ["after-class-10", "After Class 10"],
                ["after-class-12", "After Class 12 / UG"],
                ["after-graduation", "After graduation / PG"],
                ["varies", "Varies"]
            ], examFilters.levelGroup)}
            ${selectMarkup("examDomainFilter", "Domain", [["", "All domains"], ...domains.map(value => [value, value])], examFilters.domain)}
            ${selectMarkup("examScopeFilter", "Scope", [
                ["", "All scopes"], ["national", "National"], ["state", "State"], ["institution", "Institution"],
                ["professional", "Professional"], ["international", "International"], ["mixed", "Mixed"]
            ], examFilters.scope)}
            ${selectMarkup("examTypeFilter", "Route", [
                ["", "All routes"], ["entrance", "Entrance / admission"], ["recruitment", "Recruitment"], ["professional", "Professional / certification"]
            ], examFilters.examType)}
            ${selectMarkup("examModeFilter", "Mode", [["", "All modes"], ["online", "Online / CBT"], ["offline", "Offline / paper"], ["varies", "Varies"]], examFilters.modeGroup)}
            ${selectMarkup("examMathFilter", "Mathematics", [["", "Any Maths rule"], ["required", "Maths required"], ["not-stated", "Not stated as required"], ["varies", "Varies / verify"]], examFilters.mathRequirement)}
            ${selectMarkup("examBiologyFilter", "Biology", [["", "Any Biology rule"], ["required", "Biology required"], ["not-stated", "Not stated as required"], ["varies", "Varies / verify"]], examFilters.biologyRequirement)}
            ${selectMarkup("examCycleFilter", "Current cycle", [["", "Any cycle status"], ["verified", "Verified cycle available"], ["awaiting", "Awaiting verified cycle"]], examFilters.cycle)}
            ${selectMarkup("examSort", "Sort", [["name", "Alphabetical"], ["domain", "Domain"], ["verified", "Verified cycle first"]], examFilters.sort)}
        </div>
        <p class="exam-filter-note"><i class="bi bi-shield-check"></i> Application-open and upcoming-date filters appear only after a source-backed Exam Cycle record exists; Scholyn does not infer them from old dates.</p>
    `;
    title.insertAdjacentElement("afterend", filters);

    const bindings = [
        ["examLevelFilter", "levelGroup"], ["examDomainFilter", "domain"], ["examScopeFilter", "scope"],
        ["examTypeFilter", "examType"], ["examModeFilter", "modeGroup"], ["examMathFilter", "mathRequirement"],
        ["examBiologyFilter", "biologyRequirement"], ["examCycleFilter", "cycle"], ["examSort", "sort"]
    ];
    bindings.forEach(([id, key]) => document.getElementById(id)?.addEventListener("change", event => {
        examFilters[key] = event.target.value;
        applyExamFilters({ updateUrl: true });
    }));
    document.getElementById("clearExamFilters")?.addEventListener("click", clearExamFilters);
}

function selectMarkup(id, label, options, selected) {
    return `<label class="exam-filter-field"><span>${escapeHTML(label)}</span><select id="${escapeAttribute(id)}">${options.map(([value, text]) => `<option value="${escapeAttribute(value)}"${value === selected ? " selected" : ""}>${escapeHTML(text)}</option>`).join("")}</select></label>`;
}

function initializeExamSearch() {
    const input = document.getElementById("examSearch");
    const button = document.getElementById("examSearchBtn");
    if (!input) return;
    input.value = examFilters.search;

    const run = ({ shouldScroll = false } = {}) => {
        examFilters.search = input.value.trim();
        applyExamFilters({ updateUrl: true });
        if (shouldScroll) document.querySelector(".exam-guides")?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    input.addEventListener("input", () => run());
    input.addEventListener("keydown", event => {
        if (event.key === "Enter") {
            event.preventDefault();
            run({ shouldScroll: true });
        }
    });
    button?.addEventListener("click", () => run({ shouldScroll: true }));
}

function applyExamFilters({ updateUrl = false } = {}) {
    const query = examFilters.search.toLowerCase();
    let exams = examLibrary.filter(exam => {
        const domain = exam.domain || exam.category || "";
        const searchable = normalizeExamText([exam.name, exam.description, domain, exam.category, exam.level, exam.scope, exam.examType]);
        if (query && !searchable.includes(query)) return false;
        if (examFilters.levelGroup && exam.levelGroup !== examFilters.levelGroup) return false;
        if (examFilters.domain && domain !== examFilters.domain) return false;
        if (examFilters.scope && exam.scope !== examFilters.scope) return false;
        if (examFilters.examType && exam.examType !== examFilters.examType) return false;
        if (examFilters.modeGroup && exam.modeGroup !== examFilters.modeGroup) return false;
        if (examFilters.mathRequirement && exam.mathRequirement !== examFilters.mathRequirement) return false;
        if (examFilters.biologyRequirement && exam.biologyRequirement !== examFilters.biologyRequirement) return false;
        if (examFilters.cycle === "verified" && !exam.verifiedCycleAvailable) return false;
        if (examFilters.cycle === "awaiting" && exam.verifiedCycleAvailable) return false;
        return true;
    });

    exams = sortExamResults(exams, examFilters.sort);
    renderExamLibrary(exams);
    updateResultCount(exams.length);
    renderExamComparison();
    if (updateUrl) updateExamFilterUrl();
}

function sortExamResults(exams, sort) {
    const copy = [...exams];
    if (sort === "domain") return copy.sort((a, b) => `${a.domain || a.category} ${a.name}`.localeCompare(`${b.domain || b.category} ${b.name}`));
    if (sort === "verified") return copy.sort((a, b) => Number(Boolean(b.verifiedCycleAvailable)) - Number(Boolean(a.verifiedCycleAvailable)) || a.name.localeCompare(b.name));
    return copy.sort((a, b) => a.name.localeCompare(b.name));
}

function renderExamLibrary(exams) {
    const grid = document.getElementById("allExamGrid");
    if (!grid) return;
    if (exams.length === 0) {
        grid.innerHTML = `<div class="empty-state"><i class="bi bi-journal-x"></i><h3>No exams match these filters.</h3><p>Clear one or more filters or search for another pathway.</p></div>`;
        return;
    }

    grid.innerHTML = exams.map(exam => `
        <article class="exam-card library-item">
            <div class="exam-card-topline">
                <span class="career-tag">${escapeHTML(exam.domain || exam.category || "Entrance Exam")}</span>
                <label class="exam-compare-toggle" title="Compare up to three exams">
                    <input type="checkbox" data-compare-exam="${escapeAttribute(exam.id)}"${selectedExamIds.has(exam.id) ? " checked" : ""}>
                    <span>Compare</span>
                </label>
            </div>
            <h3>${escapeHTML(exam.name)}</h3>
            <p>${escapeHTML(exam.description)}</p>
            <div class="exam-card-meta">
                ${exam.level ? `<span>${escapeHTML(exam.level)}</span>` : ""}
                ${exam.scope ? `<span>${escapeHTML(exam.scope)}</span>` : ""}
                <span class="${exam.verifiedCycleAvailable ? "cycle-verified" : "cycle-awaiting"}">${exam.verifiedCycleAvailable ? "Cycle verified" : "Cycle awaiting verification"}</span>
            </div>
            <div class="exam-card-actions">
                <a href="exam.html?exam=${encodeURIComponent(exam.id)}">View Exam Guide <i class="bi bi-arrow-right"></i></a>
                ${exam.officialWebsite ? `<a href="${escapeAttribute(exam.officialWebsite)}" target="_blank" rel="noopener noreferrer">Official Page <i class="bi bi-box-arrow-up-right"></i></a>` : ""}
            </div>
        </article>
    `).join("");

    grid.querySelectorAll("[data-compare-exam]").forEach(input => input.addEventListener("change", event => {
        const id = event.currentTarget.dataset.compareExam;
        if (event.currentTarget.checked) {
            if (selectedExamIds.size >= 3) {
                event.currentTarget.checked = false;
                return;
            }
            selectedExamIds.add(id);
        } else selectedExamIds.delete(id);
        renderExamComparison();
    }));
}

function renderExamComparison() {
    const container = document.querySelector(".exam-guides .container");
    if (!container) return;
    let panel = document.getElementById("examComparisonPanel");
    if (!panel) {
        panel = document.createElement("section");
        panel.id = "examComparisonPanel";
        panel.className = "exam-comparison-panel";
        container.appendChild(panel);
    }

    const selected = [...selectedExamIds].map(id => examLibrary.find(exam => exam.id === id)).filter(Boolean);
    if (selected.length < 2) {
        panel.hidden = true;
        panel.innerHTML = "";
        return;
    }
    panel.hidden = false;
    const rows = [
        ["Stage / level", exam => exam.level || "Verify"],
        ["Domain", exam => exam.domain || exam.category || "—"],
        ["Scope", exam => exam.scope || "Verify"],
        ["Route", exam => exam.examType || "Entrance"],
        ["Mode", exam => exam.mode || "Verify"],
        ["Mathematics", exam => requirementLabel(exam.mathRequirement)],
        ["Biology", exam => requirementLabel(exam.biologyRequirement)],
        ["Current cycle", exam => exam.verifiedCycleAvailable ? "Verified cycle data available" : "Awaiting verified cycle record"]
    ];
    panel.innerHTML = `
        <div class="exam-compare-heading"><div><span>Compare Exams</span><h2>${selected.map(exam => escapeHTML(exam.name)).join(" vs ")}</h2></div><button id="clearExamComparison" type="button">Clear comparison</button></div>
        <div class="exam-comparison-scroll"><table><thead><tr><th>Factor</th>${selected.map(exam => `<th>${escapeHTML(exam.name)}</th>`).join("")}</tr></thead><tbody>${rows.map(([label, getValue]) => `<tr><th>${escapeHTML(label)}</th>${selected.map(exam => `<td>${escapeHTML(getValue(exam))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
        <p class="exam-filter-note">Comparison uses stable Exam Profile V2 fields. Dates, fees and registration status are shown only when a verified Exam Cycle record exists.</p>
    `;
    document.getElementById("clearExamComparison")?.addEventListener("click", () => {
        selectedExamIds.clear();
        document.querySelectorAll("[data-compare-exam]").forEach(input => { input.checked = false; });
        renderExamComparison();
    });
}

function requirementLabel(value) {
    return ({ required: "Required", "not-stated": "Not stated as required", varies: "Varies / verify" })[value] || "Verify official eligibility";
}

function updateResultCount(count) {
    const element = document.getElementById("examResultCount");
    if (element) element.textContent = `${count} of ${examLibrary.length} exams`;
}

function clearExamFilters() {
    Object.assign(examFilters, { search: "", levelGroup: "", domain: "", scope: "", examType: "", modeGroup: "", mathRequirement: "", biologyRequirement: "", cycle: "", sort: "name" });
    const input = document.getElementById("examSearch");
    if (input) input.value = "";
    const mappings = { examLevelFilter: "", examDomainFilter: "", examScopeFilter: "", examTypeFilter: "", examModeFilter: "", examMathFilter: "", examBiologyFilter: "", examCycleFilter: "", examSort: "name" };
    Object.entries(mappings).forEach(([id, value]) => { const element = document.getElementById(id); if (element) element.value = value; });
    applyExamFilters({ updateUrl: true });
}

function updateExamFilterUrl() {
    const url = new URL(window.location.href);
    const mapping = { search: "search", levelGroup: "level", domain: "domain", scope: "scope", examType: "type", modeGroup: "mode", mathRequirement: "math", biologyRequirement: "biology", cycle: "cycle", sort: "sort" };
    Object.entries(mapping).forEach(([key, param]) => {
        const value = examFilters[key];
        if (value && !(key === "sort" && value === "name")) url.searchParams.set(param, value);
        else url.searchParams.delete(param);
    });
    window.history.replaceState({}, "", url.toString());
}

function renderExamLibraryError() {
    const grid = document.getElementById("allExamGrid");
    if (!grid) return;
    grid.innerHTML = `<div class="empty-state"><i class="bi bi-exclamation-circle"></i><h3>Unable to load entrance exams.</h3></div>`;
}

function normalizeExamText(values) {
    return values.filter(Boolean).join(" ").toLowerCase();
}

function escapeHTML(value) {
    return String(value || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

function escapeAttribute(value) {
    return escapeHTML(value).replace(/`/g, "&#096;");
}

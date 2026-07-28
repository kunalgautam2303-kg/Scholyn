"use strict";

const universityState = {
    universities: [],
    filtered: [],
    visibleLimit: 120,
    pageSize: 120
};

const universityDataFiles = ["../data/universities.json"];

const universityExamRouteMap = {
    "aat": "jee-paper-2",
    "aiims nursing": "aiims-b-sc-nursing",
    "cat": "cat",
    "ceed": "ceed",
    "clat": "clat",
    "cuet": "cuet-ug",
    "cuet where applicable": "cuet-ug",
    "gate": "gate-for-pg",
    "gmat": "gmat",
    "gpat": "gpat",
    "icar aieea": "icar-aieea",
    "institute admission process": "institute-specific-admissions",
    "jee main": "jee-main",
    "jee main paper 2": "jee-paper-2",
    "neet": "neet-ug",
    "neet pg": "neet-pg",
    "nift": "nift-entrance",
    "niper jee": "niper-jee",
    "nata": "nata",
    "university admission process": "institute-specific-admissions"
};

const programTemplatesByStream = {
    Engineering: [
        ["UG", "B.Tech / B.E.", "4 years", "Class 12 PCM; entrance or counselling route as notified"],
        ["PG", "M.Tech / M.E.", "2 years", "Relevant bachelor's degree; GATE or institute criteria where applicable"]
    ],
    Medicine: [
        ["UG", "MBBS / Allied Health Programs", "4-5.5 years", "Class 12 PCB; NEET or official route where applicable"],
        ["PG", "Medical PG / Allied Health PG", "2-3 years", "Relevant UG degree; entrance/counselling route as applicable"]
    ],
    Design: [
        ["UG", "B.Des / Undergraduate Design Programs", "4 years", "Class 12; design aptitude, portfolio or institute criteria"],
        ["PG", "M.Des / Postgraduate Design Programs", "2 years", "Relevant bachelor's degree; CEED/NID/NIFT/institute route where applicable"]
    ],
    Management: [
        ["UG", "BBA / BMS / Integrated Management", "3-5 years", "Class 12; entrance or merit route varies"],
        ["PG", "MBA / PGDM", "2 years", "Graduation; CAT/XAT/CMAT/GMAT/institute route where applicable"]
    ],
    Law: [
        ["UG", "LLB / Integrated Law Programs", "3-5 years", "Class 12 for integrated law or graduation for LLB"],
        ["PG", "LLM", "1-2 years", "LLB or equivalent law degree"]
    ],
    Architecture: [
        ["UG", "B.Arch / Planning Programs", "4-5 years", "Class 12 PCM; NATA/JEE Paper 2 or institute rules"],
        ["PG", "M.Arch / M.Plan", "2 years", "Relevant bachelor's degree"]
    ],
    Pharmacy: [
        ["UG", "B.Pharm / Pharm.D", "4-6 years", "Class 12 PCB/PCM; state or institute route"],
        ["PG", "M.Pharm", "2 years", "Relevant pharmacy degree; GPAT/institute route where applicable"]
    ],
    Commerce: [
        ["UG", "B.Com / BBA / Economics", "3-4 years", "Class 12; merit or entrance route varies"],
        ["PG", "M.Com / Finance / Economics", "2 years", "Relevant bachelor's degree"]
    ],
    Science: [
        ["UG", "B.Sc / BS Programs", "3-4 years", "Class 12 with relevant science subjects"],
        ["PG", "M.Sc Programs", "2 years", "Relevant bachelor's degree"]
    ],
    Arts: [
        ["UG", "BA / Liberal Arts Programs", "3-4 years", "Class 12; merit or entrance route varies"],
        ["PG", "MA Programs", "2 years", "Relevant bachelor's degree"]
    ]
};

document.addEventListener("DOMContentLoaded", initializeUniversityDirectory);

async function initializeUniversityDirectory() {
    try {
        const data = await loadUniversityData();
        universityState.universities = normalizeUniversityData(data);

        if (document.getElementById("universityGrid")) initializeUniversityIndex();
        if (document.getElementById("universityDetail")) initializeUniversityDetail();
    } catch (error) {
        console.error("Unable to load university directory", error);
        showDirectoryError("Unable to load university directory. Please refresh the page.");
    }
}

async function loadUniversityData() {
    let lastError = null;

    for (const file of universityDataFiles) {
        try {
            const response = await fetch(file, { cache: "no-store" });
            if (!response.ok) throw new Error(`${file} failed with ${response.status}`);
            return response.json();
        } catch (error) {
            lastError = error;
        }
    }

    throw lastError || new Error("University data could not be loaded.");
}

function normalizeUniversityData(data) {
    if (!data || !Array.isArray(data.universities)) return [];
    return data.universities
        .filter(item => item && item.indexable !== false)
        .sort((first, second) => String(first.name || "").localeCompare(String(second.name || "")));
}

function initializeUniversityIndex() {
    populateUniversityFilters();
    updateUniversityStats();
    wireUniversitySearch();

    const params = new URLSearchParams(window.location.search);
    setValue("universitySearch", params.get("search") || "");
    setValue("headerUniversitySearch", params.get("search") || "");
    setValue("stateFilter", params.get("state") || "");
    setValue("typeFilter", params.get("type") || "");
    setValue("streamFilter", params.get("stream") || "");

    applyUniversityFilters();
}

function populateUniversityFilters() {
    populateSelect("stateFilter", uniqueSorted(universityState.universities.map(item => item.state)), "All states");
    populateSelect("typeFilter", uniqueSorted(universityState.universities.map(item => item.type)), "All types");
    populateSelect("streamFilter", uniqueSorted(universityState.universities.flatMap(item => item.streams || [])), "All streams");
}

function populateSelect(id, values, defaultLabel) {
    const select = document.getElementById(id);
    if (!select) return;

    select.innerHTML = `<option value="">${escapeHTML(defaultLabel)}</option>`;
    values.forEach(value => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = value;
        select.appendChild(option);
    });
}

function updateUniversityStats() {
    setText("institutionCount", universityState.universities.length);
    setText("programCount", universityState.universities.reduce((total, item) => total + getProgramCount(item), 0));
    setText("stateCount", uniqueSorted(universityState.universities.map(item => item.state)).length);
    setText("streamCount", uniqueSorted(universityState.universities.flatMap(item => item.streams || [])).length);
}

function wireUniversitySearch() {
    const searchInput = document.getElementById("universitySearch");
    const headerSearch = document.getElementById("headerUniversitySearch");
    const searchButton = document.getElementById("universitySearchBtn");
    const filters = ["stateFilter", "typeFilter", "streamFilter"].map(id => document.getElementById(id)).filter(Boolean);

    [searchInput, headerSearch].forEach(input => {
        if (!input) return;
        const liveResults = createUniversityLiveResults(input);

        input.addEventListener("input", () => {
            syncUniversityQuery(input.value);
            renderUniversityLiveResults(input, liveResults);
            applyUniversityFilters();
        });

        input.addEventListener("focus", () => renderUniversityLiveResults(input, liveResults));
        input.addEventListener("keydown", event => {
            if (event.key === "Enter") {
                event.preventDefault();
                syncUniversityQuery(input.value);
                applyUniversityFilters({ updateUrl: true, shouldScroll: true });
                liveResults.hidden = true;
            }
        });

        document.addEventListener("click", event => {
            if (!input.contains(event.target) && !liveResults.contains(event.target)) liveResults.hidden = true;
        });
    });

    if (searchButton) searchButton.addEventListener("click", () => applyUniversityFilters({ updateUrl: true, shouldScroll: true }));

    const loadMoreButton = document.getElementById("loadMoreUniversities");
    if (loadMoreButton) {
        loadMoreButton.addEventListener("click", () => {
            universityState.visibleLimit += universityState.pageSize;
            applyUniversityFilters({ keepVisibleLimit: true });
        });
    }

    filters.forEach(filter => filter.addEventListener("change", () => applyUniversityFilters({ updateUrl: true })));
}

function syncUniversityQuery(value) {
    setValue("universitySearch", value);
    setValue("headerUniversitySearch", value);
}

function applyUniversityFilters(options = {}) {
    if (!options.keepVisibleLimit) universityState.visibleLimit = universityState.pageSize;

    const query = (getValue("universitySearch") || getValue("headerUniversitySearch")).trim();
    const state = getValue("stateFilter");
    const type = getValue("typeFilter");
    const stream = getValue("streamFilter");
    const tokens = normalizeText(query).split(" ").filter(Boolean);

    const results = universityState.universities
        .filter(item => !state || item.state === state)
        .filter(item => !type || item.type === type)
        .filter(item => !stream || (item.streams || []).includes(stream))
        .map(item => ({ item, score: scoreUniversity(item, tokens) }))
        .filter(entry => !tokens.length || entry.score > 0)
        .sort((first, second) => tokens.length && second.score !== first.score ? second.score - first.score : first.item.name.localeCompare(second.item.name))
        .map(entry => entry.item);

    universityState.filtered = results;
    renderUniversityCards(results);
    updateResultsSummary(results.length, query, state, type, stream);
    renderActiveFilters(query, state, type, stream);
    updateLoadMoreButton();

    if (options.updateUrl) updateUniversityUrl(query, state, type, stream);
    if (options.shouldScroll) document.querySelector(".uni-directory-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function scoreUniversity(item, tokens) {
    if (!tokens.length) return 1;

    const name = normalizeText(item.name);
    const aliases = item.aliases || [];
    const aliasText = normalizeText(aliases.join(" "));
    const location = normalizeText([item.city, item.state].join(" "));
    const type = normalizeText(item.type);
    const secondary = normalizeText([
        getInstitutionSummary(item),
        ...(item.streams || []),
        ...(item.entranceExams || [])
    ].join(" "));

    return tokens.reduce((score, token) => {
        if (aliases.some(alias => normalizeText(alias) === token)) return score + 22;
        if (name.startsWith(token)) return score + 18;
        if (name.includes(token)) return score + 14;
        if (aliases.some(alias => normalizeText(alias).startsWith(token))) return score + 12;
        if (aliasText.includes(token)) return score + 9;
        if (location.includes(token)) return score + 6;
        if (type.includes(token)) return score + 3;
        if (secondary.includes(token)) return score + 3;
        return score;
    }, 0);
}

function renderUniversityCards(universities) {
    const grid = document.getElementById("universityGrid");
    const empty = document.getElementById("universityEmpty");
    if (!grid) return;

    if (!universities.length) {
        grid.innerHTML = "";
        if (empty) empty.hidden = false;
        return;
    }

    if (empty) empty.hidden = true;
    grid.innerHTML = universities.slice(0, universityState.visibleLimit).map(renderUniversityCard).join("");
}

function renderUniversityCard(item) {
    const streams = (item.streams || []).slice(0, 5).map(stream => `<span class="uni-stream-chip">${escapeHTML(stream)}</span>`).join("");
    const extraStreams = (item.streams || []).length > 5 ? `<span class="uni-stream-chip">+${(item.streams || []).length - 5} more</span>` : "";
    const officialWebsite = item.officialWebsite || item.sourceUrl || "#";
    const programCount = getProgramCount(item);
    const examCount = (item.entranceExams || []).length;
    const streamCount = (item.streams || []).length;
    const statCards = [
        programCount > 0 ? `<div><strong>${escapeHTML(programCount)}</strong><small>Programs</small></div>` : "",
        examCount > 0 ? `<div><strong>${escapeHTML(examCount)}</strong><small>Exams</small></div>` : "",
        streamCount > 0 ? `<div><strong>${escapeHTML(streamCount)}</strong><small>Streams</small></div>` : ""
    ].filter(Boolean).join("");

    return `
        <article class="university-card">
            <span class="uni-card-type">${escapeHTML(item.type || "Institution")}</span>
            <h3><a href="details.html?id=${encodeURIComponent(item.id)}">${escapeHTML(item.name)}</a></h3>
            ${(item.aliases || []).length ? `<div class="uni-aliases">${escapeHTML((item.aliases || []).slice(0, 3).join(" / "))}</div>` : ""}
            <div class="uni-location"><i class="bi bi-geo-alt"></i>${escapeHTML(item.city || "")}, ${escapeHTML(item.state || "")}</div>
            <p>${escapeHTML(getInstitutionSummary(item))}</p>
            <div class="uni-streams">${streams}${extraStreams}</div>
            ${statCards ? `<div class="uni-card-meta">${statCards}</div>` : ""}
            <div class="uni-card-actions">
                <a href="details.html?id=${encodeURIComponent(item.id)}">View Details</a>
                <a href="${escapeAttribute(officialWebsite)}" target="_blank" rel="noopener">${escapeHTML(item.officialWebsiteLabel || "Official Site")}</a>
            </div>
        </article>
    `;
}

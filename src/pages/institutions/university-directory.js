"use strict";

const universityState = {
    universities: [],
    filtered: [],
    visibleLimit: 120,
    pageSize: 120,
    careerContext: null
};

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
    if (!window.ScholynInstitutionData?.load) {
        throw new Error("Canonical institution data loader is unavailable.");
    }
    return window.ScholynInstitutionData.load({
        baseUrl: "../data/institutions"
    });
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
    applyCareerLibraryContext(params);

    applyUniversityFilters();
}

function applyCareerLibraryContext(params) {
    if (params.get("from") !== "career-library") return;
    const careerName = String(params.get("careerName") || "").trim();
    const domainName = String(params.get("domainName") || "").trim();
    if (!careerName && !domainName) return;

    const label = careerName || domainName;
    universityState.careerContext = {
        careerId: String(params.get("career") || "").trim(),
        careerName,
        domainId: String(params.get("careerDomain") || "").trim(),
        domainName,
        initialSearch: String(params.get("search") || "").trim()
    };

    document.body.classList.add("career-linked-college-library");
    document.title = `${label} Courses & College Library | Scholyn`;

    const hero = document.querySelector(".uni-hero-copy");
    const kicker = hero?.querySelector(".uni-kicker");
    const title = hero?.querySelector("h1");
    const copy = hero?.querySelector("p");
    if (kicker) kicker.innerHTML = '<i class="bi bi-signpost-split"></i> Career-linked College Library';
    if (title) title.textContent = careerName
        ? `Courses & colleges related to ${careerName}`
        : `${domainName} Courses & College Library`;
    if (copy) copy.textContent = "These results come from Scholyn’s canonical College & University Library and are ranked using verified programme titles, specialisations, streams, entrance routes and institution data. Confirm the current programme on the institution’s official page before applying.";

    const sectionTitle = document.querySelector(".uni-directory-section .uni-section-head h2");
    if (sectionTitle) sectionTitle.textContent = careerName
        ? `${careerName} College Library`
        : `${domainName} College Library`;

    preserveCareerLibraryContextInUrl(params);
}

function preserveCareerLibraryContextInUrl(params) {
    if (typeof updateUniversityUrl !== "function") return;
    const originalUpdate = updateUniversityUrl;
    const contextEntries = ["from", "careerDomain", "domainName", "career", "careerName"]
        .map(key => [key, params.get(key)])
        .filter(([, value]) => value);
    updateUniversityUrl = function updateUniversityUrlWithCareerContext(query, state, type, stream) {
        originalUpdate(query, state, type, stream);
        const url = new URL(window.location.href);
        contextEntries.forEach(([key, value]) => url.searchParams.set(key, value));
        history.replaceState(null, "", `${url.pathname}${url.search}`);
    };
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
    const normalizeQueryTokens = value => normalizeText(value)
        .replace(/\bdefense\b/g, "defence")
        .split(" ")
        .filter(token => token && token !== "and" && token !== "the");
    const queryTokens = normalizeQueryTokens(query);
    const context = universityState.careerContext;
    const contextTokens = context && query === context.initialSearch
        ? normalizeQueryTokens(context.domainName)
        : [];
    const tokens = [...new Set([...queryTokens, ...contextTokens])];

    const results = universityState.universities
        .filter(item => !state || item.state === state)
        .filter(item => !type || item.type === type)
        .filter(item => !stream || (item.streams || []).includes(stream))
        .map(item => ({ item, score: scoreUniversity(item, tokens, query) }))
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

function scoreUniversity(item, tokens, rawQuery = "") {
    if (!tokens.length) return 1;

    const name = normalizeText(item.name);
    const aliases = item.aliases || [];
    const aliasText = normalizeText(aliases.join(" "));
    const location = normalizeText([item.city, item.state].join(" "));
    const type = normalizeText(item.type);
    const programmeText = normalizeText(getUniversityProgrammeSearchValues(item).join(" "));
    const secondary = normalizeText([
        getInstitutionSummary(item),
        ...(item.streams || []),
        ...(item.entranceExams || [])
    ].join(" "));
    const phrase = normalizeText(rawQuery);

    let score = phrase && programmeText.includes(phrase) ? 45 : 0;
    score += tokens.reduce((tokenScore, token) => {
        if (aliases.some(alias => normalizeText(alias) === token)) return tokenScore + 22;
        if (name.startsWith(token)) return tokenScore + 18;
        if (name.includes(token)) return tokenScore + 14;
        if (programmeText.includes(token)) return tokenScore + 13;
        if (aliases.some(alias => normalizeText(alias).startsWith(token))) return tokenScore + 12;
        if (aliasText.includes(token)) return tokenScore + 9;
        if (location.includes(token)) return tokenScore + 6;
        if (type.includes(token)) return tokenScore + 3;
        if (secondary.includes(token)) return tokenScore + 3;
        return tokenScore;
    }, 0);
    return score;
}

function getUniversityProgrammeSearchValues(item) {
    return (item.programs || item.programmes || item.courses || []).flatMap(program => {
        if (typeof program === "string") return [program];
        const record = program || {};
        return [
            record.name,
            record.title,
            record.programme,
            record.program,
            record.course,
            record.stream,
            record.level,
            ...(Array.isArray(record.specializations) ? record.specializations : []),
            ...(Array.isArray(record.specialisations) ? record.specialisations : [])
        ].filter(Boolean);
    });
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

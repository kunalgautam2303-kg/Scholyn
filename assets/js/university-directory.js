"use strict";

const universityState = {
    universities: [],
    filtered: [],
    visibleLimit: 120,
    pageSize: 120
};

const universityListDataFiles = [
    "../data/universities.json",
    "../data/university-index.json"
];

const universityDetailDataFiles = [
    "../data/university-details.json",
    "../data/universities.json"
];

const universityExamRouteMap = {
    "aat": "jee-paper-2",
    "aiims nursing": "aiims-b-sc-nursing",
    "dat": "private-design-tests",
    "dseu admission process": "institute-specific-admissions",
    "gate": "gate-for-pg",
    "gat": "private-design-tests",
    "gmat": "gmat",
    "gpat": "gpat",
    "iicd entrance": "private-design-tests",
    "iicd entrance test": "private-design-tests",
    "institute entrance": "institute-entrance",
    "interview": "institute-specific-admissions",
    "jee main paper 2": "jee-paper-2",
    "met smeat": "private-design-tests",
    "neat mds": "neet-pg",
    "neet mds": "neet-pg",
    "nift": "nift-entrance",
    "nimcet": "nimcet-for-mca",
    "official counselling": "institute-specific-admissions",
    "official counseling": "institute-specific-admissions",
    "pearl academy dat": "private-design-tests",
    "pearl academy entrance": "private-design-tests",
    "pearl academy gpt": "private-design-tests",
    "personal interview": "institute-specific-admissions",
    "pg dat": "private-design-tests",
    "portfolio": "private-design-tests",
    "portfolio evaluation": "private-design-tests",
    "portfolio interview": "private-design-tests",
    "situation test": "private-design-tests",
    "smeat": "private-design-tests",
    "smi admission process": "institute-specific-admissions",
    "state agriculture entrance": "state-agriculture-entrance-tests",
    "state nursing entrance": "aiims-exams",
    "state pharmacy entrance": "state-pharmacy-entrance",
    "state polytechnic entrance": "state-polytechnic-entrance",
    "studio test": "private-design-tests",
    "test 1": "institute-specific-admissions",
    "test 2": "institute-specific-admissions",
    "u dat": "private-design-tests",
    "u mat": "institute-specific-admissions",
    "uid dat": "private-design-tests",
    "wud dat": "private-design-tests",
    "wudat": "private-design-tests"
};

const programTemplatesByStream = {
    Engineering: [
        ["UG", "B.Tech / B.E.", "4 years", "Class 12 PCM; entrance/merit route as notified"],
        ["PG", "M.Tech / M.E.", "2 years", "Relevant bachelor's degree; GATE/institute criteria"]
    ],
    Medicine: [
        ["UG", "MBBS / Allied Health Programs", "4-5.5 years", "Class 12 PCB; NEET or institute/state route as applicable"],
        ["PG", "Medical PG / Allied Health PG", "2-3 years", "Relevant UG degree; entrance/counseling route as applicable"]
    ],
    Design: [
        ["UG", "B.Des / Undergraduate Design Programs", "4 years", "Class 12; design aptitude test, portfolio or institute criteria"],
        ["PG", "M.Des / Postgraduate Design Programs", "2 years", "Relevant bachelor's degree; CEED/NID/institute route where applicable"]
    ],
    Management: [
        ["UG", "BBA / BMS / Integrated Management", "3-5 years", "Class 12; entrance/merit route varies"],
        ["PG", "MBA / PGDM", "2 years", "Graduation; CAT/XAT/CMAT/GMAT/institute route where applicable"]
    ],
    "Computer Applications": [
        ["UG", "BCA / B.Sc Computer Science", "3-4 years", "Class 12; mathematics/computer criteria vary"],
        ["PG", "MCA / M.Sc Computer Science", "2 years", "Relevant bachelor's degree; NIMCET/university route where applicable"]
    ],
    Polytechnic: [
        ["Diploma", "Engineering Diploma", "3 years", "Class 10 or Class 12 as per state technical board rules"],
        ["Lateral Entry", "Diploma to B.Tech Lateral Entry", "3 years", "Diploma with required marks; state/institute route"]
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
        ["UG", "B.Pharm / Pharm.D", "4-6 years", "Class 12 PCB/PCM; state/institute route"],
        ["PG", "M.Pharm", "2 years", "Relevant pharmacy degree; GPAT/institute route where applicable"]
    ],
    Commerce: [
        ["UG", "B.Com / BBA / Economics", "3-4 years", "Class 12; merit/entrance route varies"],
        ["PG", "M.Com / Finance / Economics", "2 years", "Relevant bachelor's degree"]
    ],
    Science: [
        ["UG", "B.Sc / BS Programs", "3-4 years", "Class 12 with relevant science subjects"],
        ["PG", "M.Sc Programs", "2 years", "Relevant bachelor's degree"]
    ],
    Arts: [
        ["UG", "BA / Liberal Arts Programs", "3-4 years", "Class 12; merit/entrance route varies"],
        ["PG", "MA Programs", "2 years", "Relevant bachelor's degree"]
    ]
};

document.addEventListener("DOMContentLoaded", initializeUniversityDirectory);

async function initializeUniversityDirectory() {
    try {
        if (document.getElementById("universityGrid")) {
            const data = await loadUniversityData(universityListDataFiles);
            universityState.universities = Array.isArray(data.universities) ? data.universities : [];
            initializeUniversityIndex();
        }

        if (document.getElementById("universityDetail")) {
            const data = await loadUniversityData(universityDetailDataFiles);
            universityState.universities = Array.isArray(data.universities) ? data.universities : [];
            initializeUniversityDetail();
        }
    } catch (error) {
        console.error("Unable to load university directory", error);
        showDirectoryError("Unable to load university directory. Please refresh the page.");
    }
}

async function loadUniversityData(files) {
    let lastError = null;

    for (const file of files) {
        try {
            const response = await fetch(file, { cache: "no-store" });
            if (!response.ok) {
                throw new Error(`${file} failed with ${response.status}`);
            }
            return response.json();
        } catch (error) {
            lastError = error;
        }
    }

    throw lastError || new Error("University data could not be loaded.");
}

function initializeUniversityIndex() {
    populateUniversityFilters();
    updateUniversityStats();
    wireUniversitySearch();

    const params = new URLSearchParams(window.location.search);
    const initialQuery = params.get("search") || "";
    const initialState = params.get("state") || "";
    const initialType = params.get("type") || "";
    const initialStream = params.get("stream") || "";

    setValue("universitySearch", initialQuery);
    setValue("headerUniversitySearch", initialQuery);
    setValue("stateFilter", initialState);
    setValue("typeFilter", initialType);
    setValue("streamFilter", initialStream);

    applyUniversityFilters();
}

function populateUniversityFilters() {
    const states = uniqueSorted(universityState.universities.map(item => item.state));
    const types = uniqueSorted(universityState.universities.map(item => item.type));
    const streams = uniqueSorted(universityState.universities.flatMap(item => item.streams || []));

    populateSelect("stateFilter", states, "All states");
    populateSelect("typeFilter", types, "All types");
    populateSelect("streamFilter", streams, "All streams");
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
    const institutions = universityState.universities.length;
    const programs = universityState.universities.reduce((total, item) => total + getProgramCount(item), 0);
    const states = uniqueSorted(universityState.universities.map(item => item.state)).length;
    const streams = uniqueSorted(universityState.universities.flatMap(item => item.streams || [])).length;

    setText("institutionCount", institutions);
    setText("programCount", programs);
    setText("stateCount", states);
    setText("streamCount", streams);
}

function wireUniversitySearch() {
    const searchInput = document.getElementById("universitySearch");
    const headerSearch = document.getElementById("headerUniversitySearch");
    const searchButton = document.getElementById("universitySearchBtn");
    const filters = ["stateFilter", "typeFilter", "streamFilter"]
        .map(id => document.getElementById(id))
        .filter(Boolean);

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
            if (!input.contains(event.target) && !liveResults.contains(event.target)) {
                liveResults.hidden = true;
            }
        });
    });

    if (searchButton) {
        searchButton.addEventListener("click", () => {
            applyUniversityFilters({ updateUrl: true, shouldScroll: true });
        });
    }

    const loadMoreButton = document.getElementById("loadMoreUniversities");
    if (loadMoreButton) {
        loadMoreButton.addEventListener("click", () => {
            universityState.visibleLimit += universityState.pageSize;
            applyUniversityFilters({ keepVisibleLimit: true });
        });
    }

    filters.forEach(filter => {
        filter.addEventListener("change", () => applyUniversityFilters({ updateUrl: true }));
    });
}

function syncUniversityQuery(value) {
    setValue("universitySearch", value);
    setValue("headerUniversitySearch", value);
}

function applyUniversityFilters(options = {}) {
    if (!options.keepVisibleLimit) {
        universityState.visibleLimit = universityState.pageSize;
    }

    const query = (getValue("universitySearch") || getValue("headerUniversitySearch")).trim();
    const state = getValue("stateFilter");
    const type = getValue("typeFilter");
    const stream = getValue("streamFilter");
    const tokens = normalizeText(query).split(" ").filter(Boolean);

    let results = universityState.universities
        .filter(item => !state || item.state === state)
        .filter(item => !type || item.type === type)
        .filter(item => !stream || (item.streams || []).includes(stream))
        .map(item => ({ item, score: scoreUniversity(item, tokens) }))
        .filter(entry => !tokens.length || entry.score > 0)
        .sort((first, second) => {
            if (tokens.length && second.score !== first.score) return second.score - first.score;
            return first.item.name.localeCompare(second.item.name);
        })
        .map(entry => entry.item);

    universityState.filtered = results;
    renderUniversityCards(results);
    updateResultsSummary(results.length, query, state, type, stream);
    renderActiveFilters(query, state, type, stream);
    updateLoadMoreButton();

    if (options.updateUrl) {
        updateUniversityUrl(query, state, type, stream);
    }

    if (options.shouldScroll) {
        document.querySelector(".uni-directory-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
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
        ...(item.entranceExams || []),
        ...getProgramsForDisplay(item).flatMap(program => [program.name, program.stream, program.level, program.eligibility])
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
    const streams = (item.streams || []).slice(0, 5)
        .map(stream => `<span class="uni-stream-chip">${escapeHTML(stream)}</span>`)
        .join("");
    const extraStreams = (item.streams || []).length > 5
        ? `<span class="uni-stream-chip">+${(item.streams || []).length - 5} more</span>`
        : "";

    return `
        <article class="university-card">
            <span class="uni-card-type">${escapeHTML(item.type)}</span>
            <h3><a href="details.html?id=${encodeURIComponent(item.id)}">${escapeHTML(item.name)}</a></h3>
            ${(item.aliases || []).length ? `<div class="uni-aliases">${escapeHTML((item.aliases || []).slice(0, 3).join(" / "))}</div>` : ""}
            <div class="uni-location"><i class="bi bi-geo-alt"></i>${escapeHTML(item.city)}, ${escapeHTML(item.state)}</div>
            <p>${escapeHTML(getInstitutionSummary(item))}</p>
            <div class="uni-streams">${streams}${extraStreams}</div>
            <div class="uni-card-meta">
                <div><strong>${escapeHTML(getProgramCount(item))}</strong><small>Programs</small></div>
                <div><strong>${escapeHTML((item.entranceExams || []).length)}</strong><small>Exams</small></div>
                <div><strong>${escapeHTML((item.streams || []).length)}</strong><small>Streams</small></div>
            </div>
            <div class="uni-card-actions">
                <a href="details.html?id=${encodeURIComponent(item.id)}">View Details</a>
                <a href="${escapeAttribute(item.officialWebsite)}" target="_blank" rel="noopener">${escapeHTML(item.officialWebsiteLabel || "Official Site")}</a>
            </div>
        </article>
    `;
}

function updateResultsSummary(count, query, state, type, stream) {
    const summary = document.getElementById("resultsSummary");
    if (!summary) return;

    const active = [query && `"${query}"`, state, type, stream].filter(Boolean);
    const suffix = active.length ? ` for ${active.join(", ")}` : "";
    const visible = Math.min(count, universityState.visibleLimit);
    summary.textContent = `Showing ${visible} of ${count} institution${count === 1 ? "" : "s"}${suffix}. Search or filter to narrow the full directory.`;
}

function updateLoadMoreButton() {
    const button = document.getElementById("loadMoreUniversities");
    if (!button) return;

    const remaining = Math.max(universityState.filtered.length - universityState.visibleLimit, 0);
    button.hidden = remaining === 0;
    button.textContent = remaining > 0
        ? `Load More Institutions (${remaining} more)`
        : "Load More Institutions";
}

function renderActiveFilters(query, state, type, stream) {
    const row = document.getElementById("activeFilters");
    if (!row) return;

    const filters = [
        query ? `Search: ${query}` : "",
        state ? `State: ${state}` : "",
        type ? `Type: ${type}` : "",
        stream ? `Stream: ${stream}` : ""
    ].filter(Boolean);

    row.innerHTML = filters.map(filter => `<span>${escapeHTML(filter)}</span>`).join("");
}

function updateUniversityUrl(query, state, type, stream) {
    const params = new URLSearchParams();
    if (query) params.set("search", query);
    if (state) params.set("state", state);
    if (type) params.set("type", type);
    if (stream) params.set("stream", stream);

    const nextUrl = `${window.location.pathname}${params.toString() ? `?${params}` : ""}`;
    window.history.replaceState({}, "", nextUrl);
}

function createUniversityLiveResults(input) {
    const wrapper = input.closest(".uni-search-box") || input.closest(".uni-header-search") || input.parentElement;
    const results = document.createElement("div");
    results.className = "live-search-results";
    results.hidden = true;
    wrapper.style.position = "relative";
    wrapper.appendChild(results);
    return results;
}

function renderUniversityLiveResults(input, results) {
    const query = input.value.trim();
    const tokens = normalizeText(query).split(" ").filter(Boolean);

    if (!query || query.length < 1) {
        results.hidden = true;
        results.innerHTML = "";
        return;
    }

    const matches = universityState.universities
        .map(item => ({ item, score: scoreUniversity(item, tokens) }))
        .filter(entry => entry.score > 0)
        .sort((first, second) => second.score - first.score)
        .slice(0, 7);

    if (!matches.length) {
        results.hidden = true;
        results.innerHTML = "";
        return;
    }

    results.innerHTML = matches.map(({ item }) => `
        <button type="button" class="live-search-item" data-query="${escapeAttribute(item.name)}">
            <strong>${escapeHTML(item.name)}</strong>
            <span>${escapeHTML(item.city)}, ${escapeHTML(item.state)} - ${escapeHTML((item.streams || []).slice(0, 3).join(", "))}</span>
        </button>
    `).join("");
    results.hidden = false;

    results.querySelectorAll("button").forEach(button => {
        button.addEventListener("click", () => {
            syncUniversityQuery(button.dataset.query || "");
            results.hidden = true;
            applyUniversityFilters({ updateUrl: true, shouldScroll: true });
        });
    });
}

function initializeUniversityDetail() {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");
    const university = universityState.universities.find(item => item.id === id);

    if (!university) {
        showDetailNotFound();
        return;
    }

    document.title = `${university.name} | Scholyn`;
    renderDetailHero(university);
    renderPrograms(university);
    renderAdmissionSteps(university);
    renderAdmissionProfile(university);
    renderFeeStructure(university);
    renderEntranceExams(university);
    renderQuickFacts(university);
    renderStudentNotes(university);
}

function renderDetailHero(item) {
    const target = document.getElementById("detailHero");
    if (!target) return;

    const streams = (item.streams || [])
        .map(stream => `<span class="uni-stream-chip">${escapeHTML(stream)}</span>`)
        .join("");

    target.innerHTML = `
        <div class="uni-detail-title">
            <span class="uni-kicker">${escapeHTML(item.type)}</span>
            <h1>${escapeHTML(item.name)}</h1>
            <p>${escapeHTML(getInstitutionSummary(item))}</p>
            <div class="uni-location"><i class="bi bi-geo-alt"></i>${escapeHTML(item.city)}, ${escapeHTML(item.state)}, ${escapeHTML(item.country || "India")}</div>
            <div class="uni-streams">${streams}</div>
            <div class="uni-detail-actions">
                <a href="${escapeAttribute(item.officialWebsite)}" target="_blank" rel="noopener">
                    <i class="bi bi-box-arrow-up-right"></i> ${escapeHTML(item.officialWebsiteLabel || "Official Website")}
                </a>
                <a href="${escapeAttribute(item.admissionsWebsite)}" target="_blank" rel="noopener">
                    <i class="bi bi-send-check"></i> ${escapeHTML(item.admissionsWebsiteLabel || "Admission Page")}
                </a>
            </div>
        </div>
        <aside class="uni-detail-card">
            <h2>Official Source Links</h2>
            <div class="detail-source">
                <a href="${escapeAttribute(item.officialWebsite)}" target="_blank" rel="noopener">
                    ${escapeHTML(item.officialWebsiteLabel || "Institution website")} <span>Open</span>
                </a>
                <a href="${escapeAttribute(item.admissionsWebsite)}" target="_blank" rel="noopener">
                    ${escapeHTML(item.admissionsWebsiteLabel || "Admissions page")} <span>Open</span>
                </a>
            </div>
            <p>${escapeHTML(getInstitutionSource(item))}</p>
        </aside>
    `;
}

function renderPrograms(item) {
    const target = document.getElementById("programList");
    if (!target) return;

    target.innerHTML = getProgramsForDisplay(item).map(program => `
        <article class="program-card">
            <span>${escapeHTML(program.level)} - ${escapeHTML(program.stream)}</span>
            <h3>${escapeHTML(program.name)}</h3>
            <p><strong>Duration:</strong> ${escapeHTML(program.duration)}</p>
            <p><strong>Eligibility:</strong> ${escapeHTML(program.eligibility)}</p>
            <p><strong>Possible exams:</strong> ${renderInlineExamLinks(program.entranceExams || [])}</p>
            ${renderProgramSpecializations(program)}
            ${program.sourceUrl ? `<a class="program-source-link" href="${escapeAttribute(program.sourceUrl)}" target="_blank" rel="noopener">Official course source <i class="bi bi-box-arrow-up-right"></i></a>` : ""}
        </article>
    `).join("");
}

function renderProgramSpecializations(program) {
    if (!Array.isArray(program.specializations) || !program.specializations.length) return "";

    return `
        <div class="program-specializations">
            ${program.specializations.map(item => `<span>${escapeHTML(item)}</span>`).join("")}
        </div>
    `;
}

function renderAdmissionSteps(item) {
    const target = document.getElementById("admissionSteps");
    if (!target) return;

    const steps = [
        ["bi-link-45deg", "Open official links", "Start from the official website and admissions page shown above. Dates, fees and seat matrix can change every year."],
        ["bi-clipboard2-check", "Check eligibility", `Match your class, subjects and stream with the program requirements for ${item.name}.`],
        ["bi-pencil-square", "Prepare exams", `Common routes here include ${(item.entranceExams || []).slice(0, 5).join(", ")}.`],
        ["bi-calendar-check", "Apply and track", "Submit forms on the official portal, save acknowledgement details and monitor counseling or merit-list updates."]
    ];

    target.innerHTML = steps.map(([icon, title, text]) => `
        <article class="admission-step">
            <i class="bi ${icon}"></i>
            <h3>${escapeHTML(title)}</h3>
            <p>${escapeHTML(text)}</p>
        </article>
    `).join("");
}

function renderAdmissionProfile(item) {
    const target = document.getElementById("admissionProfile");
    if (!target) return;

    const profile = getAdmissionProfile(item);
    const examCards = (profile.entranceExams || []).map(exam => `
        <article class="admission-profile-card">
            <span>${escapeHTML(exam.appliesTo || "Admission route")}</span>
            <h3>${escapeHTML(exam.name)}</h3>
            ${exam.mode ? `<p><strong>Mode:</strong> ${escapeHTML(exam.mode)}</p>` : ""}
            ${exam.pattern ? `<p><strong>Pattern:</strong> ${escapeHTML(exam.pattern)}</p>` : ""}
            ${Array.isArray(exam.syllabus) && exam.syllabus.length ? `
                <div class="profile-chip-list">
                    ${exam.syllabus.map(topic => `<span>${escapeHTML(topic)}</span>`).join("")}
                </div>
            ` : ""}
            ${renderExamGuideLink(exam.name)}
            ${exam.officialUrl ? `<a href="${escapeAttribute(exam.officialUrl)}" target="_blank" rel="noopener">Official exam/admission source <i class="bi bi-box-arrow-up-right"></i></a>` : ""}
        </article>
    `).join("");

    const stageCard = profile.selectionProcess && profile.selectionProcess.length ? `
        <article class="admission-profile-card wide">
            <span>Selection process</span>
            <h3>How admission is usually evaluated</h3>
            <ol>
                ${profile.selectionProcess.map(step => `<li>${escapeHTML(step)}</li>`).join("")}
            </ol>
        </article>
    ` : "";

    target.innerHTML = examCards || stageCard
        ? `${examCards}${stageCard}`
        : `
            <article class="admission-profile-card wide">
                <span>Official verification needed</span>
                <h3>Admission details are not fully published in the imported source.</h3>
                <p>Use the official website/admission link above to confirm entrance test, counseling route, syllabus, dates and selection rules.</p>
            </article>
        `;
}

function renderFeeStructure(item) {
    const target = document.getElementById("feeStructure");
    if (!target) return;

    const profile = getAdmissionProfile(item);
    const fees = profile.feeStructure || {};
    const items = fees.items || [];

    const cards = items.map(fee => `
        <article class="fee-card">
            <span>${escapeHTML(fee.frequency || "Fee")}</span>
            <h3>${escapeHTML(fee.program || "Program fee")}</h3>
            <strong>${escapeHTML(fee.amount || "See official fee page")}</strong>
            ${fee.note ? `<p>${escapeHTML(fee.note)}</p>` : ""}
            ${fee.sourceUrl ? `<a href="${escapeAttribute(fee.sourceUrl)}" target="_blank" rel="noopener">Official fee source <i class="bi bi-box-arrow-up-right"></i></a>` : ""}
        </article>
    `).join("");

    target.innerHTML = cards || `
        <article class="fee-card wide">
            <span>Fee verification</span>
            <h3>${escapeHTML(fees.title || "Official fee details should be verified before applying.")}</h3>
            <p>${escapeHTML(fees.note || "Fee structure may vary by program, campus, category, hostel and admission year.")}</p>
            ${fees.sourceUrl ? `<a href="${escapeAttribute(fees.sourceUrl)}" target="_blank" rel="noopener">Open official fee page <i class="bi bi-box-arrow-up-right"></i></a>` : ""}
        </article>
    `;
}

function renderEntranceExams(item) {
    const target = document.getElementById("entranceExamList");
    if (!target) return;

    target.innerHTML = (item.entranceExams || [])
        .map(exam => `
            <a href="${escapeAttribute(getExamLibraryHref(exam))}">
                ${escapeHTML(exam)}
            </a>
        `)
        .join("");
}

function renderInlineExamLinks(exams) {
    const values = (Array.isArray(exams) ? exams : [])
        .map(item => String(item || "").trim())
        .filter(Boolean);

    if (!values.length) {
        return "Check official admission page";
    }

    return `
        <span class="inline-exam-links">
            ${values.map(exam => `
                <a class="inline-exam-link" href="${escapeAttribute(getExamLibraryHref(exam))}">
                    ${escapeHTML(exam)}
                </a>
            `).join("")}
        </span>
    `;
}

function renderExamGuideLink(examName) {
    if (!examName) return "";

    return `
        <a class="exam-guide-link" href="${escapeAttribute(getExamLibraryHref(examName))}">
            View exam guide <i class="bi bi-arrow-right"></i>
        </a>
    `;
}

function getExamLibraryHref(examName) {
    const normalized = normalizeText(examName);
    const mappedExamId = universityExamRouteMap[normalized];

    if (mappedExamId) {
        return `../careers/exam.html?exam=${encodeURIComponent(mappedExamId)}`;
    }

    const directExamId = slugify(examName);
    return `../careers/exam.html?exam=${encodeURIComponent(directExamId)}`;
}

function slugify(value) {
    return String(value || "")
        .toLowerCase()
        .replace(/&/g, "and")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
}

function renderQuickFacts(item) {
    const target = document.getElementById("quickFacts");
    if (!target) return;

    const facts = [
        ["Institution type", item.type],
        ["Also known as", (item.aliases || []).join(", ")],
        ["Location", `${item.city}, ${item.state}`],
        ["Streams", (item.streams || []).join(", ")],
        ["Programs listed", `${getProgramCount(item)}`],
        ["Last reviewed", item.lastReviewed || "2026-07-01"]
    ];

    target.innerHTML = facts.map(([label, value]) => `
        <div>
            <strong>${escapeHTML(label)}</strong>
            <span>${escapeHTML(value)}</span>
        </div>
    `).join("");
}

function renderStudentNotes(item) {
    const target = document.getElementById("studentNotes");
    if (!target) return;

    const notes = [
        ["Scholarships", item.scholarships || "Scholarships, fee waivers or financial aid may be available as per official institutional rules."],
        ["Hostel", item.hostel || "Hostel/campus facilities vary by campus and program. Check the official website or official regulator source for latest details."],
        ["Placements", item.placement || "Placement and internship details vary by department and program. Check official placement/admission pages."],
        ["Verification", item.verificationStatus || getVerificationStatus(item)]
    ];

    target.innerHTML = notes.map(([label, value]) => `
        <div>
            <strong>${escapeHTML(label)}</strong>
            <span>${escapeHTML(value)}</span>
        </div>
    `).join("");
}

function showDetailNotFound() {
    const target = document.getElementById("detailHero");
    if (!target) return;

    target.innerHTML = `
        <div class="uni-empty">
            <i class="bi bi-exclamation-circle"></i>
            <h3>Institution not found</h3>
            <p>Please return to the directory and choose another college or university.</p>
            <a class="uni-outline-link" href="index.html">Back to Directory</a>
        </div>
    `;
}

function getProgramCount(item) {
    return item.programCount || (item.programs || []).length || getProgramsForDisplay(item).length;
}

function getAdmissionProfile(item) {
    if (item.admissionProfile) return item.admissionProfile;

    return {
        entranceExams: (item.entranceExams || []).slice(0, 5).map(exam => ({
            name: exam,
            appliesTo: "Program-dependent",
            mode: "Check official admission notice",
            pattern: "Pattern and syllabus vary by institution, counseling route and admission year.",
            syllabus: ["Eligibility rules", "Entrance/counseling notification", "Official admission dates"],
            officialUrl: item.admissionsWebsite || item.officialWebsite
        })),
        selectionProcess: [
            "Open the official admission source linked above.",
            "Confirm eligibility, entrance/counseling route, fee schedule and dates.",
            "Apply only through the official institution or counseling portal."
        ],
        feeStructure: {
            title: "Fee details vary by course and admission year.",
            note: "Imported regulator records may not include verified fee amounts. Check the official admission/fee page before applying.",
            sourceUrl: item.admissionsWebsite || item.officialWebsite,
            items: []
        }
    };
}

function getInstitutionSummary(item) {
    if (item.summary) return item.summary;

    if (item.sourceCategory === "AICTE Approved Institutions") {
        return `${item.name} is listed in AICTE's approval process institution data. Students should verify current admissions, affiliation, courses and approvals on the institute, affiliating university and official AICTE sources.`;
    }

    if (item.sourceCategory === "UGC Autonomous Colleges") {
        return `${item.name} is listed by UGC as an autonomous college. Students should verify course-specific admission details on the college or affiliating university website.`;
    }

    return `${item.name} is listed in official/public higher-education references for ${(item.streams || ["higher education"]).join(", ")} programs.`;
}

function getInstitutionSource(item) {
    if (item.source) return item.source;
    if (item.sourceCategory === "AICTE Approved Institutions") {
        return "AICTE Groupwise Bifurcation of Institutions for Approval Process 2025-26";
    }
    if (item.sourceCategory === "UGC Autonomous Colleges") {
        return "University Grants Commission autonomous colleges list";
    }
    return "Official institution website and public higher-education references.";
}

function getVerificationStatus(item) {
    if (item.sourceCategory === "AICTE Approved Institutions") return "Listed in AICTE approval process data";
    if (item.sourceCategory === "UGC Autonomous Colleges") return "Listed by UGC as an autonomous college";
    if (item.sourceCategory === "NMC MBBS Colleges") return "Listed by NMC for MBBS";
    return "Official/public source link added";
}

function getProgramsForDisplay(item) {
    if (Array.isArray(item.programs) && item.programs.length) {
        return item.programs;
    }

    const exams = item.entranceExams && item.entranceExams.length
        ? item.entranceExams
        : ["Institute Entrance"];
    const streams = item.streams && item.streams.length ? item.streams : ["General"];

    return streams.flatMap(stream => {
        const templates = programTemplatesByStream[stream] || [
            ["UG", `${stream} Undergraduate Programs`, "3-4 years", "Class 12; check official admission rules"],
            ["PG", `${stream} Postgraduate Programs`, "2 years", "Relevant bachelor's degree; check official admission rules"]
        ];

        return templates.map(([level, name, duration, eligibility]) => ({
            level,
            name,
            stream,
            duration,
            eligibility,
            entranceExams: exams.slice(0, 5)
        }));
    }).slice(0, 12);
}

function showDirectoryError(message) {
    const grid = document.getElementById("universityGrid") || document.getElementById("detailHero");
    if (!grid) return;

    grid.innerHTML = `
        <div class="uni-empty">
            <i class="bi bi-exclamation-circle"></i>
            <h3>Could not load data</h3>
            <p>${escapeHTML(message)}</p>
        </div>
    `;
}

function uniqueSorted(values) {
    return Array.from(new Set(values.filter(Boolean))).sort((a, b) => a.localeCompare(b));
}

function setText(id, value) {
    const target = document.getElementById(id);
    if (target) target.textContent = value;
}

function setValue(id, value) {
    const target = document.getElementById(id);
    if (target) target.value = value || "";
}

function getValue(id) {
    const target = document.getElementById(id);
    return target ? target.value : "";
}

function normalizeText(value) {
    return String(value || "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
}

function escapeHTML(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function escapeAttribute(value) {
    return escapeHTML(value).replace(/`/g, "&#096;");
}

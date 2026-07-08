"use strict";

const universityState = {
    universities: [],
    filtered: [],
    visibleLimit: 120,
    pageSize: 120
};

const universityListDataFiles = [
    "../data/universities.json"
];

const universityDetailDataFiles = [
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
            universityState.universities = normalizeUniversityData(data);
            initializeUniversityIndex();
        }

        if (document.getElementById("universityDetail")) {
            const data = await loadUniversityData(universityDetailDataFiles);
            universityState.universities = normalizeUniversityData(data);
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

function normalizeUniversityData(data) {
    if (!data || !Array.isArray(data.universities)) return [];
    return data.universities.filter(item => item?.indexable !== false);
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
            if (!liveResults.contains(event.target) && event.target !== input) {
                liveResults.hidden = true;
            }
        });
    });

    if (searchButton) {
        searchButton.addEventListener("click", () => applyUniversityFilters({ updateUrl: true, shouldScroll: true }));
    }

    filters.forEach(filter => {
        filter.addEventListener("change", () => applyUniversityFilters({ updateUrl: true, shouldScroll: true }));
    });
}

/* ==========================================================
   Scholyn
   Career Library
   Data rule: list JSON is the category index; detail JSON is the
   source of truth for career name, content and canonical ID.
========================================================== */

"use strict";

const careerLibraryState = {
    domains: [],
    careers: [],
    selectedDomainId: ""
};

const domainIconMap = {
    engineering: "bi-cpu-fill",
    medicine: "bi-heart-pulse-fill",
    "allied-medicine": "bi-heart-pulse-fill",
    design: "bi-palette-fill",
    law: "bi-bank2",
    management: "bi-briefcase-fill",
    "ai-data-science": "bi-robot",
    "data-science-artificial-intelligence": "bi-robot",
    "commerce-finance": "bi-cash-coin",
    "commerce-accounts": "bi-cash-coin",
    "finance-banking": "bi-cash-coin",
    psychology: "bi-person-heart",
    "media-communication": "bi-camera-video-fill",
    architecture: "bi-buildings-fill",
    education: "bi-mortarboard-fill",
    "education-training": "bi-mortarboard-fill",
    sports: "bi-trophy-fill",
    "agriculture-environment": "bi-tree-fill",
    "food-agriculture": "bi-tree-fill",
    "life-science-environment": "bi-tree-fill",
    "humanities-social-sciences": "bi-people-fill",
    "hospitality-tourism": "bi-cup-hot-fill",
    "hotel-management": "bi-cup-hot-fill",
    "pure-sciences-research": "bi-flask",
    "performing-arts": "bi-music-note-beamed",
    "defence-public-services": "bi-shield-fill-check",
    defense: "bi-shield-fill-check",
    "vocational-skills": "bi-tools",
    "computer-applications-it": "bi-pc-display",
    "computer-application-it": "bi-pc-display",
    "cybersecurity-ethical-hacking": "bi-shield-lock-fill",
    "ethical-hacking": "bi-shield-lock-fill",
    "animation-graphics": "bi-palette-fill",
    "film-making": "bi-camera-reels-fill",
    "marketing-advertising": "bi-megaphone-fill"
};

const sharedDetailFilesByDomain = {
    "allied-medicine": ["medicine-details.json"],
    "computer-application-it": ["computer-applications-it-details.json", "ai-data-science-details.json"],
    "data-science-artificial-intelligence": ["ai-data-science-details.json"],
    "commerce-accounts": ["finance-details.json", "commerce-finance-details.json"],
    "finance-banking": ["finance-details.json"],
    "education-training": ["education-details.json"],
    "hotel-management": ["hospitality-tourism-details.json"],
    defense: ["defence-public-services-details.json"],
    "ethical-hacking": ["cybersecurity-ethical-hacking-details.json"],
    "food-agriculture": ["agriculture-environment-details.json"],
    "life-science-environment": ["pure-sciences-research-details.json", "medicine-details.json"],
    "animation-graphics": ["media-details.json", "performing-arts-details.json"],
    "film-making": ["media-details.json", "performing-arts-details.json"],
    "marketing-advertising": ["media-details.json", "management-details.json"],
    "language": ["humanities-social-sciences-details.json", "education-details.json"],
    "international-relations": ["humanities-social-sciences-details.json", "defence-public-services-details.json"],
    "civil-services": ["defence-public-services-details.json", "humanities-social-sciences-details.json"],
    "aviation": ["hospitality-tourism-details.json"],
    "cabin-crew": ["hospitality-tourism-details.json"],
    "culinary-arts": ["hospitality-tourism-details.json"],
    "applied-arts": ["design-details.json", "performing-arts-details.json"],
    "economics": ["finance-details.json", "humanities-social-sciences-details.json"],
    "entrepreneurship": ["management-details.json"],
    "distribution-logistics": ["management-details.json"],
    "maths-statistics": ["pure-sciences-research-details.json", "ai-data-science-details.json"]
};

const expandSharedDetailsForDomain = new Set([
    "computer-application-it",
    "data-science-artificial-intelligence",
    "commerce-accounts",
    "finance-banking",
    "education-training",
    "hotel-management",
    "defense",
    "ethical-hacking",
    "food-agriculture",
    "life-science-environment",
    "animation-graphics",
    "film-making",
    "marketing-advertising",
    "language",
    "international-relations",
    "civil-services",
    "aviation",
    "cabin-crew",
    "culinary-arts",
    "applied-arts",
    "economics",
    "entrepreneurship",
    "distribution-logistics",
    "maths-statistics"
]);

const careerIdAliases = {
    "medical-lab-technologist": ["medical-laboratory-technologist"],
    "medical-laboratory-technologist": ["medical-lab-technologist"],
    "radiology-technologist": ["radiographer"],
    radiographer: ["radiology-technologist"],
    "speech-language-therapist": ["speech-therapist"],
    "speech-therapist": ["speech-language-therapist"],
    "emergency-medical-technician-emt": ["emergency-medical-technician"],
    "lab-technician": ["medical-laboratory-technologist", "medical-lab-technologist"],
    "hotel-manager": ["hotel-management-professional"],
    "chef": ["culinary-artist", "professional-chef"],
    "airline-cabin-crew": ["cabin-crew"],
    "cabin-crew": ["airline-cabin-crew"],
    "civil-servant": ["civil-services-officer"],
    "civil-services-officer": ["civil-servant"],
    "software-developer": ["software-engineer"],
    "software-engineer": ["software-developer"],
    "data-scientist": ["data-science-professional"],
    "graphic-designer": ["visual-communication-designer"],
    "digital-marketer": ["digital-marketing-specialist"]
};

document.addEventListener("DOMContentLoaded", initializeCareerLibrary);

async function initializeCareerLibrary() {
    try {
        const database = await loadLibraryJSON("careers.json");
        const params = new URLSearchParams(window.location.search);
        const selectedDomainId = params.get("domain") || "";
        const initialSearch = params.get("search") || "";

        careerLibraryState.domains = database.domains || [];
        careerLibraryState.selectedDomainId = selectedDomainId;

        await hydrateLibraryData();
        applyLibraryViewMode(selectedDomainId);
        renderCategories();
        renderCareers(selectedDomainId, initialSearch);
        initializeLibrarySearch(initialSearch);
    }
    catch (error) {
        console.error(error);
        renderError("categoryGrid", "Unable to load Career Library.");
        renderError("careerGrid", "Career data is not available right now.");
    }
}

async function hydrateLibraryData() {
    const groups = await Promise.all(
        careerLibraryState.domains.map(domain => hydrateDomainCareers(domain))
    );
    careerLibraryState.careers = groups.flat();
}

async function hydrateDomainCareers(domain) {
    const listData = await loadLibraryJSON(domain.file);
    const listCareers = Array.isArray(listData.careers) ? listData.careers : [];
    const detailSources = await loadCareerDetailSources(domain);
    const allDetailCareers = detailSources.flatMap(source => source.careers);
    const merged = [];

    listCareers.forEach(listCareer => {
        const detail = findMatchingCareerDetail(listCareer, allDetailCareers) || {};
        addCareerToCollection(merged, makeCareerRecord(listCareer, detail, domain));
    });

    detailSources
        .filter(source => source.expand)
        .flatMap(source => source.careers)
        .forEach(detailCareer => {
            addCareerToCollection(merged, makeCareerRecord(detailCareer, detailCareer, domain));
        });

    return merged;
}

async function loadCareerDetailSources(domain) {
    const primary = domain.file.replace(".json", "-details.json");
    const shared = sharedDetailFilesByDomain[domain.id] || [];
    const files = [...new Set([primary, ...shared])];
    const sources = await Promise.all(files.map(async file => {
        const data = await loadLibraryJSON(file, { optional: true });
        const careers = Array.isArray(data.careers) ? data.careers : [];
        return {
            file,
            careers,
            expand: file === primary || expandSharedDetailsForDomain.has(domain.id)
        };
    }));

    return sources.filter(source => source.careers.length > 0);
}

function makeCareerRecord(listCareer = {}, detailCareer = {}, domain) {
    const hasDetail = Boolean(detailCareer && Object.keys(detailCareer).length);
    const canonical = hasDetail ? detailCareer : listCareer;

    return {
        ...listCareer,
        ...detailCareer,
        id: canonical.id || listCareer.id || slugify(canonical.name || listCareer.name || "career"),
        name: canonical.name || listCareer.name || toTitle(canonical.id || listCareer.id || "Career"),
        domainId: domain.id,
        domainName: domain.name,
        domainDescription: domain.description
    };
}

function addCareerToCollection(collection, career) {
    if (!career || !career.id) return;
    const exists = collection.some(existing => careersAreSame(existing, career));
    if (!exists) collection.push(career);
}

function careersAreSame(a, b) {
    const aIds = getCareerIdSet(a);
    const bIds = getCareerIdSet(b);
    const hasSharedId = [...aIds].some(id => bIds.has(id));
    if (hasSharedId) return true;

    const aName = normalizeCareerName(a.name);
    const bName = normalizeCareerName(b.name);
    return Boolean(aName && bName && aName === bName);
}

function getCareerIdSet(career = {}) {
    const ids = new Set([career.id, slugify(career.name || "")].filter(Boolean));
    [...ids].forEach(id => {
        (careerIdAliases[id] || []).forEach(alias => ids.add(alias));
    });
    return ids;
}

function findMatchingCareerDetail(career, detailCareers) {
    if (!career || !Array.isArray(detailCareers)) return null;
    return detailCareers.find(detail => careersAreSame(career, detail)) || null;
}

async function loadLibraryJSON(fileName, options = {}) {
    const { optional = false } = options;
    try {
        const response = await fetch(`../data/${fileName}`, { cache: "no-store" });
        if (!response.ok) throw new Error(`Unable to load ${fileName}`);
        const text = await response.text();
        return text.trim() ? JSON.parse(text) : {};
    }
    catch (error) {
        if (!optional) console.error(error);
        return {};
    }
}

function applyLibraryViewMode(selectedDomainId) {
    const selectedDomain = careerLibraryState.domains.find(domain => domain.id === selectedDomainId);
    const categoriesSection = document.querySelector(".career-categories");
    const heroTitle = document.querySelector(".career-hero h1");
    const heroText = document.querySelector(".career-hero p");
    const breadcrumbCurrent = document.querySelector(".breadcrumb span");
    const viewAllCareerLink = document.querySelector(".featured-careers .section-title a");

    document.body.classList.toggle("domain-view", Boolean(selectedDomain));
    if (categoriesSection) categoriesSection.hidden = Boolean(selectedDomain);

    if (!selectedDomain) {
        if (heroTitle) heroTitle.textContent = "Explore Careers with Confidence";
        if (heroText) heroText.textContent = "Discover career domains, career profiles, eligibility, skills, education pathways, salaries and future scope in one focused career library.";
        if (breadcrumbCurrent) breadcrumbCurrent.textContent = "Career Library";
        if (viewAllCareerLink) {
            viewAllCareerLink.href = "#careerGrid";
            viewAllCareerLink.innerHTML = 'Browse Careers <i class="bi bi-arrow-right"></i>';
        }
        return;
    }

    window.scrollTo(0, 0);
    document.title = `${selectedDomain.name} Careers | Scholyn`;
    if (heroTitle) heroTitle.textContent = `${selectedDomain.name} Careers`;
    if (heroText) heroText.textContent = `Explore ${selectedDomain.name.toLowerCase()} careers, eligibility, skills, education pathways and future opportunities in one focused career pathway page.`;
    if (breadcrumbCurrent) breadcrumbCurrent.textContent = selectedDomain.name;
    if (viewAllCareerLink) {
        viewAllCareerLink.href = "index.html";
        viewAllCareerLink.innerHTML = 'All Categories <i class="bi bi-arrow-right"></i>';
    }
}

function renderCategories() {
    const grid = document.getElementById("categoryGrid");
    if (!grid) return;
    grid.innerHTML = "";

    if (!careerLibraryState.domains.length) {
        renderEmpty("categoryGrid", "No career categories found.");
        return;
    }

    careerLibraryState.domains.forEach(domain => {
        const count = countCareersForDomain(domain.id);
        const card = document.createElement("article");
        card.className = "category-card library-item";
        card.dataset.searchText = normalizeSearchText([domain.name, domain.description, `${count} careers`]);
        card.innerHTML = `
            <span class="category-badge">${count} Careers</span>
            <div class="category-icon"><i class="bi ${getDomainIcon(domain.id)}"></i></div>
            <h3>${escapeHTML(domain.name)}</h3>
            <p>${escapeHTML(domain.description)}</p>
            <div class="category-footer">
                <span class="category-count"><i class="bi bi-grid-3x3-gap"></i> Explore Domain</span>
                <a class="category-arrow" href="index.html?domain=${encodeURIComponent(domain.id)}" aria-label="Explore ${escapeHTML(domain.name)}"><i class="bi bi-arrow-right"></i></a>
            </div>
        `;
        card.addEventListener("click", event => {
            if (event.target.closest("a")) return;
            window.location.href = `index.html?domain=${encodeURIComponent(domain.id)}`;
        });
        grid.appendChild(card);
    });
}

function renderCareers(selectedDomainId, initialSearch = "") {
    const grid = document.getElementById("careerGrid");
    if (!grid) return;

    const selectedDomain = careerLibraryState.domains.find(domain => domain.id === selectedDomainId);
    const searchQuery = initialSearch.trim().toLowerCase();
    const careers = selectedDomain
        ? careerLibraryState.careers.filter(career => career.domainId === selectedDomain.id)
        : searchQuery
            ? getSearchMatchedCareers(searchQuery)
            : getFeaturedCareers();

    updateCareerSectionTitle(selectedDomain, careers.length, initialSearch);
    grid.innerHTML = "";

    if (!careers.length) {
        renderEmpty("careerGrid", "No careers available in this domain yet.");
        return;
    }

    careers.forEach(career => {
        const card = document.createElement("article");
        card.className = "career-card library-item";
        card.dataset.searchText = normalizeSearchText([
            career.name,
            career.domainName,
            career.overview,
            career.eligibility,
            career.futureScope,
            career.aiImpact,
            career.entranceExams,
            career.topColleges,
            career.skills
        ]);

        card.innerHTML = `
            <span class="career-tag">${escapeHTML(career.domainName)}</span>
            <h3>${escapeHTML(career.name)}</h3>
            <p>${escapeHTML(getCareerSummary(career))}</p>
            <div class="career-meta">
                <span><i class="bi bi-mortarboard"></i> ${escapeHTML(getShortEligibility(career))}</span>
                <span><i class="bi bi-graph-up-arrow"></i> ${escapeHTML(getShortFutureScope(career))}</span>
            </div>
            <a href="details.html?domain=${encodeURIComponent(career.domainId)}&career=${encodeURIComponent(career.id)}">View Career <i class="bi bi-arrow-right"></i></a>
        `;
        grid.appendChild(card);
    });
}

function updateCareerSectionTitle(selectedDomain, careerCount, initialSearch = "") {
    const title = document.querySelector(".featured-careers .section-title h2");
    const description = document.querySelector(".featured-careers .section-title p");
    if (!title || !description) return;

    if (!selectedDomain && initialSearch) {
        title.textContent = "Search Results";
        description.textContent = `Showing matching careers and categories for "${initialSearch}".`;
        return;
    }

    if (!selectedDomain) {
        title.textContent = "Featured Careers";
        description.textContent = "Explore a mixed selection of careers across engineering, medicine, design, law, management and other domains.";
        return;
    }

    title.textContent = `${selectedDomain.name} Careers`;
    description.textContent = `Explore ${careerCount} career profiles in ${selectedDomain.name}, including eligibility, skills, education pathways and future scope.`;
}

function getFeaturedCareers() {
    const careersByDomain = careerLibraryState.domains
        .map(domain => careerLibraryState.careers.filter(career => career.domainId === domain.id))
        .filter(careers => careers.length > 0);
    const featured = [];
    let index = 0;

    while (featured.length < 12) {
        let added = false;
        careersByDomain.forEach(careers => {
            if (featured.length >= 12) return;
            if (careers[index]) {
                featured.push(careers[index]);
                added = true;
            }
        });
        if (!added) break;
        index += 1;
    }

    return featured;
}

function getSearchMatchedCareers(query) {
    return careerLibraryState.careers
        .map(career => ({ career, score: getCareerSearchScore(career, query) }))
        .filter(item => item.score < 99)
        .sort((a, b) => a.score - b.score || a.career.name.localeCompare(b.career.name))
        .map(item => item.career);
}

function getCareerSearchScore(career, query) {
    const name = String(career.name || "").toLowerCase();
    const domain = String(career.domainName || "").toLowerCase();
    const primaryText = normalizeSearchText([career.name, career.domainName, career.skills, career.entranceExams]);
    const fullText = normalizeSearchText([
        career.name,
        career.domainName,
        career.overview,
        career.eligibility,
        career.futureScope,
        career.aiImpact,
        career.skills,
        career.entranceExams,
        career.topColleges
    ]);

    if (name.startsWith(query)) return 0;
    if (name.includes(query)) return 1;
    if (domain.startsWith(query)) return 2;
    if (domain.includes(query)) return 3;
    if (primaryText.includes(query)) return 4;
    if (fullText.includes(query)) return 8;
    return 99;
}

function initializeLibrarySearch(initialSearch) {
    const searchInput = document.getElementById("careerSearch");
    const searchButton = document.getElementById("careerSearchBtn");
    const headerSearch = document.getElementById("headerCareerSearch");
    let isSearchResultsView = Boolean(initialSearch);

    const syncSearch = (value, options = {}) => {
        const rawQuery = value.trim();
        const query = rawQuery.toLowerCase();
        if (searchInput) searchInput.value = value;
        if (headerSearch) headerSearch.value = value;

        if (query) {
            renderCareers("", rawQuery);
            isSearchResultsView = true;
        }
        else if (isSearchResultsView) {
            renderCareers(careerLibraryState.selectedDomainId || "", "");
            isSearchResultsView = false;
        }

        const items = document.querySelectorAll(".library-item");
        let visibleCount = 0;
        items.forEach(item => {
            const isVisible = !query || item.dataset.searchText.includes(query);
            item.classList.toggle("is-hidden", !isVisible);
            if (isVisible) visibleCount += 1;
        });

        updateLibrarySearchTitle(rawQuery, visibleCount);
        toggleSearchEmptyState(rawQuery, visibleCount);
        if (options.updateUrl) updateLibrarySearchUrl(rawQuery);
        if (options.shouldScroll) scrollToLibraryResults(rawQuery, visibleCount);
    };

    [searchInput, headerSearch].forEach(input => {
        if (!input) return;
        input.addEventListener("input", () => syncSearch(input.value));
        input.addEventListener("keydown", event => {
            if (event.key === "Enter") {
                event.preventDefault();
                syncSearch(input.value, { shouldScroll: true, updateUrl: true });
            }
        });
    });

    if (searchButton && searchInput) {
        searchButton.addEventListener("click", () => syncSearch(searchInput.value, { shouldScroll: true, updateUrl: true }));
    }

    if (initialSearch && searchInput) syncSearch(initialSearch);
}

function updateLibrarySearchTitle(query, visibleCount) {
    const selectedDomain = careerLibraryState.domains.find(domain => domain.id === careerLibraryState.selectedDomainId);
    if (query) {
        const title = document.querySelector(".featured-careers .section-title h2");
        const description = document.querySelector(".featured-careers .section-title p");
        if (title) title.textContent = "Search Results";
        if (description) description.textContent = `${visibleCount} matching careers or categories found for "${query}".`;
        return;
    }
    updateCareerSectionTitle(selectedDomain, selectedDomain ? countCareersForDomain(selectedDomain.id) : getFeaturedCareers().length);
}

function updateLibrarySearchUrl(query) {
    const url = new URL(window.location.href);
    if (query) {
        url.searchParams.set("search", query);
        url.searchParams.delete("domain");
    }
    else {
        url.searchParams.delete("search");
        if (careerLibraryState.selectedDomainId) url.searchParams.set("domain", careerLibraryState.selectedDomainId);
    }
    window.history.replaceState({}, "", url.toString());
}

function scrollToLibraryResults(query, visibleCount) {
    const empty = document.getElementById("librarySearchEmpty");
    const target = query && visibleCount === 0 ? empty : document.querySelector(".featured-careers");
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
}

function toggleSearchEmptyState(query, visibleCount) {
    const existing = document.getElementById("librarySearchEmpty");
    if (existing) existing.remove();
    if (!query || visibleCount > 0) return;

    const section = document.querySelector(".featured-careers .container");
    if (!section) return;
    const empty = document.createElement("div");
    empty.id = "librarySearchEmpty";
    empty.className = "empty-state";
    empty.innerHTML = `<i class="bi bi-search"></i><h3>No matching careers found.</h3><p>Try searching by domain, eligibility, skill or career name.</p>`;
    section.appendChild(empty);
}

function countCareersForDomain(domainId) {
    return careerLibraryState.careers.filter(career => career.domainId === domainId).length;
}

function getDomainIcon(domainId) {
    return domainIconMap[domainId] || "bi-journal-bookmark-fill";
}

function getCareerSummary(career) {
    if (career.overview) return trimText(career.overview, 125);
    return "Explore eligibility, education path, entrance exams, skills and future opportunities for this career.";
}

function getShortEligibility(career) {
    return trimText(career.eligibility || "Eligibility guide included", 58);
}

function getShortFutureScope(career) {
    return trimText(career.futureScope || "Future scope available", 62);
}

function trimText(value, limit) {
    const text = String(value || "").trim();
    if (text.length <= limit) return text;
    return `${text.slice(0, limit).trim()}...`;
}

function normalizeSearchText(value) {
    return value.flat().filter(Boolean).join(" ").toLowerCase();
}

function normalizeCareerName(value) {
    return String(value || "")
        .toLowerCase()
        .replace(/&/g, "and")
        .replace(/technologist/g, "technician")
        .replace(/laboratory/g, "lab")
        .replace(/professional/g, "")
        .replace(/specialist/g, "")
        .replace(/officer/g, "")
        .replace(/expert/g, "")
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
}

function slugify(value) {
    return String(value || "")
        .toLowerCase()
        .trim()
        .replace(/&/g, "and")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

function toTitle(value) {
    return String(value || "")
        .replace(/[-_]+/g, " ")
        .replace(/\b\w/g, char => char.toUpperCase());
}

function renderEmpty(containerId, message) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = `<div class="empty-state"><i class="bi bi-search"></i><h3>${escapeHTML(message)}</h3></div>`;
}

function renderError(containerId, message) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = `<div class="empty-state"><i class="bi bi-exclamation-circle"></i><h3>${escapeHTML(message)}</h3></div>`;
}

function escapeHTML(value) {
    return String(value || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

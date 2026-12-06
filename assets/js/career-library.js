/* ==========================================================
   Scholyn
   Career Library — explicit domain inventory only
========================================================== */

"use strict";

const careerLibraryState = { domains: [], careers: [], selectedDomainId: "" };
const domainIconMap = {
    "actuarial-sciences":"bi-calculator-fill","allied-medicine":"bi-heart-pulse-fill","animation-graphics":"bi-badge-3d-fill","applied-arts":"bi-brush-fill","architecture":"bi-buildings-fill","aviation":"bi-airplane-fill","cabin-crew":"bi-airplane-engines-fill","civil-services":"bi-bank2","commerce-accounts":"bi-receipt-cutoff","computer-application-it":"bi-pc-display","culinary-arts":"bi-cup-hot-fill","data-science-artificial-intelligence":"bi-robot","defense":"bi-shield-fill-check","design":"bi-palette-fill","distribution-logistics":"bi-truck","economics":"bi-graph-up-arrow","education-training":"bi-mortarboard-fill","engineering":"bi-gear-fill","entrepreneurship":"bi-rocket-takeoff-fill","ethical-hacking":"bi-shield-lock-fill","film-making":"bi-camera-reels-fill","finance-banking":"bi-bank","food-agriculture":"bi-tree-fill","geography":"bi-globe-asia-australia","hotel-management":"bi-building-fill","international-relations":"bi-globe2","language":"bi-translate","law":"bi-bank2","life-science-environment":"bi-flask","management":"bi-briefcase-fill","marketing-advertising":"bi-megaphone-fill","maths-statistics":"bi-bar-chart-fill"
};
const VERIFIED_REVIEW_STATUSES = new Set(["approved","verified","published","final","official-source-enriched"]);

document.addEventListener("DOMContentLoaded", initializeCareerLibrary);

async function initializeCareerLibrary() {
    try {
        const database = await loadLibraryJSON("careers.json");
        const params = new URLSearchParams(window.location.search);
        careerLibraryState.domains = database.domains || [];
        careerLibraryState.selectedDomainId = params.get("domain") || "";
        const initialSearch = params.get("search") || "";
        // The static hub is generated from the publishable canonical Career set.
        // Keep JS hydration from replacing valid links with legacy or unpublished IDs.
        const canonicalLinks = [...(document.querySelectorAll?.('#careerGrid .career-card a[href^="/careers/"]') || [])];
        careerLibraryState.publishedSlugs = new Set(canonicalLinks.map(link => {
            try { return /^\/careers\/([a-z0-9-]+)\/$/.exec(new URL(link.href, window.location.origin).pathname)?.[1] || ""; }
            catch { return ""; }
        }).filter(Boolean));
        await hydrateLibraryData();
        applyLibraryViewMode(careerLibraryState.selectedDomainId);
        renderCategories();
        renderCareers(careerLibraryState.selectedDomainId, initialSearch);
        initializeLibrarySearch(initialSearch);
    } catch (error) {
        console.error(error);
        renderError("categoryGrid", "Unable to load Career Library.");
        renderError("careerGrid", "Career data is not available right now.");
    }
}

async function hydrateLibraryData() {
    const groups = await Promise.all(careerLibraryState.domains.map(hydrateDomainCareers));
    careerLibraryState.careers = groups.flat();
}

async function hydrateDomainCareers(domain) {
    const [listData, detailData] = await Promise.all([
        loadLibraryJSON(domain.file, { optional: true }),
        loadLibraryJSON(domain.file.replace(/\.json$/i, "-details.json"), { optional: true })
    ]);
    const listCareers = Array.isArray(listData.careers) ? listData.careers : [];
    const detailCareers = Array.isArray(detailData.careers) ? detailData.careers : [];
    const identities = listCareers.length ? listCareers : detailCareers.map(item => ({ id: item.id, name: item.name }));
    const detailsById = new Map(detailCareers.map(item => [item.id, item]));
    return identities.map(identity => makeCareerRecord(identity, detailsById.get(identity.id), detailData, domain));
}

function makeCareerRecord(identity, detail, detailData, domain) {
    const trusted = detail && isCareerProfileVetted(detail, detailData);
    return {
        ...(trusted ? detail : {}),
        id: identity.id,
        name: identity.name || detail?.name || toTitle(identity.id),
        domainId: domain.id,
        domainName: domain.name,
        domainDescription: domain.description,
        profileComplete: Boolean(trusted)
    };
}

function isCareerProfileVetted(career, detailData = {}) {
    const status = String(career?.reviewStatus || detailData.reviewStatus || "").toLowerCase();
    return Boolean(career?.profileComplete === true
        && VERIFIED_REVIEW_STATUSES.has(status)
        && String(career.overview || "").trim().length >= 120
        && String(career.educationPath || "").trim().length >= 30
        && Array.isArray(career.dailyWork) && career.dailyWork.length >= 3
        && Array.isArray(career.skills) && career.skills.length >= 4
        && ((Array.isArray(career.sources) && career.sources.length) || (Array.isArray(detailData.sources) && detailData.sources.length)));
}

async function loadLibraryJSON(fileName, options = {}) {
    try {
        const response = await fetch(`../data/${fileName}`, { cache: "no-store" });
        if (!response.ok) throw new Error(`Unable to load ${fileName}`);
        const text = await response.text();
        return text.trim() ? JSON.parse(text) : {};
    } catch (error) {
        if (!options.optional) throw error;
        return {};
    }
}

function applyLibraryViewMode(selectedDomainId) {
    const selectedDomain = careerLibraryState.domains.find(domain => domain.id === selectedDomainId);
    const categoriesSection = document.querySelector(".career-categories");
    const heroTitle = document.querySelector(".career-hero h1");
    const heroText = document.querySelector(".career-hero p");
    const breadcrumbCurrent = document.querySelector(".breadcrumb span");
    document.body.classList.toggle("domain-view", Boolean(selectedDomain));
    if (categoriesSection) categoriesSection.hidden = Boolean(selectedDomain);
    if (!selectedDomain) {
        if (heroTitle) heroTitle.textContent = "Explore Careers with Confidence";
        if (heroText) heroText.textContent = "Explore role-specific careers with education pathways, work activities, skills and source-backed guidance.";
        if (breadcrumbCurrent) breadcrumbCurrent.textContent = "Career Library";
        return;
    }
    document.title = `${selectedDomain.name} Careers | Scholyn`;
    if (heroTitle) heroTitle.textContent = `${selectedDomain.name} Careers`;
    if (heroText) heroText.textContent = `Explore distinct ${selectedDomain.name.toLowerCase()} careers with role-specific work, skills, study routes and evidence sources.`;
    if (breadcrumbCurrent) breadcrumbCurrent.textContent = selectedDomain.name;
}

function renderCategories() {
    const grid = document.getElementById("categoryGrid");
    if (!grid) return;
    grid.innerHTML = "";
    careerLibraryState.domains.forEach(domain => {
        const count = countCareersForDomain(domain.id);
        const card = document.createElement("article");
        card.className = "category-card library-item";
        card.dataset.searchText = normalizeSearchText([domain.name, domain.description, `${count} careers`]);
        card.innerHTML = `<span class="category-badge">${count} Careers</span><div class="category-icon"><i class="bi ${getDomainIcon(domain.id)}"></i></div><h3>${escapeHTML(domain.name)}</h3><p>${escapeHTML(domain.description)}</p><div class="category-footer"><span class="category-count"><i class="bi bi-grid-3x3-gap"></i> Explore Domain</span><a class="category-arrow" href="index.html?domain=${encodeURIComponent(domain.id)}" aria-label="Explore ${escapeHTML(domain.name)}"><i class="bi bi-arrow-right"></i></a></div>`;
        card.addEventListener("click", event => { if (!event.target.closest("a")) window.location.href = `index.html?domain=${encodeURIComponent(domain.id)}`; });
        grid.appendChild(card);
    });
}

function renderCareers(selectedDomainId, initialSearch = "") {
    const grid = document.getElementById("careerGrid");
    if (!grid) return;
    const selectedDomain = careerLibraryState.domains.find(domain => domain.id === selectedDomainId);
    const query = initialSearch.trim().toLowerCase();
    const browsableCareers = getBrowsableCareers();
    const careers = selectedDomain
        ? browsableCareers.filter(item => item.domainId === selectedDomain.id)
        : query
            ? getSearchMatchedCareers(query, browsableCareers)
            : browsableCareers;
    updateCareerSectionTitle(selectedDomain, careers.length, initialSearch);
    grid.innerHTML = "";
    if (!careers.length) { renderEmpty("careerGrid", "No careers available in this domain yet."); return; }
    careers.forEach(career => {
        const card = document.createElement("article");
        card.className = "career-card library-item";
        card.dataset.searchText = normalizeSearchText([career.name, career.domainName, career.overview, career.eligibility, career.futureScope, career.skills]);
        const status = career.profileComplete ? "Source-reviewed profile" : "Profile under verification";
        card.innerHTML = `<span class="career-tag">${escapeHTML(career.domainName)}</span><h3>${escapeHTML(career.name)}</h3><p>${escapeHTML(career.profileComplete ? trimText(career.overview, 150) : "Role-specific information is being verified; generic fallback facts are not shown.")}</p><div class="career-meta"><span><i class="bi bi-patch-check"></i> ${escapeHTML(status)}</span>${career.profileComplete && career.eligibility ? `<span><i class="bi bi-mortarboard"></i> ${escapeHTML(trimText(career.eligibility, 72))}</span>` : ""}</div><a href="/careers/${encodeURIComponent(career.id)}/">View Career <i class="bi bi-arrow-right"></i></a>`;
        grid.appendChild(card);
    });
}

function updateCareerSectionTitle(selectedDomain, careerCount, initialSearch = "") {
    const title = document.querySelector(".featured-careers .section-title h2");
    const description = document.querySelector(".featured-careers .section-title p");
    if (!title || !description) return;
    if (initialSearch) { title.textContent = "Search Results"; description.textContent = `${careerCount} matching career profiles for "${initialSearch}".`; return; }
    if (!selectedDomain) { title.textContent = "All Careers"; description.textContent = `Explore all ${careerCount} source-reviewed career profiles in the same detailed card format.`; return; }
    title.textContent = `${selectedDomain.name} Careers`;
    description.textContent = `Explore ${careerCount} distinct profiles in ${selectedDomain.name}.`;
}

const CANONICAL_CAREER_DOMAINS = new Map([
    ["risk-analyst", "finance-banking"],
    ["graphic-designer", "design"],
    ["vfx-artist", "design"],
    ["artificial-intelligence-engineer", "engineering"],
    ["machine-learning-engineer", "engineering"],
    ["business-analyst", "management"],
    ["agricultural-engineer", "engineering"],
    ["environmental-scientist", "life-science-environment"],
    ["investment-banker", "finance-banking"],
    ["supply-chain-manager", "distribution-logistics"],
    ["event-manager", "hotel-management"],
    ["marketing-manager", "marketing-advertising"],
    ["brand-manager", "marketing-advertising"],
    ["digital-marketing-manager", "marketing-advertising"],
    ["data-analyst", "data-science-artificial-intelligence"]
]);

function getBrowsableCareers() {
    const reviewed = careerLibraryState.careers.filter(career => career.profileComplete);
    const source = reviewed.length ? reviewed : careerLibraryState.careers;
    const published = careerLibraryState.publishedSlugs;
    // Only show links that actually have canonical published detail pages.
    const publishable = published?.size ? source.filter(career => published.has(career.id)) : source;
    // Keep historic cross-domain duplicates out of the student-facing list.
    const byId = new Map();
    for (const career of publishable) {
        if (!career.id) continue;
        const existing = byId.get(career.id);
        const preferred = CANONICAL_CAREER_DOMAINS.get(career.id);
        if (!existing || (preferred && career.domainId === preferred && existing.domainId !== preferred)) {
            byId.set(career.id, career);
        }
    }
    return [...byId.values()].sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
}
function getSearchMatchedCareers(query, careers = getBrowsableCareers()) {
    return careers.map(career => ({ career, score: getCareerSearchScore(career, query) })).filter(item => item.score < 99).sort((a,b) => a.score - b.score || a.career.name.localeCompare(b.career.name)).map(item => item.career);
}
function getCareerSearchScore(career, query) {
    const name = String(career.name || "").toLowerCase();
    const domain = String(career.domainName || "").toLowerCase();
    const text = normalizeSearchText([career.name, career.domainName, career.overview, career.skills, career.eligibility]);
    if (name.startsWith(query)) return 0;
    if (name.includes(query)) return 1;
    if (domain.includes(query)) return 2;
    if (text.includes(query)) return 4;
    return 99;
}

function initializeLibrarySearch(initialSearch) {
    const input = document.getElementById("careerSearch");
    const button = document.getElementById("careerSearchBtn");
    if (input) input.value = initialSearch;
    const run = value => {
        const query = value.trim();
        renderCareers(query ? "" : careerLibraryState.selectedDomainId, query);
        const url = new URL(window.location.href);
        if (query) { url.searchParams.set("search", query); url.searchParams.delete("domain"); }
        else { url.searchParams.delete("search"); if (careerLibraryState.selectedDomainId) url.searchParams.set("domain", careerLibraryState.selectedDomainId); }
        window.history.replaceState({}, "", url.toString());
    };
    if (input) {
        input.addEventListener("input", () => run(input.value));
        input.addEventListener("keydown", event => { if (event.key === "Enter") { event.preventDefault(); run(input.value); document.querySelector(".featured-careers")?.scrollIntoView({behavior:"smooth"}); } });
    }
    if (button && input) button.addEventListener("click", () => { run(input.value); document.querySelector(".featured-careers")?.scrollIntoView({behavior:"smooth"}); });
}

function countCareersForDomain(domainId) { return getBrowsableCareers().filter(career => career.domainId === domainId).length; }
function getDomainIcon(domainId) { return domainIconMap[domainId] || "bi-journal-bookmark-fill"; }
function trimText(value, limit) { const text = String(value || "").trim(); return text.length <= limit ? text : `${text.slice(0, limit).trim()}...`; }
function normalizeSearchText(value) { return value.flat().filter(Boolean).join(" ").toLowerCase(); }
function toTitle(value) { return String(value || "").replace(/[-_]+/g," ").replace(/\b\w/g, char => char.toUpperCase()); }
function renderEmpty(containerId, message) { const node = document.getElementById(containerId); if (node) node.innerHTML = `<div class="empty-state"><i class="bi bi-search"></i><h3>${escapeHTML(message)}</h3></div>`; }
function renderError(containerId, message) { const node = document.getElementById(containerId); if (node) node.innerHTML = `<div class="empty-state"><i class="bi bi-exclamation-circle"></i><h3>${escapeHTML(message)}</h3></div>`; }
function escapeHTML(value) { return String(value || "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#039;"); }

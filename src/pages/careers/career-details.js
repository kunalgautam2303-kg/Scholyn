/* ==========================================================
   Scholyn
   Career Details — verified-content runtime
========================================================== */

"use strict";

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
    "marketing-advertising": ["media-details.json", "management-details.json"]
};

const careerIdAliases = {
    "medical-lab-technologist": ["medical-laboratory-technologist"],
    "medical-laboratory-technologist": ["medical-lab-technologist"],
    "radiology-technologist": ["radiographer"],
    radiographer: ["radiology-technologist"],
    "speech-language-therapist": ["speech-therapist"],
    "speech-therapist": ["speech-language-therapist"],
    "emergency-medical-technician-emt": ["emergency-medical-technician"],
    "lab-technician": ["medical-laboratory-technologist", "medical-lab-technologist"]
};

const VERIFIED_REVIEW_STATUSES = new Set([
    "approved",
    "verified",
    "published",
    "final",
    "official-source-enriched"
]);

const NOT_PUBLISHED = "Not published until verified";

document.addEventListener("DOMContentLoaded", initializeCareerDetails);

async function initializeCareerDetails() {
    const params = new URLSearchParams(window.location.search);
    let domainId = params.get("domain");
    let careerId = params.get("career") || params.get("id");

    if (!domainId || !careerId) {
        domainId = "engineering";
        careerId = "computer-science-engineer";
        const url = new URL(window.location.href);
        url.searchParams.set("domain", domainId);
        url.searchParams.set("career", careerId);
        window.history.replaceState({}, "", url.toString());
    }

    try {
        const domain = await getDomain(domainId);
        const listData = await loadJSON(domain.file);
        const listCareers = listData.careers || [];
        const detailData = await loadCareerDetailsForDomain(domain);
        const detailCareers = detailData.careers || [];
        const listCareer = listCareers.find(item => item.id === careerId) || null;
        const identity = listCareer || { id: careerId, name: toTitle(careerId) };
        const detailCareer = findMatchingCareerDetail(identity, detailCareers);

        if (!listCareer && !detailCareer) {
            showDetailsError("This career profile is not available yet.");
            return;
        }

        const careerIdentity = {
            id: careerId,
            name: listCareer?.name || detailCareer?.name || identity.name
        };

        if (!isCareerProfileVetted(detailCareer)) {
            renderCareerReviewState(careerIdentity, domain, listCareers);
            initializeDetailActions(careerIdentity, domain);
            return;
        }

        const career = {
            ...detailCareer,
            id: careerId,
            name: careerIdentity.name
        };
        const allCareers = mergeCareerLists(listCareers, detailCareers);

        renderCareerDetails(career, domain, allCareers);
        initializeDetailActions(career, domain);
    }
    catch (error) {
        console.error(error);
        showDetailsError("Unable to load this career profile.");
    }
}

async function getDomain(domainId) {
    const data = await loadJSON("careers.json");
    const domain = (data.domains || []).find(item => item.id === domainId);
    if (!domain) throw new Error(`Unknown domain: ${domainId}`);
    return domain;
}

async function loadJSON(fileName) {
    const response = await fetch(`../data/${fileName}`, { cache: "no-store" });
    if (!response.ok) throw new Error(`Unable to load ${fileName}`);
    const text = await response.text();
    return text.trim() ? JSON.parse(text) : {};
}

async function loadOptionalJSON(fileName) {
    try {
        return await loadJSON(fileName);
    }
    catch (error) {
        console.warn(`Optional career detail file missing or invalid: ${fileName}`);
        return {};
    }
}

async function loadCareerDetailsForDomain(domain) {
    const files = getDetailFilesForDomain(domain);
    const loaded = await Promise.all(files.map(file => loadOptionalJSON(file)));
    const careers = [];

    loaded.forEach(data => {
        (data.careers || []).forEach(career => {
            if (!careers.some(item => item.id === career.id)) careers.push(career);
        });
    });

    return {
        domain: loaded.find(data => data.domain)?.domain || domain.name,
        description: loaded.find(data => data.description)?.description || domain.description,
        careers
    };
}

function getDetailFilesForDomain(domain) {
    const primary = domain.file.replace(".json", "-details.json");
    const shared = sharedDetailFilesByDomain[domain.id] || [];
    return [...new Set([primary, ...shared])];
}

function findMatchingCareerDetail(career, detailCareers) {
    if (!career || !Array.isArray(detailCareers)) return null;
    const ids = new Set([career.id, ...(careerIdAliases[career.id] || [])].filter(Boolean));
    const byId = detailCareers.find(item => ids.has(item.id));
    if (byId) return byId;
    const name = normalizeCareerName(career.name);
    return detailCareers.find(item => normalizeCareerName(item.name) === name) || null;
}

function isCareerProfileVetted(career) {
    if (!career || career.profileComplete !== true) return false;
    const reviewStatus = String(career.reviewStatus || "").trim().toLowerCase();
    if (!VERIFIED_REVIEW_STATUSES.has(reviewStatus)) return false;
    if (String(career.overview || "").trim().length < 120) return false;
    if (String(career.educationPath || "").trim().length < 30) return false;
    if (!Array.isArray(career.skills) || career.skills.length < 4) return false;
    if (!Array.isArray(career.sources) || career.sources.length < 1) return false;
    return career.sources.some(source => isAuthoritativeCareerSource(source));
}

function isAuthoritativeCareerSource(source) {
    if (!source || !source.url) return false;
    const sourceType = String(source.sourceType || "").toLowerCase();
    if (["official", "government", "regulator", "professional-body", "official-institute", "official-university", "occupational-authority"].includes(sourceType)) return true;
    try {
        const host = new URL(source.url).hostname.toLowerCase();
        return host.endsWith(".gov.in") || host.endsWith(".nic.in") || host.endsWith(".gov") || host.endsWith(".edu") || host.endsWith(".ac.in");
    }
    catch (error) {
        return false;
    }
}

function mergeCareerLists(listCareers, detailCareers) {
    const merged = (listCareers || []).map(item => {
        const detail = findMatchingCareerDetail(item, detailCareers);
        return detail && isCareerProfileVetted(detail)
            ? { ...detail, id: item.id, name: item.name }
            : { id: item.id, name: item.name, profileComplete: false };
    });

    (detailCareers || []).forEach(item => {
        if (!merged.some(career => career.id === item.id) && isCareerProfileVetted(item)) merged.push(item);
    });
    return merged;
}

function renderCareerReviewState(career, domain, listCareers) {
    document.title = `${career.name} | Scholyn`;
    setText("careerDomain", domain.name);
    setText("careerName", career.name);
    const message = "This career profile is under editorial verification. Scholyn has removed generic template content and will not display salary, entrance exams, universities, recruiters or pathway claims until the role-specific information is supported by authoritative sources.";
    setText("careerOverview", message);

    const summary = document.querySelector(".hero-summary");
    if (summary) summary.hidden = true;
    document.querySelectorAll("section.career-section").forEach(section => { section.hidden = true; });

    const panel = document.createElement("section");
    panel.className = "career-section";
    panel.id = "careerEditorialReview";
    panel.innerHTML = `<div class="container"><div class="content-card"><h2>Profile verification in progress</h2><p>${escapeHTML(message)}</p><p><strong>What remains visible:</strong> the career name and domain. Factual detail is withheld until reviewed career by career.</p><p><strong>Quality rule:</strong> no domain-wide fallback salary, exam, college, recruiter or job-description template is permitted.</p></div></div>`;
    const cta = document.querySelector(".career-cta");
    if (cta?.parentNode) cta.parentNode.insertBefore(panel, cta);

    renderReviewRelatedCareers(career, domain, listCareers);
}

function renderCareerDetails(career, domain, allCareers) {
    document.title = `${career.name} | Scholyn`;
    setText("careerDomain", domain.name);
    setText("careerName", career.name);
    setText("careerOverview", career.overview);
    setText("overviewText", career.overview);
    setText("whyChoose", career.whyChoose || career.fit || NOT_PUBLISHED);
    setText("salaryRange", getSalaryRange(career.salary));
    setText("futureScope", career.futureScope || NOT_PUBLISHED);
    setText("futureScopeCard", career.futureScope || NOT_PUBLISHED);
    setText("aiImpact", career.aiImpact || NOT_PUBLISHED);
    setText("education", getShortEducation(career));
    setText("salaryFresher", getSalaryValue(career.salary, "fresher"));
    setText("salaryMid", getSalaryValue(career.salary, "midLevel"));
    setText("salarySenior", getSalaryValue(career.salary, "seniorLevel"));
    setText("workEnvironment", career.workEnvironment || NOT_PUBLISHED);
    renderEducationPath(career.educationPath);
    renderChips("skillsGrid", career.skills);
    renderExamLinks("entranceExamGrid", career.entranceExams);
    renderCards("collegeGrid", career.topColleges || career.studyRoutes, "bi-mortarboard-fill");
    renderChips("recruiterGrid", career.recruiters || career.employerTypes);
    renderChips("opportunityGrid", career.careerOpportunities || career.progressionRoles);
    renderList("dailyWorkList", career.dailyWork || career.responsibilities);
    renderList("prosList", career.pros);
    renderList("consList", career.cons || career.challenges);
    renderSources(career.sources);
    renderRelatedCareers(career, domain, allCareers);
    renderVerificationMeta(career);
}

function renderVerificationMeta(career) {
    const node = document.getElementById("careerVerificationMeta");
    if (!node) return;
    const verified = career.lastVerifiedAt ? formatDate(career.lastVerifiedAt) : "Reviewed";
    const next = career.nextReviewAt ? formatDate(career.nextReviewAt) : "Scheduled by editorial policy";
    node.textContent = `Verified: ${verified} · Next review: ${next}`;
}

async function initializeDetailActions(career, domain) {
    const saveButton = document.getElementById("saveCareerBtn");
    const shareButton = document.querySelector(".hero-buttons .btn-outline");
    const compareButton = document.querySelectorAll(".hero-buttons .btn-outline")[1];
    const careerEntry = { id: career.id, name: career.name, domainId: domain.id, domainName: domain.name, url: window.location.href, savedAt: new Date().toISOString() };

    if (saveButton) {
        saveButton.addEventListener("click", async () => {
            const currentBackend = await waitForScholynBackend();
            const currentSession = currentBackend?.getCurrentSession ? await currentBackend.getCurrentSession() : readStoredSession();
            if (!currentSession) {
                window.location.href = `../auth/login.html?redirect=${encodeURIComponent(window.location.href)}`;
                return;
            }
            syncSavedCareerToDashboard(careerEntry, true, currentSession);
            saveButton.innerHTML = '<i class="bi bi-bookmark-fill"></i> Saved';
        });
    }

    if (shareButton) {
        shareButton.addEventListener("click", async () => {
            if (navigator.share) {
                await navigator.share({ title: `${career.name} | Scholyn`, text: `Explore ${career.name} in ${domain.name}.`, url: window.location.href });
                return;
            }
            await navigator.clipboard.writeText(window.location.href);
            shareButton.innerHTML = '<i class="bi bi-check2"></i> Copied';
        });
    }

    if (compareButton) compareButton.addEventListener("click", () => { window.location.href = `index.html?domain=${domain.id}`; });
}

function syncSavedCareerToDashboard(careerEntry, shouldSave, session) {
    const storeKey = "usscConnectDashboardStore.v1";
    const store = JSON.parse(localStorage.getItem(storeKey) || "{}");
    const userKey = session?.uid || session?.email || "guest";
    const userStore = store[userKey] || {};
    const saved = Array.isArray(userStore.savedCareers) ? userStore.savedCareers : [];
    const filtered = saved.filter(item => item.id !== careerEntry.id);
    userStore.savedCareers = shouldSave ? [careerEntry, ...filtered] : filtered;
    store[userKey] = userStore;
    localStorage.setItem(storeKey, JSON.stringify(store));
}

function readStoredSession() {
    try { return JSON.parse(localStorage.getItem("scholynPrototypeSession") || "null"); }
    catch (error) { return null; }
}

function waitForScholynBackend() {
    if (window.ScholynFirebase) return Promise.resolve(window.ScholynFirebase);
    return new Promise(resolve => {
        const timeout = setTimeout(() => resolve(window.ScholynFirebase || null), 800);
        window.addEventListener("scholyn-firebase-ready", () => { clearTimeout(timeout); resolve(window.ScholynFirebase || null); }, { once: true });
    });
}

function getSalaryRange(salary) {
    if (!salary || !salary.sourceUrl) return NOT_PUBLISHED;
    const values = [salary.fresher, salary.midLevel, salary.seniorLevel].filter(Boolean);
    return values.length ? values.join(" · ") : NOT_PUBLISHED;
}
function getSalaryValue(salary, key) { return salary?.sourceUrl && salary?.[key] ? salary[key] : NOT_PUBLISHED; }
function getShortEducation(career) { return career.educationSummary || career.eligibility || (career.educationPath ? career.educationPath.split(/→|->/)[0] : NOT_PUBLISHED); }

function renderEducationPath(path) {
    const container = document.getElementById("educationPath");
    if (!container) return;
    const steps = String(path || "").split(/→|->/).map(item => item.trim()).filter(Boolean);
    container.innerHTML = steps.length
        ? steps.map((step, index) => `<div class="timeline-item"><span>${index + 1}</span><p>${escapeHTML(step)}</p></div>`).join("")
        : `<p>${escapeHTML(NOT_PUBLISHED)}</p>`;
}

function renderChips(containerId, items) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const values = (items || []).filter(Boolean);
    container.innerHTML = values.length ? values.map(item => `<span>${escapeHTML(typeof item === "string" ? item : item.name || item.label || "")}</span>`).join("") : `<span>${escapeHTML(NOT_PUBLISHED)}</span>`;
}
function renderExamLinks(containerId, items) { renderChips(containerId, items); }
function renderCards(containerId, items, iconClass) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const values = (items || []).filter(Boolean);
    container.innerHTML = values.length
        ? values.map(item => {
            const label = typeof item === "string" ? item : item.name || item.label || "";
            const note = typeof item === "object" ? item.note || item.route || "" : "";
            return `<div class="info-card"><i class="bi ${iconClass || "bi-arrow-right-circle"}"></i><h4>${escapeHTML(label)}</h4>${note ? `<p>${escapeHTML(note)}</p>` : ""}</div>`;
        }).join("")
        : `<p>${escapeHTML(NOT_PUBLISHED)}</p>`;
}
function renderList(containerId, items) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const values = (items || []).filter(Boolean);
    container.innerHTML = values.length ? values.map(item => `<li>${escapeHTML(item)}</li>`).join("") : `<li>${escapeHTML(NOT_PUBLISHED)}</li>`;
}
function renderSources(sources) {
    const container = document.getElementById("careerSources");
    if (!container) return;
    const values = (sources || []).filter(source => source?.url && source?.label);
    container.innerHTML = values.length
        ? values.map(source => `<li><a href="${escapeAttribute(source.url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(source.label)}</a>${source.claimsSupported ? ` — ${escapeHTML(source.claimsSupported)}` : ""}</li>`).join("")
        : `<li>${escapeHTML(NOT_PUBLISHED)}</li>`;
}
function renderRelatedCareers(career, domain, allCareers) {
    const container = document.getElementById("relatedCareerGrid");
    if (!container) return;
    const wanted = new Set((career.relatedCareers || []).map(value => normalizeCareerName(typeof value === "string" ? value : value.name || value.id)));
    let related = (allCareers || []).filter(item => item.id !== career.id && wanted.has(normalizeCareerName(item.name)));
    if (!related.length) related = (allCareers || []).filter(item => item.id !== career.id).slice(0, 4);
    container.innerHTML = related.slice(0, 4).map(item => `<a href="details.html?domain=${encodeURIComponent(domain.id)}&career=${encodeURIComponent(item.id)}" class="career-card"><h3>${escapeHTML(item.name)}</h3><p>${item.profileComplete ? "Open verified profile." : "Profile verification in progress."}</p><span>View Career <i class="bi bi-arrow-right"></i></span></a>`).join("");
}
function renderReviewRelatedCareers(career, domain, listCareers) {
    const panel = document.getElementById("careerEditorialReview");
    if (!panel) return;
    const related = (listCareers || []).filter(item => item.id !== career.id).slice(0, 4);
    if (!related.length) return;
    const nav = document.createElement("div");
    nav.className = "container";
    nav.innerHTML = `<div class="section-title"><h2>Other careers in ${escapeHTML(domain.name)}</h2></div><div class="card-grid">${related.map(item => `<a href="details.html?domain=${encodeURIComponent(domain.id)}&career=${encodeURIComponent(item.id)}" class="career-card"><h3>${escapeHTML(item.name)}</h3><p>Open the profile to see its current verification status.</p></a>`).join("")}</div>`;
    panel.appendChild(nav);
}
function showDetailsError(message) { setText("careerName", "Career Not Found"); setText("careerOverview", message); }
function setText(id, value) { const element = document.getElementById(id); if (element) element.textContent = value || NOT_PUBLISHED; }
function normalizeCareerName(value) { return String(value || "").toLowerCase().replace(/&/g, "and").replace(/technologist/g, "technician").replace(/laboratory/g, "lab").replace(/[^a-z0-9]+/g, " ").trim(); }
function toTitle(value) { return String(value || "").replace(/[-_]+/g, " ").replace(/\b\w/g, char => char.toUpperCase()); }
function formatDate(value) { const date = new Date(value); return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString("en-IN", { year: "numeric", month: "short", day: "numeric" }); }
function escapeHTML(value) { return String(value || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;"); }
function escapeAttribute(value) { return escapeHTML(value).replace(/`/g, "&#096;"); }

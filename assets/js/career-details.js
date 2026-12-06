/* ==========================================================
   Scholyn
   Career Details — domain-owned verified profiles only
========================================================== */

"use strict";

const VERIFIED_REVIEW_STATUSES = new Set(["approved", "verified", "published", "final", "official-source-enriched"]);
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
        const [listData, detailData] = await Promise.all([
            loadOptionalJSON(domain.file),
            loadOptionalJSON(domain.file.replace(/\.json$/i, "-details.json"))
        ]);
        const listCareers = Array.isArray(listData.careers) ? listData.careers : [];
        const detailCareers = Array.isArray(detailData.careers) ? detailData.careers : [];
        const listCareer = listCareers.find(item => item.id === careerId) || null;
        const rawCareer = detailCareers.find(item => item.id === careerId) || null;
        const identity = listCareer || rawCareer || { id: careerId, name: toTitle(careerId) };

        if (!listCareer && !rawCareer) {
            showDetailsError("This career profile is not available in this Career Library category.");
            return;
        }

        const career = rawCareer ? hydrateCareerProfile(rawCareer, detailData, domain) : null;
        const careerIdentity = { id: careerId, name: listCareer?.name || rawCareer?.name || identity.name };
        if (!isCareerProfileVetted(career)) {
            renderCareerReviewState(careerIdentity, domain, listCareers);
            initializeDetailActions(careerIdentity, domain);
            return;
        }

        career.id = careerId;
        career.name = careerIdentity.name;
        renderCareerDetails(career, domain, mergeCareerLists(listCareers, detailCareers, detailData, domain));
        initializeDetailActions(career, domain);
    } catch (error) {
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
async function loadOptionalJSON(fileName) { try { return await loadJSON(fileName); } catch { return {}; } }

function hydrateCareerProfile(career, detailData, domain) {
    const occupationalSource = {
        name: `O*NET occupation reference: ${career.name}`,
        url: `https://www.onetonline.org/find/quick?s=${encodeURIComponent(career.name || "career")}`,
        sourceType: "occupational-authority",
        scope: "Occupational terminology and work-activity cross-check. O*NET is a US reference; Indian eligibility is governed by the Indian sources shown separately."
    };
    return {
        ...career,
        profileComplete: career.profileComplete === true,
        reviewStatus: career.reviewStatus || detailData.reviewStatus,
        lastVerifiedAt: career.lastVerifiedAt || detailData.lastVerifiedAt,
        nextReviewAt: career.nextReviewAt || detailData.nextReviewAt,
        sources: dedupeSources([...(detailData.sources || []), ...(career.sources || []), occupationalSource]),
        domainId: domain.id
    };
}
function dedupeSources(sources) {
    const seen = new Set();
    return sources.filter(source => {
        const key = String(source?.url || "").trim();
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}
function isCareerProfileVetted(career) {
    return Boolean(career && career.profileComplete === true
        && VERIFIED_REVIEW_STATUSES.has(String(career.reviewStatus || "").trim().toLowerCase())
        && String(career.overview || "").trim().length >= 120
        && String(career.educationPath || "").trim().length >= 30
        && Array.isArray(career.dailyWork) && career.dailyWork.length >= 3
        && Array.isArray(career.skills) && career.skills.length >= 4
        && Array.isArray(career.sources) && career.sources.some(isAuthoritativeCareerSource));
}
function isAuthoritativeCareerSource(source) {
    if (!source?.url) return false;
    const type = String(source.sourceType || "").toLowerCase();
    if (["official", "government", "regulator", "professional-body", "official-institute", "official-university", "occupational-authority"].includes(type)) return true;
    try {
        const host = new URL(source.url).hostname.toLowerCase();
        return host.endsWith(".gov.in") || host.endsWith(".nic.in") || host.endsWith(".gov") || host.endsWith(".edu") || host.endsWith(".ac.in");
    } catch { return false; }
}
function mergeCareerLists(listCareers, detailCareers, detailData, domain) {
    const detailsById = new Map(detailCareers.map(item => [item.id, item]));
    const merged = listCareers.map(item => {
        const raw = detailsById.get(item.id);
        const detail = raw ? hydrateCareerProfile(raw, detailData, domain) : null;
        return detail && isCareerProfileVetted(detail) ? { ...detail, id: item.id, name: item.name } : { id: item.id, name: item.name, profileComplete: false };
    });
    detailCareers.forEach(raw => {
        if (merged.some(item => item.id === raw.id)) return;
        const detail = hydrateCareerProfile(raw, detailData, domain);
        if (isCareerProfileVetted(detail)) merged.push(detail);
    });
    return merged;
}

function renderCareerReviewState(career, domain, listCareers) {
    document.title = `${career.name} | Scholyn`;
    setText("careerDomain", domain.name);
    setText("careerName", career.name);
    const message = "This career profile is under editorial verification. Scholyn will not substitute a domain-wide template for role-specific facts.";
    setText("careerOverview", message);
    const summary = document.querySelector(".hero-summary");
    if (summary) summary.hidden = true;
    document.querySelectorAll("section.career-section").forEach(section => { section.hidden = true; });
    const panel = document.createElement("section");
    panel.className = "career-section";
    panel.id = "careerEditorialReview";
    panel.innerHTML = `<div class="container"><div class="content-card"><h2>Profile verification in progress</h2><p>${escapeHTML(message)}</p><p>Salary, entrance routes, institutions, employers and pathway claims stay hidden until this specific occupation has a complete source-backed profile.</p></div></div>`;
    const cta = document.querySelector(".career-cta");
    if (cta?.parentNode) cta.parentNode.insertBefore(panel, cta);
    renderReviewRelatedCareers(career, domain, listCareers);
}

function renderCareerDetails(career, domain, allCareers) {
    document.title = `${career.name} | Scholyn`;
    setText("careerDomain", domain.name);
    setText("careerName", career.name);

    const overview = firstText(career.summary?.overview, career.overview);
    const fitSummary = buildFitSummary(career);
    const futureScope = firstText(career.future?.demand, career.futureScope);
    const aiImpact = firstText(career.future?.aiImpact, career.aiImpact);
    const minimumQualification = firstText(career.education?.minimumQualification, career.educationSummary, career.eligibility);
    const workEnvironment = firstText(career.work?.workEnvironment, career.workEnvironment);
    const educationPath = buildEducationPath(career);

    setText("careerOverview", overview);
    setText("overviewText", overview);
    setText("whyChoose", fitSummary);
    setText("salaryRange", getSalaryRange(career.salary));
    setText("futureScope", futureScope);
    setText("futureScopeCard", futureScope);
    setText("aiImpact", aiImpact);
    setText("education", minimumQualification);
    setText("salaryFresher", getSalaryValue(career.salary, "fresher"));
    setText("salaryMid", getSalaryValue(career.salary, "midLevel"));
    setText("salarySenior", getSalaryValue(career.salary, "seniorLevel"));
    setText("workEnvironment", workEnvironment);

    renderEducationPath(educationPath);
    renderChips("skillsGrid", mergeLists(career.skillProfile?.technical, career.skillProfile?.coreKnowledge, career.skills));
    renderChips("entranceExamGrid", normalizeNamedItems(career.education?.entranceRoutes || career.entranceExams));
    renderCards("collegeGrid", career.education?.recommendedRoutes || career.studyRoutes || career.topColleges, "bi-mortarboard-fill");
    renderChips("recruiterGrid", mergeLists(career.employment?.employerTypes, career.employerTypes, career.recruiters));
    renderChips("opportunityGrid", mergeLists(career.progression?.entryRoles, career.progression?.midCareerRoles, career.progression?.seniorRoles, career.careerOpportunities, career.progressionRoles));
    renderList("dailyWorkList", career.work?.responsibilities || career.dailyWork || career.responsibilities);
    renderList("prosList", career.reality?.advantages || career.pros);
    renderList("consList", career.reality?.challenges || career.challenges || career.cons);
    renderSources(career.sources);
    renderRelatedCareers(career, domain, allCareers);
    renderVerificationMeta(career);
}
function renderVerificationMeta(career) {
    const node = document.getElementById("careerVerificationMeta");
    if (!node) return;
    const verified = career.lastVerifiedAt ? formatDate(career.lastVerifiedAt) : "Reviewed";
    const next = career.nextReviewAt ? formatDate(career.nextReviewAt) : "Scheduled";
    node.textContent = `Source review: ${verified} · Next review: ${next}`;
}

async function initializeDetailActions(career, domain) {
    const saveButton = document.getElementById("saveCareerBtn");
    const outlineButtons = document.querySelectorAll(".hero-buttons .btn-outline");
    const shareButton = outlineButtons[0];
    const compareButton = outlineButtons[1];
    const careerEntry = { id: career.id, name: career.name, domainId: domain.id, domainName: domain.name, url: window.location.href, savedAt: new Date().toISOString() };
    if (saveButton) saveButton.addEventListener("click", async () => {
        const backend = await waitForScholynBackend();
        const session = backend?.getCurrentSession ? await backend.getCurrentSession() : readStoredSession();
        if (!session) { window.location.href = `../auth/login.html?redirect=${encodeURIComponent(window.location.href)}`; return; }
        syncSavedCareerToDashboard(careerEntry, true, session);
        saveButton.innerHTML = '<i class="bi bi-bookmark-fill"></i> Saved';
    });
    if (shareButton) shareButton.addEventListener("click", async () => {
        if (navigator.share) { await navigator.share({ title: `${career.name} | Scholyn`, text: `Explore ${career.name} in ${domain.name}.`, url: window.location.href }); return; }
        await navigator.clipboard.writeText(window.location.href);
        shareButton.innerHTML = '<i class="bi bi-check2"></i> Copied';
    });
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
function readStoredSession() { try { return JSON.parse(localStorage.getItem("scholynPrototypeSession") || "null"); } catch { return null; } }
function waitForScholynBackend() {
    if (window.ScholynFirebase) return Promise.resolve(window.ScholynFirebase);
    return new Promise(resolve => {
        const timeout = setTimeout(() => resolve(window.ScholynFirebase || null), 800);
        window.addEventListener("scholyn-firebase-ready", () => { clearTimeout(timeout); resolve(window.ScholynFirebase || null); }, { once: true });
    });
}
function getSalaryRange(salary) {
    if (!salary?.sourceUrl) return NOT_PUBLISHED;
    const values = [salary.fresher, salary.midLevel, salary.seniorLevel].filter(Boolean);
    return values.length ? values.join(" · ") : NOT_PUBLISHED;
}
function getSalaryValue(salary, key) { return salary?.sourceUrl && salary?.[key] ? salary[key] : NOT_PUBLISHED; }
function renderEducationPath(path) {
    const container = document.getElementById("educationPath");
    if (!container) return;
    const steps = String(path || "").split(/→|->/).map(item => item.trim()).filter(Boolean);
    container.innerHTML = steps.length ? steps.map((step, index) => `<div class="timeline-item"><span>${index + 1}</span><p>${escapeHTML(step)}</p></div>`).join("") : `<p>${escapeHTML(NOT_PUBLISHED)}</p>`;
}
function renderChips(containerId, items) {
    const container = document.getElementById(containerId); if (!container) return;
    const values = normalizeNamedItems(items);
    container.innerHTML = values.length ? values.map(item => `<span>${escapeHTML(item)}</span>`).join("") : `<span>${escapeHTML(NOT_PUBLISHED)}</span>`;
}
function renderCards(containerId, items, iconClass) {
    const container = document.getElementById(containerId); if (!container) return;
    const values = Array.isArray(items) ? items.filter(Boolean) : [];
    container.innerHTML = values.length ? values.map(item => {
        const title = typeof item === "string" ? item : firstText(item.qualification, item.name, item.title, item.course, item.programme, item.program, item.route);
        const note = typeof item === "object" ? firstText(item.notes, item.note, item.description, item.pathway) : "";
        if (!title) return "";
        return `<div class="info-card"><i class="bi ${iconClass || "bi-arrow-right-circle"}"></i><h4>${escapeHTML(title)}</h4>${note ? `<p>${escapeHTML(note)}</p>` : ""}</div>`;
    }).join("") : `<div class="info-card"><h4>${escapeHTML(NOT_PUBLISHED)}</h4></div>`;
}
function renderList(containerId, items) {
    const container = document.getElementById(containerId); if (!container) return;
    const values = Array.isArray(items) ? items : [];
    container.innerHTML = values.length ? values.map(item => `<li>${escapeHTML(item)}</li>`).join("") : `<li>${escapeHTML(NOT_PUBLISHED)}</li>`;
}
function renderSources(sources) {
    const container = document.getElementById("careerSources"); if (!container) return;
    const values = Array.isArray(sources) ? sources : [];
    container.innerHTML = values.length ? values.map(source => `<li><a href="${escapeAttribute(source.url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(source.name || source.url)}</a>${source.scope ? ` — ${escapeHTML(source.scope)}` : ""}</li>`).join("") : `<li>${escapeHTML(NOT_PUBLISHED)}</li>`;
}
function renderRelatedCareers(career, domain, allCareers) {
    const container = document.getElementById("relatedCareerGrid"); if (!container) return;
    const preferred = new Set((career.relatedCareers || []).map(normalizeCareerName));
    const candidates = (allCareers || []).filter(item => item.id !== career.id);
    const ordered = [...candidates.filter(item => preferred.has(normalizeCareerName(item.name))), ...candidates.filter(item => !preferred.has(normalizeCareerName(item.name)))].slice(0, 4);
    container.innerHTML = ordered.map(item => `<a href="details.html?domain=${encodeURIComponent(domain.id)}&career=${encodeURIComponent(item.id)}" class="career-card"><h3>${escapeHTML(item.name)}</h3><p>${escapeHTML(item.overview || "Explore this related pathway.")}</p><span>View Career <i class="bi bi-arrow-right"></i></span></a>`).join("");
}
function renderReviewRelatedCareers(career, domain, listCareers) {
    const container = document.getElementById("relatedCareerGrid"); if (!container) return;
    container.innerHTML = (listCareers || []).filter(item => item.id !== career.id).slice(0, 4).map(item => `<a href="details.html?domain=${encodeURIComponent(domain.id)}&career=${encodeURIComponent(item.id)}" class="career-card"><h3>${escapeHTML(item.name)}</h3><p>Profile status is checked independently for this occupation.</p><span>View Career <i class="bi bi-arrow-right"></i></span></a>`).join("");
}

function firstText(...values) {
    for (const value of values) {
        if (typeof value === "string" && value.trim()) return value.trim();
    }
    return NOT_PUBLISHED;
}
function normalizeNamedItems(items) {
    const values = Array.isArray(items) ? items : [];
    return [...new Set(values.map(item => {
        if (typeof item === "string") return item.trim();
        if (!item || typeof item !== "object") return "";
        return firstText(item.name, item.label, item.title, item.qualification, item.exam, item.route);
    }).filter(value => value && value !== NOT_PUBLISHED))];
}
function mergeLists(...groups) {
    return [...new Set(groups.flatMap(group => normalizeNamedItems(group)))];
}
function buildFitSummary(career) {
    const suited = Array.isArray(career.fit?.suitedFor) ? career.fit.suitedFor.filter(Boolean).slice(0, 3) : [];
    if (suited.length) return suited.join(" ");
    return firstText(career.whyChoose, career.summary?.oneLine, career.overview);
}
function buildEducationPath(career) {
    const routes = Array.isArray(career.schoolPathway?.afterClass12Routes) ? career.schoolPathway.afterClass12Routes.filter(Boolean) : [];
    if (routes.length) return routes.join(" → ");
    const recommended = Array.isArray(career.education?.recommendedRoutes)
        ? career.education.recommendedRoutes.map(route => typeof route === "string" ? route : firstText(route.qualification, route.name, route.title)).filter(value => value && value !== NOT_PUBLISHED)
        : [];
    if (recommended.length) return recommended.join(" → ");
    return firstText(career.educationPath, career.education?.minimumQualification);
}

function showDetailsError(message) { setText("careerName", "Career Not Found"); setText("careerOverview", message); }
function setText(id, value) { const element = document.getElementById(id); if (element) element.textContent = value || NOT_PUBLISHED; }
function normalizeCareerName(value) { return String(value || "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").trim(); }
function toTitle(value) { return String(value || "").replace(/[-_]+/g, " ").replace(/\b\w/g, char => char.toUpperCase()); }
function formatDate(value) { const date = new Date(value); return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString("en-IN", { year: "numeric", month: "short", day: "numeric" }); }
function escapeHTML(value) { return String(value || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;"); }
function escapeAttribute(value) { return escapeHTML(String(value || "")); }

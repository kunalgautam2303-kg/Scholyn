/* ==========================================================
   Scholyn
   Career Details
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
        const detailCareer = findMatchingCareerDetail(listCareer || { id: careerId, name: toTitle(careerId) }, detailCareers);

        if (!listCareer && !detailCareer) {
            showDetailsError("This career profile is not available yet.");
            return;
        }

        const autoCareer = makeFallbackCareer(listCareer || detailCareer, domain, listCareers);
        const career = {
            ...autoCareer,
            ...detailCareer,
            id: careerId,
            name: listCareer?.name || detailCareer?.name || autoCareer.name
        };
        const allCareers = mergeCareerLists(listCareers, detailCareers, domain);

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
    const response = await fetch(`../data/${fileName}`);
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
            if (!careers.some(item => item.id === career.id)) {
                careers.push(career);
            }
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

function mergeCareerLists(listCareers, detailCareers, domain) {
    const merged = (listCareers || []).map(item => {
        const detail = findMatchingCareerDetail(item, detailCareers) || {};
        return {
            ...makeFallbackCareer(item, domain, listCareers),
            ...detail,
            id: item.id,
            name: item.name
        };
    });

    (detailCareers || []).forEach(item => {
        if (!merged.some(career => career.id === item.id)) {
            merged.push({
                ...makeFallbackCareer(item, domain, listCareers),
                ...item
            });
        }
    });

    return merged;
}

function makeFallbackCareer(career, domain, allListCareers) {
    const name = career?.name || toTitle(career?.id || "career");
    const template = getDomainTemplate(domain);
    const relatedCareers = (allListCareers || [])
        .filter(item => item.id !== career?.id)
        .slice(0, 4)
        .map(item => item.name);

    return {
        id: career?.id || slugify(name),
        name,
        overview: `${name} ${template.overview}`,
        whyChoose: `${name} is a strong option for students who want ${template.whyChoose}`,
        eligibility: template.eligibility,
        educationPath: template.educationPath,
        feeRange: template.feeRange,
        workEnvironment: template.workEnvironment,
        salary: template.salary,
        futureScope: template.futureScope,
        aiImpact: template.aiImpact,
        skills: template.skills,
        entranceExams: template.entranceExams,
        topColleges: template.topColleges,
        careerOpportunities: template.careerOpportunities,
        recruiters: template.recruiters,
        pros: template.pros,
        cons: template.cons,
        relatedCareers
    };
}

function getDomainTemplate(domain) {
    const id = domain?.id || "";
    const name = domain?.name || "Career";
    const base = {
        overview: `is a professional pathway in ${name} focused on practical skills, problem solving and career growth.`,
        whyChoose: "a structured career path, multiple job options and scope to build professional expertise.",
        eligibility: "Class 12 eligibility depends on the course and institution. Some programs may require specific subjects or entrance tests.",
        educationPath: "Class 12 → Relevant degree/diploma → Projects or internship → Entry-level role → Specialization or higher study",
        feeRange: "₹50,000–₹20 lakh depending on course, institution and location",
        workEnvironment: "Professional workplaces, institutions, consultancies, startups, field locations or hybrid teams depending on the role.",
        salary: { fresher: "₹2.5–6 LPA", midLevel: "₹6–15 LPA", seniorLevel: "₹15–40+ LPA" },
        futureScope: "Strong for students who build practical skills, communication, digital literacy and domain expertise.",
        aiImpact: "AI will automate routine work and increase demand for professionals who can use tools with judgement and ethics.",
        skills: ["Communication", "Problem Solving", "Research", "Digital Literacy", "Teamwork", "Professional Ethics"],
        entranceExams: ["CUET", "University Entrance Tests", "Institute Admission Process"],
        topColleges: ["Leading central universities", "State universities", "Private universities", "Specialized institutes"],
        careerOpportunities: ["Specialist", "Consultant", "Research Associate", "Coordinator", "Manager"],
        recruiters: ["Private companies", "Startups", "Consulting firms", "Government bodies", "Research organisations"],
        pros: ["Multiple pathways", "Scope for specialization", "Transferable skills", "Growing demand"],
        cons: ["Competition", "Continuous learning required", "Early career uncertainty"]
    };

    if (id.includes("medicine") || id.includes("life-science") || id.includes("food-agriculture") || id.includes("geography")) {
        return {
            ...base,
            overview: "is a science-linked healthcare career focused on patient care, diagnostics, rehabilitation, life systems, environment, research and public wellbeing.",
            whyChoose: "meaningful work, social impact, research scope and steady demand in health, science and sustainability sectors.",
            eligibility: "Class 12 with PCB is preferred for health and life science routes; some allied health courses may have institute-specific requirements.",
            educationPath: "Class 12 with PCB/Science → Relevant allied health degree/diploma → Clinical/lab/field exposure → Internship → Specialist role",
            workEnvironment: "Hospitals, diagnostic centres, rehabilitation centres, research labs, public health teams and healthcare companies.",
            salary: { fresher: "₹3–7 LPA", midLevel: "₹7–18 LPA", seniorLevel: "₹18–50+ LPA" },
            entranceExams: ["NEET UG", "CUET", "University Entrance Tests", "Institute Admission Process"],
            topColleges: ["AIIMS Delhi", "CMC Vellore", "Manipal Academy", "Jamia Hamdard", "Delhi University", "BHU"],
            recruiters: ["Hospitals", "Diagnostics labs", "Research institutes", "Rehabilitation centres", "Healthcare companies", "Government departments"],
            skills: ["Scientific Thinking", "Observation", "Patient Care", "Lab/Clinical Skills", "Data Handling", "Ethics"],
            careerOpportunities: ["Clinical Practice", "Diagnostics", "Rehabilitation", "Research", "Public Health"]
        };
    }

    return base;
}

function renderCareerDetails(career, domain, allCareers) {
    document.title = `${career.name} | Scholyn`;
    setText("careerDomain", domain.name);
    setText("careerName", career.name);
    setText("careerOverview", career.overview);
    setText("overviewText", career.overview);
    setText("whyChoose", career.whyChoose);
    setText("salaryRange", getSalaryRange(career.salary));
    setText("futureScope", career.futureScope);
    setText("futureScopeCard", career.futureScope);
    setText("aiImpact", career.aiImpact);
    setText("education", getShortEducation(career));
    setText("salaryFresher", getSalaryValue(career.salary, "fresher"));
    setText("salaryMid", getSalaryValue(career.salary, "midLevel"));
    setText("salarySenior", getSalaryValue(career.salary, "seniorLevel"));
    renderEducationPath(career.educationPath);
    renderChips("skillsGrid", career.skills);
    renderExamLinks("entranceExamGrid", career.entranceExams);
    renderCards("collegeGrid", career.topColleges, "bi-mortarboard-fill");
    renderChips("recruiterGrid", career.recruiters);
    renderChips("opportunityGrid", career.careerOpportunities);
    renderList("prosList", career.pros);
    renderList("consList", career.cons);
    renderRelatedCareers(career, domain, allCareers);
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

    if (compareButton) {
        compareButton.addEventListener("click", () => {
            window.location.href = `index.html?domain=${domain.id}`;
        });
    }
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

function getSalaryRange(salary) { return salary ? `${salary.fresher || "--"} to ${salary.seniorLevel || "--"}` : "Varies"; }
function getSalaryValue(salary, key) { return salary?.[key] || "--"; }
function getShortEducation(career) { return career.educationPath ? career.educationPath.split(/→|->/)[0] || career.eligibility : career.eligibility || "--"; }

function renderEducationPath(path) {
    const container = document.getElementById("educationPath");
    if (!container) return;
    const steps = String(path || "").split(/→|->/).map(item => item.trim()).filter(Boolean);
    container.innerHTML = steps.map((step, index) => `<div class="timeline-item"><span>${index + 1}</span><p>${escapeHTML(step)}</p></div>`).join("");
}

function renderChips(containerId, items) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = (items || []).map(item => `<span>${escapeHTML(item)}</span>`).join("");
}
function renderExamLinks(containerId, items) { renderChips(containerId, items); }
function renderCards(containerId, items, iconClass) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = (items || []).map(item => `<div class="info-card"><i class="bi ${iconClass || "bi-arrow-right-circle"}"></i><h4>${escapeHTML(item)}</h4></div>`).join("");
}
function renderList(containerId, items) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = (items || []).map(item => `<li>${escapeHTML(item)}</li>`).join("");
}
function renderRelatedCareers(career, domain, allCareers) {
    const container = document.getElementById("relatedCareerGrid");
    if (!container) return;
    const related = (allCareers || []).filter(item => item.id !== career.id).slice(0, 4);
    container.innerHTML = related.map(item => `<a href="details.html?domain=${domain.id}&career=${item.id}" class="career-card"><h3>${escapeHTML(item.name)}</h3><p>${escapeHTML(item.overview || "Explore this related career path.")}</p><span>View Career <i class="bi bi-arrow-right"></i></span></a>`).join("");
}
function showDetailsError(message) { setText("careerName", "Career Not Found"); setText("careerOverview", message); setText("overviewText", message); }
function setText(id, value) { const element = document.getElementById(id); if (element) element.textContent = value || "--"; }
function normalizeCareerName(value) { return String(value || "").toLowerCase().replace(/&/g, "and").replace(/technologist/g, "technician").replace(/laboratory/g, "lab").replace(/[^a-z0-9]+/g, " ").trim(); }
function toTitle(value) { return String(value || "").replace(/[-_]+/g, " ").replace(/\b\w/g, char => char.toUpperCase()); }
function slugify(value) { return String(value || "").toLowerCase().trim().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""); }
function escapeHTML(value) { return String(value || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;"); }

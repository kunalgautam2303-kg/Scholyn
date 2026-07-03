/* ==========================================================
   Scholyn
   Career Details
========================================================== */

"use strict";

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
        const detailData = await loadDetailsJSON(`${domain.file.replace(".json", "")}-details.json`);
        const listData = await loadDetailsJSON(domain.file);
        const careers = detailData.careers || [];
        const career = careers.find(item => item.id === careerId);

        if (!career) {
            showDetailsError("This career profile is not available yet.");
            return;
        }

        const listCareer = (listData.careers || []).find(item => item.id === careerId) || {};
        const mergedCareer = {
            ...career,
            name: listCareer.name || career.name
        };

        renderCareerDetails(mergedCareer, domain, careers);
        initializeDetailActions(mergedCareer, domain);
    }

    catch (error) {
        console.error(error);
        showDetailsError("Unable to load this career profile.");
    }
}

async function getDomain(domainId) {
    const data = await loadDetailsJSON("careers.json");
    const domain = (data.domains || []).find(item => item.id === domainId);

    if (!domain) {
        throw new Error(`Unknown domain: ${domainId}`);
    }

    return domain;
}

async function loadDetailsJSON(fileName) {
    const response = await fetch(`../data/${fileName}`);

    if (!response.ok) {
        throw new Error(`Unable to load ${fileName}`);
    }

    const text = await response.text();

    if (!text.trim()) {
        return {};
    }

    return JSON.parse(text);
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
    const backend = await waitForScholynBackend();
    const session = backend?.getCurrentSession ? await backend.getCurrentSession() : readStoredSession();
    const careerEntry = {
        id: career.id,
        name: career.name,
        domainId: domain.id,
        domainName: domain.name,
        url: window.location.href,
        savedAt: new Date().toISOString()
    };

    if (saveButton) {
        let isSaved = isCareerSaved(session, career.id);
        updateSaveButton(saveButton, isSaved);

        saveButton.addEventListener("click", async () => {
            const currentBackend = await waitForScholynBackend();
            const currentSession = currentBackend?.getCurrentSession
                ? await currentBackend.getCurrentSession()
                : readStoredSession();

            if (!currentSession) {
                window.location.href = `../auth/login.html?redirect=${encodeURIComponent(window.location.href)}`;
                return;
            }

            if (currentSession.needsProfile || !currentSession.role) {
                window.location.href = `../auth/role-selection.html?completeProfile=1&redirect=${encodeURIComponent(window.location.href)}`;
                return;
            }

            saveButton.disabled = true;

            try {
                if (isSaved && currentBackend?.removeCareer) {
                    await currentBackend.removeCareer(career.id);
                    syncSavedCareerToDashboard(careerEntry, false, currentSession);
                    isSaved = false;
                }
                else if (currentBackend?.saveCareer) {
                    await currentBackend.saveCareer(careerEntry);
                    syncSavedCareerToDashboard(careerEntry, true, currentSession);
                    isSaved = true;
                }

                updateSaveButton(saveButton, isSaved);
            }
            catch (error) {
                console.warn("Could not save career", error);
                saveButton.innerHTML = '<i class="bi bi-exclamation-circle"></i> Try Again';
            }
            finally {
                saveButton.disabled = false;
            }
        });
    }

    if (shareButton) {
        shareButton.addEventListener("click", async () => {
            const shareData = {
                title: `${career.name} | Scholyn`,
                text: `Explore ${career.name} in ${domain.name}.`,
                url: window.location.href
            };

            if (navigator.share) {
                await navigator.share(shareData);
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

function updateSaveButton(button, isSaved) {
    button.classList.toggle("is-saved", isSaved);
    button.innerHTML = isSaved
        ? '<i class="bi bi-bookmark-fill"></i> Saved'
        : '<i class="bi bi-bookmark"></i> Save Career';
}

function isCareerSaved(session, careerId) {
    const savedCareers = normalizeSavedCareers(session?.profile?.savedCareers);
    return savedCareers.some(item => item.id === careerId);
}

function normalizeSavedCareers(items) {
    if (!Array.isArray(items)) return [];

    return items
        .map(item => {
            if (!item) return null;
            if (typeof item === "string") {
                return {
                    id: slugify(item),
                    name: item
                };
            }
            return {
                id: item.id || slugify(item.name),
                name: item.name || item.title || "Saved Career",
                domainId: item.domainId || "",
                domainName: item.domainName || "",
                url: item.url || ""
            };
        })
        .filter(Boolean);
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
    try {
        return JSON.parse(localStorage.getItem("scholynPrototypeSession") || "null");
    }
    catch (error) {
        return null;
    }
}

function waitForScholynBackend() {
    if (window.ScholynFirebase) return Promise.resolve(window.ScholynFirebase);
    return new Promise(resolve => {
        const timeout = setTimeout(() => resolve(window.ScholynFirebase || null), 800);
        window.addEventListener("scholyn-firebase-ready", () => {
            clearTimeout(timeout);
            resolve(window.ScholynFirebase || null);
        }, { once: true });
    });
}

function getSalaryRange(salary) {
    if (!salary) return "Varies";
    return `${salary.fresher || "--"} to ${salary.seniorLevel || "--"}`;
}

function getSalaryValue(salary, key) {
    return salary?.[key] || "--";
}

function getShortEducation(career) {
    if (!career.educationPath) return career.eligibility || "--";
    return career.educationPath.split("→")[0] || career.eligibility;
}

function renderEducationPath(path) {
    const container = document.getElementById("educationPath");
    if (!container) return;

    const steps = String(path || "").split("→").map(item => item.trim()).filter(Boolean);
    container.innerHTML = steps.map((step, index) => `
        <div class="timeline-item">
            <span>${index + 1}</span>
            <p>${escapeHTML(step)}</p>
        </div>
    `).join("");
}

function renderChips(containerId, items) {
    const container = document.getElementById(containerId);
    if (!container) return;

    container.innerHTML = (items || [])
        .map(item => `<span>${escapeHTML(item)}</span>`)
        .join("");
}

function renderExamLinks(containerId, items) {
    renderChips(containerId, items);
}

function renderCards(containerId, items, iconClass) {
    const container = document.getElementById(containerId);
    if (!container) return;

    container.innerHTML = (items || [])
        .map(item => `
            <div class="info-card">
                <i class="bi ${iconClass || "bi-arrow-right-circle"}"></i>
                <h4>${escapeHTML(item)}</h4>
            </div>
        `)
        .join("");
}

function renderList(containerId, items) {
    const container = document.getElementById(containerId);
    if (!container) return;

    container.innerHTML = (items || [])
        .map(item => `<li>${escapeHTML(item)}</li>`)
        .join("");
}

function renderRelatedCareers(career, domain, allCareers) {
    const container = document.getElementById("relatedCareerGrid");
    if (!container) return;

    const related = (allCareers || [])
        .filter(item => item.id !== career.id)
        .slice(0, 4);

    container.innerHTML = related.map(item => `
        <a href="details.html?domain=${domain.id}&career=${item.id}" class="career-card">
            <h3>${escapeHTML(item.name)}</h3>
            <p>${escapeHTML(item.overview || "Explore this related career path.")}</p>
            <span>View Career <i class="bi bi-arrow-right"></i></span>
        </a>
    `).join("");
}

function showDetailsError(message) {
    setText("careerName", "Career Not Found");
    setText("careerOverview", message);
    setText("overviewText", message);
}

function setText(id, value) {
    const element = document.getElementById(id);
    if (element) element.textContent = value || "--";
}

function slugify(value) {
    return String(value || "")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

function escapeHTML(value) {
    return String(value || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

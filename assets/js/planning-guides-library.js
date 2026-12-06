/* ==========================================================
   Scholyn
   Career Planning Guide Library
========================================================== */

"use strict";

let planningGuides = [];

document.addEventListener("DOMContentLoaded", initializePlanningGuideLibrary);

async function initializePlanningGuideLibrary() {
    try {
        const data = await loadPlanningGuideJSON();
        planningGuides = Array.isArray(data.guides) ? data.guides : [];
        renderPlanningGuides(planningGuides);
        initializePlanningGuideSearch();
    } catch (error) {
        console.error(error);
        renderPlanningGuideError();
    }
}

async function loadPlanningGuideJSON() {
    const response = await fetch("../data/planning-guides.json", { cache: "no-store" });

    if (!response.ok) {
        throw new Error(`Unable to load planning guides: ${response.status}`);
    }

    return response.json();
}

function renderPlanningGuides(guides) {
    const grid = document.getElementById("planningGuideGrid");
    if (!grid) return;

    if (!guides.length) {
        grid.innerHTML = `
            <div class="empty-state">
                <i class="bi bi-journal-x"></i>
                <h3>No planning guides available yet.</h3>
            </div>
        `;
        return;
    }

    grid.innerHTML = guides.map(guide => {
        const bestFor = (guide.bestFor || []).slice(0, 3).join(", ");
        const pathwayCount = Array.isArray(guide.pathways) ? guide.pathways.length : 0;

        return `
            <article class="guide-card library-item"
                     data-search-text="${escapeAttribute(normalizeGuideText([
                         guide.title,
                         guide.eyebrow,
                         guide.description,
                         guide.quickAnswer,
                         bestFor,
                         (guide.pathways || []).map(pathway => pathway.name)
                     ]))}">
                <div class="guide-icon">
                    <i class="bi ${getGuideIcon(guide.id)}"></i>
                </div>
                <span class="career-tag">${escapeHTML(guide.eyebrow || "Planning Guide")}</span>
                <h3>${escapeHTML(guide.title)}</h3>
                <p>${escapeHTML(guide.description)}</p>
                <div class="career-meta">
                    <span><i class="bi bi-people"></i>${escapeHTML(bestFor || "Students and parents")}</span>
                    <span><i class="bi bi-diagram-3"></i>${pathwayCount} planning pathways</span>
                </div>
                <a href="guide.html?guide=${encodeURIComponent(guide.id)}">
                    Open Guide
                    <i class="bi bi-arrow-right"></i>
                </a>
            </article>
        `;
    }).join("");

    grid.querySelectorAll(".guide-card").forEach(card => {
        card.addEventListener("click", event => {
            if (event.target.closest("a")) return;
            const link = card.querySelector("a");
            if (link) window.location.href = link.href;
        });
    });
}

function initializePlanningGuideSearch() {
    const input = document.getElementById("guideSearch");
    const button = document.getElementById("guideSearchBtn");
    if (!input) return;

    const runSearch = () => {
        const query = input.value.trim().toLowerCase();
        let visible = 0;

        document.querySelectorAll("#planningGuideGrid .library-item").forEach(card => {
            const matches = !query || (card.dataset.searchText || "").includes(query);
            card.classList.toggle("is-hidden", !matches);
            if (matches) visible += 1;
        });

        toggleGuideEmptyState(query, visible);
    };

    input.addEventListener("input", runSearch);
    input.addEventListener("keydown", event => {
        if (event.key === "Enter") {
            event.preventDefault();
            runSearch();
            document.querySelector(".career-guides")?.scrollIntoView({ behavior: "smooth", block: "start" });
        }
    });

    if (button) {
        button.addEventListener("click", () => {
            runSearch();
            document.querySelector(".career-guides")?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
    }
}

function toggleGuideEmptyState(query, visible) {
    const existing = document.getElementById("guideSearchEmpty");
    if (existing) existing.remove();
    if (!query || visible > 0) return;

    const grid = document.getElementById("planningGuideGrid");
    if (!grid) return;

    const empty = document.createElement("div");
    empty.id = "guideSearchEmpty";
    empty.className = "empty-state";
    empty.innerHTML = `
        <i class="bi bi-search"></i>
        <h3>No matching planning guide found.</h3>
        <p>Try Class 10, Class 12, compare careers or exam planning.</p>
    `;
    grid.appendChild(empty);
}

function renderPlanningGuideError() {
    const grid = document.getElementById("planningGuideGrid");
    if (!grid) return;

    grid.innerHTML = `
        <div class="empty-state">
            <i class="bi bi-exclamation-circle"></i>
            <h3>Unable to load planning guides.</h3>
        </div>
    `;
}

function getGuideIcon(guideId) {
    const icons = {
        "choose-after-class-10": "bi-signpost-split-fill",
        "plan-after-class-12": "bi-mortarboard-fill",
        "compare-careers": "bi-columns-gap",
        "entrance-exam-planning": "bi-journal-check"
    };

    return icons[guideId] || "bi-compass-fill";
}

function normalizeGuideText(values) {
    return values
        .flat()
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
}

function escapeHTML(value) {
    return String(value || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function escapeAttribute(value) {
    return escapeHTML(value).replace(/`/g, "&#096;");
}

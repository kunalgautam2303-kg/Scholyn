"use strict";

(function attachUniversityDetailFallback() {
    if (!document.getElementById("universityDetail")) return;

    const fallbackFiles = buildFallbackFiles();

    window.addEventListener("load", () => {
        window.setTimeout(loadMissingUniversityDetail, 1400);
    });

    async function loadMissingUniversityDetail() {
        const id = new URLSearchParams(window.location.search).get("id");
        const detailHero = document.getElementById("detailHero");
        if (!id || !detailHero) return;

        const text = detailHero.textContent || "";
        const needsFallback = text.includes("Institution not found") || text.includes("Loading institution details") || text.includes("Could not load data");
        if (!needsFallback) return;

        try {
            const institution = await findInstitutionInFallbackFiles(id);
            if (!institution) return;
            renderFallbackDetail(institution);
        } catch (error) {
            console.warn("Scholyn: fallback detail loader could not load institution", error);
        }
    }

    async function findInstitutionInFallbackFiles(id) {
        const results = await Promise.allSettled(fallbackFiles.map(readUniversityFile));
        for (const result of results) {
            if (result.status !== "fulfilled") continue;
            const match = result.value.find(item => item?.id === id && item.indexable !== false);
            if (match) return match;
        }
        return null;
    }

    async function readUniversityFile(file) {
        try {
            const response = await fetch(file, { cache: "no-store" });
            if (!response.ok) return [];
            const parsed = await response.json();
            return Array.isArray(parsed?.universities) ? parsed.universities : [];
        } catch (error) {
            return [];
        }
    }

    function renderFallbackDetail(item) {
        document.title = `${item.name || "Institution"} | Scholyn`;

        if (typeof window.renderDetailHero === "function") window.renderDetailHero(item);
        else renderMinimalHero(item);

        if (typeof window.renderPrograms === "function") window.renderPrograms(item);
        if (typeof window.renderAdmissionSteps === "function") window.renderAdmissionSteps(item);
        if (typeof window.renderAdmissionProfile === "function") window.renderAdmissionProfile(item);
        if (typeof window.renderFeeStructure === "function") window.renderFeeStructure(item);
        if (typeof window.renderEntranceExams === "function") window.renderEntranceExams(item);
        if (typeof window.renderQuickFacts === "function") window.renderQuickFacts(item);
        if (typeof window.renderStudentNotes === "function") window.renderStudentNotes(item);
    }

    function renderMinimalHero(item) {
        const target = document.getElementById("detailHero");
        if (!target) return;
        const sourceLinks = typeof window.getInstitutionSourceLinks === "function"
            ? window.getInstitutionSourceLinks(item)
            : buildMinimalSourceLinks(item);
        const streams = (item.streams || []).map(stream => `<span class="uni-stream-chip">${escapeHTML(stream)}</span>`).join("");
        const actions = sourceLinks.length
            ? sourceLinks.map(link => `<a href="${escapeAttribute(link.url)}" target="_blank" rel="noopener"><i class="bi bi-box-arrow-up-right"></i> ${escapeHTML(link.label)}</a>`).join("")
            : `<span class="uni-outline-link">Source verification pending</span>`;

        target.innerHTML = `
            <div class="uni-detail-title">
                <span class="uni-kicker">${escapeHTML(item.type || "Institution")}</span>
                <h1>${escapeHTML(item.name || "Institution")}</h1>
                <p>${escapeHTML(item.summary || "This is a source-limited registry record. Verify current programmes, fees and admissions from official sources before applying.")}</p>
                <div class="uni-location"><i class="bi bi-geo-alt"></i>${escapeHTML(item.city || "")}, ${escapeHTML(item.state || "")}, ${escapeHTML(item.country || "India")}</div>
                <div class="uni-streams">${streams}</div>
                <div class="uni-detail-actions">${actions}</div>
            </div>
            <aside class="uni-detail-card">
                <h2>Verification Status</h2>
                <p>${escapeHTML(item.reviewStatus || "source-limited")}</p>
            </aside>
        `;
    }

    function buildMinimalSourceLinks(item) {
        const url = item.officialWebsite || item.sourceUrl;
        if (!url) return [];
        const isNmcSource = String(url).includes("nmc.org.in");
        return [{
            url,
            label: item.officialWebsite && !isNmcSource ? (item.officialWebsiteLabel || "Official Website") : (item.sourceLabel || (isNmcSource ? "NMC Registry" : "Official Source"))
        }];
    }

    function buildFallbackFiles() {
        const files = ["../data/institution-overrides.json"];
        addBatchFiles(files, "institution-overrides-design-batch", 10);
        addBatchFiles(files, "institution-overrides-universities-batch", 20);
        addBatchFiles(files, "institution-overrides-private-universities-batch", 3);
        addBatchFiles(files, "institution-overrides-deemed-universities-batch", 1);
        addBatchFiles(files, "institution-overrides-fddi-institutes-batch", 1);
        addBatchFiles(files, "institution-overrides-medical-colleges-batch", 10);
        files.push(
            "../data/institution-overrides-medical-colleges-batch-11.json",
            "../data/institution-overrides-medical-colleges-batch-12.json"
        );
        addBatchFiles(files, "institution-overrides-law-colleges-batch", 3);
        files.push("../data/institution-overrides-law-colleges-batch-3-tamil-nadu.json");
        addBatchFiles(files, "institution-overrides-architecture-institutions-batch", 1);
        files.push(
            "../data/institution-overrides-architecture-institutions-batch-2.json",
            "../data/institution-overrides-architecture-institutions-batch-3.json",
            "../data/institution-overrides-architecture-institutions-batch-4.json",
            "../data/institution-overrides-architecture-institutions-batch-5.json",
            "../data/institution-overrides-architecture-institutions-batch-6.json",
            "../data/institution-overrides-architecture-institutions-batch-7.json",
            "../data/institution-overrides-architecture-institutions-batch-8.json",
            "../data/institution-overrides-architecture-institutions-batch-9.json"
        );
        addBatchFiles(files, "institution-overrides-institutes-batch", 43);
        return files;
    }

    function addBatchFiles(files, prefix, max) {
        for (let index = 1; index <= max; index += 1) {
            files.push(`../data/${prefix}-${index}.json`);
        }
    }

    function escapeHTML(value) {
        return String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/\"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    function escapeAttribute(value) {
        return escapeHTML(value || "#").replace(/`/g, "&#096;");
    }
})();

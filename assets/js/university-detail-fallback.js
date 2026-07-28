"use strict";

(function attachUniversityDetailFallback() {
    if (!document.getElementById("universityDetail")) return;

    window.addEventListener("load", () => {
        window.setTimeout(loadMissingUniversityDetail, 1400);
    });

    async function loadMissingUniversityDetail() {
        const id = new URLSearchParams(window.location.search).get("id");
        const detailHero = document.getElementById("detailHero");
        if (!id || !detailHero) return;

        const text = detailHero.textContent || "";
        const needsFallback = text.includes("Institution not found")
            || text.includes("Loading institution details")
            || text.includes("Could not load data");
        if (!needsFallback || !window.ScholynInstitutionData?.load) return;

        try {
            const data = await window.ScholynInstitutionData.load({
                baseUrl: "../data/institutions"
            });
            const institution = (data.universities || []).find(item => item?.id === id);
            if (!institution) return;
            renderFallbackDetail(institution);
        } catch (error) {
            console.warn("Scholyn: canonical detail fallback could not load institution", error);
        }
    }

    function renderFallbackDetail(item) {
        document.title = `${item.name || "Institution"} | Scholyn`;
        if (typeof window.renderDetailHero === "function") window.renderDetailHero(item);
        if (typeof window.renderPrograms === "function") window.renderPrograms(item);
        if (typeof window.renderAdmissionSteps === "function") window.renderAdmissionSteps(item);
        if (typeof window.renderAdmissionProfile === "function") window.renderAdmissionProfile(item);
        if (typeof window.renderFeeStructure === "function") window.renderFeeStructure(item);
        if (typeof window.renderEntranceExams === "function") window.renderEntranceExams(item);
        if (typeof window.renderQuickFacts === "function") window.renderQuickFacts(item);
        if (typeof window.renderStudentNotes === "function") window.renderStudentNotes(item);
    }
})();

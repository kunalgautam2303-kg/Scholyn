"use strict";

document.addEventListener("DOMContentLoaded", loadPremiumCareerOverride);

async function loadPremiumCareerOverride() {
    const params = new URLSearchParams(window.location.search);
    const domainId = params.get("domain");
    const careerId = params.get("career") || params.get("id");
    if (!domainId || !careerId || typeof renderPremiumSections !== "function") return;

    try {
        const data = await fetch(`../data/${domainId}-premium-details.json`, { cache: "no-store" });
        if (!data.ok) return;
        const premiumData = await data.json();
        const career = (premiumData.careers || []).find(item => item.id === careerId);
        if (!career) return;
        const oldPremium = document.getElementById("premiumCareerDetails");
        if (oldPremium) oldPremium.remove();
        renderPremiumSections(career, { id: domainId, name: premiumData.domain || domainId });
    }
    catch (error) {
        console.warn("Premium override not available", error);
    }
}

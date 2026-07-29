"use strict";

(function installInstitutionSourceTransparency() {
    const regulatorLabels = [
        ["nmc.org.in", "NMC Registry"],
        ["ugc.gov.in", "UGC Source"],
        ["aicte-india.org", "AICTE Source"],
        ["barcouncilofindia.org", "BCI Source"],
        ["pci.nic.in", "PCI Source"],
        ["indiannursingcouncil.org", "INC Source"],
        ["ecoa.in", "COA Approved Institutions"],
        ["coa.gov.in", "COA Source"],
        ["ncte.gov.in", "NCTE Source"]
    ];

    window.getInstitutionSourceLinks = getInstitutionSourceLinks;
    window.renderUniversityCard = renderTransparentUniversityCard;
    window.renderDetailHero = renderTransparentDetailHero;

    function renderTransparentUniversityCard(item) {
        const streams = (item.streams || []).slice(0, 5).map(stream => `<span class="uni-stream-chip">${safeHTML(stream)}</span>`).join("");
        const extraStreams = (item.streams || []).length > 5 ? `<span class="uni-stream-chip">+${(item.streams || []).length - 5} more</span>` : "";
        const primarySource = getInstitutionSourceLinks(item)[0];
        const sourceAction = primarySource
            ? `<a href="${safeAttribute(primarySource.url)}" target="_blank" rel="noopener">${safeHTML(primarySource.label)}</a>`
            : `<span aria-label="Source verification pending">Source pending</span>`;

        return `
            <article class="university-card">
                <span class="uni-card-type">${safeHTML(item.type || "Institution")}</span>
                <h3><a href="details.html?id=${encodeURIComponent(item.id)}">${safeHTML(item.name)}</a></h3>
                ${(item.aliases || []).length ? `<div class="uni-aliases">${safeHTML((item.aliases || []).slice(0, 3).join(" / "))}</div>` : ""}
                <div class="uni-location"><i class="bi bi-geo-alt"></i>${safeHTML(item.city || "")}, ${safeHTML(item.state || "")}</div>
                <p>${safeHTML(getSummary(item))}</p>
                <div class="uni-streams">${streams}${extraStreams}</div>
                <div class="uni-card-meta">
                    <div><strong>${safeHTML(getCount(item))}</strong><small>Programs</small></div>
                    <div><strong>${safeHTML((item.entranceExams || []).length)}</strong><small>Exams</small></div>
                    <div><strong>${safeHTML((item.streams || []).length)}</strong><small>Streams</small></div>
                </div>
                <div class="uni-card-actions">
                    <a href="details.html?id=${encodeURIComponent(item.id)}">View Details</a>
                    ${sourceAction}
                </div>
            </article>
        `;
    }

    function renderTransparentDetailHero(item) {
        const target = document.getElementById("detailHero");
        if (!target) return;

        const sourceLinks = getInstitutionSourceLinks(item);
        const streams = (item.streams || []).map(stream => `<span class="uni-stream-chip">${safeHTML(stream)}</span>`).join("");
        const sourceActions = sourceLinks.length
            ? sourceLinks.slice(0, 3).map(link => `<a href="${safeAttribute(link.url)}" target="_blank" rel="noopener"><i class="bi bi-box-arrow-up-right"></i> ${safeHTML(link.label)}</a>`).join("")
            : `<span class="uni-outline-link" aria-label="Official source verification pending">Source verification pending</span>`;
        const sourceList = sourceLinks.length
            ? sourceLinks.map(link => `<a href="${safeAttribute(link.url)}" target="_blank" rel="noopener">${safeHTML(link.label)} <span>Open</span></a>`).join("")
            : `<span>Official source verification pending</span>`;
        const verified = typeof window.isDeepOfficialReview === "function" && window.isDeepOfficialReview(item);
        const verificationLabel = verified ? "Reviewed official-source record" : "Source-limited record";

        target.innerHTML = `
            <div class="uni-detail-title">
                <span class="uni-kicker">${safeHTML(item.type || "Institution")}</span>
                <h1>${safeHTML(item.name)}</h1>
                <p>${safeHTML(getSummary(item))}</p>
                <div class="uni-location"><i class="bi bi-geo-alt"></i>${safeHTML(item.city || "")}, ${safeHTML(item.state || "")}, ${safeHTML(item.country || "India")}</div>
                <div class="uni-streams">${streams}</div>
                <div class="uni-detail-actions">${sourceActions}</div>
            </div>
            <aside class="uni-detail-card">
                <h2>Source & Verification</h2>
                <div class="detail-source">${sourceList}</div>
                <p><strong>${safeHTML(verificationLabel)}.</strong> ${safeHTML(getSourceDescription(item))}</p>
            </aside>
        `;
    }

    function getInstitutionSourceLinks(item) {
        const links = [];
        const seen = new Set();
        const officialUrl = normalizeUrl(item.officialWebsite);
        const sourceUrl = normalizeUrl(item.sourceUrl);
        const officialIsRegistryFallback = officialUrl && sourceUrl && officialUrl === sourceUrl && getRegulatorLabel(officialUrl);

        if (officialUrl && !officialIsRegistryFallback) {
            addLink(officialUrl, item.officialWebsiteLabel || "Official Website", "institution");
        }

        const admissionUrl = normalizeUrl(item.admissionsWebsite);
        if (admissionUrl) {
            addLink(admissionUrl, item.admissionsWebsiteLabel || "Official Admission Page", "admissions");
        }

        if (sourceUrl) {
            addLink(sourceUrl, item.sourceLabel || getRegulatorLabel(sourceUrl) || "Official Registry Source", "registry");
        }

        if (!links.length && officialUrl) {
            addLink(officialUrl, item.officialWebsiteLabel || getRegulatorLabel(officialUrl) || "Official Source", "source");
        }

        return links;

        function addLink(url, label, kind) {
            if (!url || seen.has(url)) return;
            seen.add(url);
            links.push({ url, label, kind });
        }
    }

    function getRegulatorLabel(url) {
        const normalized = String(url || "").toLowerCase();
        const match = regulatorLabels.find(([host]) => normalized.includes(host));
        return match ? match[1] : "";
    }

    function getSourceDescription(item) {
        if (item.registrySource) return `${item.registrySource}. Institution-level verification is pending where explicitly marked.`;
        if (item.sourceCategory) return item.sourceCategory;
        if (item.source) return item.source;
        if (!(typeof window.isDeepOfficialReview === "function" && window.isDeepOfficialReview(item))) return "Current programmes, fees, approval status, intake and admission rules remain unpublished until current institution-owned sources are reviewed.";
        return "Use the linked institution, admission or regulator source for the latest official information.";
    }

    function getSummary(item) {
        if (typeof window.getInstitutionSummary === "function") return window.getInstitutionSummary(item);
        if (item.summary) return item.summary;
        return `${item.name} is listed in Scholyn's higher-education registry. Verify current courses, fees and admission rules from the linked official source before applying.`;
    }

    function getCount(item) {
        if (typeof window.getProgramCount === "function") return window.getProgramCount(item);
        return item.programCount || (item.programs || []).length || 0;
    }

    function normalizeUrl(value) {
        const url = String(value || "").trim();
        return /^https?:\/\//i.test(url) ? url.replace(/\/$/, "") : "";
    }

    function safeHTML(value) {
        if (typeof window.escapeHTML === "function") return window.escapeHTML(value);
        return String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    function safeAttribute(value) {
        if (typeof window.escapeAttribute === "function") return window.escapeAttribute(value);
        return safeHTML(value || "#").replace(/`/g, "&#096;");
    }
})();

"use strict";

(function initializeAisheRegistrySearch() {
    const root = document.getElementById("aisheRegistrySection");
    if (!root) return;

    const searchInput = document.getElementById("aisheRegistrySearch");
    const searchButton = document.getElementById("aisheRegistrySearchBtn");
    const categoryFilter = document.getElementById("aisheCategoryFilter");
    const stateFilter = document.getElementById("aisheStateFilter");
    const typeFilter = document.getElementById("aisheTypeFilter");
    const status = document.getElementById("aisheSnapshotStatus");
    const summary = document.getElementById("aisheResultsSummary");
    const results = document.getElementById("aisheRegistryGrid");
    const empty = document.getElementById("aisheRegistryEmpty");
    const directoryUrl = "https://dashboard.aishe.gov.in/hedirectory/";
    const browseMode = root.dataset.browseMode === "true";
    const suppressCurated = root.dataset.suppressCurated !== "false";
    const workerSupported = typeof Worker !== "undefined";
    let worker = null;
    let requestId = 0;
    let debounceTimer = null;
    let ready = false;
    let curatedKeys = new Set();

    if (!workerSupported) {
        renderUnavailable("This browser does not support background registry search.");
        return;
    }

    try {
        worker = new Worker("../assets/js/aishe-search-worker.js");
    } catch (error) {
        renderUnavailable("AISHE registry search could not start in this browser.");
        return;
    }

    worker.addEventListener("message", handleWorkerMessage);
    worker.addEventListener("error", () => renderUnavailable("AISHE registry search could not be loaded. Curated Scholyn records remain available above."));
    worker.postMessage({ type: "init", requestId: ++requestId });

    searchInput?.addEventListener("input", scheduleSearch);
    searchInput?.addEventListener("keydown", event => {
        if (event.key !== "Enter") return;
        event.preventDefault();
        runSearch();
    });
    searchButton?.addEventListener("click", runSearch);
    categoryFilter?.addEventListener("change", runSearch);
    stateFilter?.addEventListener("change", runSearch);
    typeFilter?.addEventListener("change", runSearch);

    function handleWorkerMessage(event) {
        const message = event.data || {};
        if (message.type === "ready") {
            ready = true;
            curatedKeys = buildCuratedKeys();
            populateStates(message.states || []);
            populateTypes(message.types || []);
            const websiteCounts = message.websiteStatusCounts || {};
            const usableWebsiteCandidates = Number(websiteCounts["candidate-single-host"] || 0) + Number(websiteCounts["candidate-shared-host"] || 0);
            status.innerHTML = `<strong>${formatNumber(message.total)}</strong> AISHE registry entries loaded for search, with <strong>${formatNumber(usableWebsiteCandidates)}</strong> safe AISHE-listed website candidates queued for independent verification. Snapshot retrieved ${formatDate(message.retrievedAt)}; closed survey value ${escapeHTML(message.latestClosedSurvey || "not stated")}.`;
            summary.textContent = browseMode
                ? "Showing the first national directory results. Search by name, AISHE code, district, state or institution type."
                : "Enter at least two characters, an AISHE code, institution name, district or affiliating university.";
            if (browseMode) runSearch();
            return;
        }
        if (message.type === "results") {
            if (message.requestId !== requestId) return;
            renderResults(message);
            return;
        }
        if (message.type === "error") renderUnavailable(message.message || "AISHE registry search could not be loaded.");
    }

    function scheduleSearch() {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(runSearch, 220);
    }

    function runSearch() {
        if (!ready) return;
        const query = String(searchInput?.value || "").trim();
        if (query.length < 2) {
            if (query.length === 1 || !browseMode) {
                results.innerHTML = "";
                empty.hidden = true;
                summary.textContent = "Enter at least two characters before searching the national registry.";
                return;
            }
        }
        curatedKeys = buildCuratedKeys();
        const currentRequest = ++requestId;
        summary.textContent = "Searching the AISHE registry…";
        results.innerHTML = `<div class="aishe-loading"><i class="bi bi-arrow-repeat"></i> Searching in the background…</div>`;
        empty.hidden = true;
        worker.postMessage({
            type: "search",
            requestId: currentRequest,
            query,
            category: categoryFilter?.value || "",
            state: stateFilter?.value || "",
            institutionType: typeFilter?.value || "",
            allowBrowse: browseMode
        });
    }

    function renderResults(message) {
        const registryResults = Array.isArray(message.results) ? message.results : [];
        const visible = [];
        let suppressed = 0;
        for (const item of registryResults) {
            if (suppressCurated && curatedKeys.has(identityKey(item.name, item.state))) {
                suppressed += 1;
                continue;
            }
            visible.push(item);
        }

        results.innerHTML = visible.map(renderCard).join("");
        empty.hidden = visible.length > 0;
        if (!visible.length) {
            empty.querySelector("p").textContent = suppressed
                ? "Matching institutions already appear in Scholyn's curated directory above. Their Phase 1 identity URLs remain available through the national directory."
                : "Try another name, AISHE code, district, state or category.";
        }

        const capNote = message.totalMatches > message.resultCap ? ` Showing the highest-ranked ${message.resultCap}.` : "";
        const suppressedNote = suppressed ? ` ${suppressed} exact curated match${suppressed === 1 ? " was" : "es were"} suppressed to avoid duplicate cards.` : "";
        summary.textContent = `${formatNumber(message.totalMatches)} registry match${message.totalMatches === 1 ? "" : "es"}.${capNote}${suppressedNote}`;
    }

    function renderCard(item) {
        const websiteLink = item.website
            ? `<a href="${escapeAttribute(item.website)}" target="_blank" rel="nofollow noopener">AISHE-listed website <i class="bi bi-box-arrow-up-right"></i></a>`
            : `<span class="aishe-link-disabled">No safe website candidate</span>`;
        const websiteStatus = renderWebsiteStatus(item);
        const affiliation = item.affiliatingUniversityName
            ? `<p class="aishe-affiliation"><strong>Affiliating university:</strong> ${escapeHTML(item.affiliatingUniversityName)}</p>`
            : "";
        const established = item.yearOfEstablishment ? `<span>Year listed: ${escapeHTML(item.yearOfEstablishment)}</span>` : "";
        const profilePath = registryProfilePath(item);

        return `
            <article class="aishe-registry-card">
                <div class="aishe-card-head">
                    <span class="aishe-registry-badge">${browseMode ? "AISHE registry identity" : "AISHE Registry-only identity"}</span>
                    <code>${escapeHTML(item.aisheCode)}</code>
                </div>
                <h3><a href="${profilePath}">${escapeHTML(item.name)}</a></h3>
                <p class="aishe-location"><i class="bi bi-geo-alt"></i> ${escapeHTML([item.district, item.state].filter(Boolean).join(", ") || "Location not listed")}</p>
                <div class="aishe-meta">
                    <span>${escapeHTML(formatCategory(item.categoryKey))}</span>
                    <span>${escapeHTML(item.institutionType || "Institution type not listed")}</span>
                    ${established}
                </div>
                ${affiliation}
                ${websiteStatus}
                <p class="aishe-warning">Identity record only. Verify current courses, recognition, admissions, fees and approvals from current institution or regulator sources before making a decision.</p>
                <div class="aishe-actions">
                    <a href="${profilePath}">${browseMode ? "View institution profile" : "View registry profile"}</a>
                    ${websiteLink}
                    <a href="${directoryUrl}" target="_blank" rel="nofollow noopener">Open AISHE directory <i class="bi bi-box-arrow-up-right"></i></a>
                </div>
            </article>
        `;
    }

    function renderWebsiteStatus(item) {
        const statusValue = String(item.websiteStatus || "missing");
        const labels = {
            "candidate-single-host": "Verification pending: AISHE lists one identity on this host.",
            "candidate-shared-host": "Shared-host review required: AISHE lists multiple identities on this host.",
            "blocked-authority": "The listed link points to an authority or regulator, not an institution-owned site.",
            "blocked-aggregator": "The listed link points to an aggregator and is not used as institution evidence.",
            "blocked-social": "The listed link points to a social platform and is not used as institution evidence.",
            "blocked-platform": "The listed link points to a generic hosted platform and is not used as institution evidence.",
            "invalid-url": "The AISHE website value is invalid.",
            "missing": "AISHE does not list a usable website for this identity."
        };
        const note = labels[statusValue] || item.websiteNote || "Website verification is pending.";
        return `<p class="aishe-website-status"><strong>Website status:</strong> ${escapeHTML(note)}</p>`;
    }

    function buildCuratedKeys() {
        try {
            if (typeof universityState === "undefined" || !Array.isArray(universityState.universities)) return new Set();
            return new Set(universityState.universities.map(item => identityKey(item.name, item.state)).filter(Boolean));
        } catch {
            return new Set();
        }
    }

    function registryProfilePath(item) {
        const categorySegment = ({
            universities: "universities",
            colleges: "colleges",
            standalone: "standalone-institutions"
        })[item.categoryKey] || "institutions";
        return `/institutions/${categorySegment}/${String(item.aisheCode || "").toLowerCase()}/`;
    }

    function populateStates(states) {
        if (!stateFilter) return;
        stateFilter.innerHTML = `<option value="">All states and union territories</option>`;
        for (const state of states) {
            const option = document.createElement("option");
            option.value = state;
            option.textContent = state;
            stateFilter.appendChild(option);
        }
    }

    function populateTypes(types) {
        if (!typeFilter) return;
        typeFilter.innerHTML = `<option value="">All institution types</option>`;
        for (const type of types) {
            const option = document.createElement("option");
            option.value = type;
            option.textContent = type;
            typeFilter.appendChild(option);
        }
    }

    function renderUnavailable(message) {
        ready = false;
        status.textContent = message;
        summary.textContent = "Use Scholyn's curated directory above or open the official AISHE directory.";
        results.innerHTML = `<a class="aishe-official-fallback" href="${directoryUrl}" target="_blank" rel="nofollow noopener">Open the official AISHE directory <i class="bi bi-box-arrow-up-right"></i></a>`;
    }

    function identityKey(name, state) {
        const normalizedName = normalize(name);
        const normalizedState = normalize(state);
        return normalizedName ? `${normalizedName}|${normalizedState}` : "";
    }

    function normalize(value) {
        return String(value || "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
    }

    function formatCategory(value) {
        return ({ universities: "University / university-level", colleges: "College", standalone: "Standalone institution" })[value] || value || "Institution";
    }

    function formatDate(value) {
        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? "date not stated" : new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric" }).format(date);
    }

    function formatNumber(value) {
        return new Intl.NumberFormat("en-IN").format(Number(value || 0));
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\"/g, "&quot;").replace(/'/g, "&#039;");
    }

    function escapeAttribute(value) {
        return escapeHTML(value || "#").replace(/`/g, "&#096;");
    }
})();

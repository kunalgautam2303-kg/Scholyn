"use strict";

(function initializeCuratedInstitutionSearch() {
    const grid = document.getElementById("universityGrid");
    if (!grid) return;

    const searchInput = document.getElementById("universitySearch");
    const searchButton = document.getElementById("universitySearchBtn");
    const stateFilter = document.getElementById("stateFilter");
    const typeFilter = document.getElementById("typeFilter");
    const streamFilter = document.getElementById("streamFilter");
    const summary = document.getElementById("resultsSummary");
    const empty = document.getElementById("universityEmpty");
    const loadMore = document.getElementById("loadMoreUniversities");
    const activeFilters = document.getElementById("activeFilters");
    const PAGE_SIZE = 60;
    const indexVersion = document.currentScript?.dataset?.indexVersion || "";
    const versionedIndex = /^[a-f0-9]{64}$/.test(indexVersion);
    let records = [];
    let filtered = [];
    let visibleLimit = PAGE_SIZE;
    let debounceTimer = null;

    load().catch(error => {
        console.error("Unable to load compact institution search index", error);
        grid.innerHTML = '<div class="uni-loading">Institution search is temporarily unavailable. Please try again later.</div>';
        if (summary) summary.textContent = "Institution search is temporarily unavailable.";
    });

    async function load() {
        // The production HTML supplies a content hash so an older cached index
        // cannot survive a new release. Unversioned previews must revalidate.
        const indexUrl = "/data/generated/institutions/search-index.json" + (versionedIndex ? `?v=${indexVersion}` : "");
        const response = await fetch(indexUrl, { cache: versionedIndex ? "force-cache" : "no-cache" });
        if (!response.ok) throw new Error(`Compact institution index failed with ${response.status}`);
        const payload = await response.json();
        records = Array.isArray(payload?.records) ? payload.records : [];
        records.sort((a, b) => String(a?.name || "").localeCompare(String(b?.name || ""), "en"));

        populateSelect(stateFilter, unique(records.map(item => item.state)), "All states");
        populateSelect(typeFilter, unique(records.map(item => item.type)), "All types");
        populateSelect(streamFilter, unique(records.flatMap(item => item.streams || [])), "All streams");
        updateStats();

        const params = new URLSearchParams(window.location.search);
        if (searchInput) searchInput.value = params.get("search") || "";
        setSelect(stateFilter, params.get("state") || "");
        setSelect(typeFilter, params.get("type") || "");
        setSelect(streamFilter, params.get("stream") || "");

        wireEvents();
        applyFilters();
    }

    function wireEvents() {
        searchInput?.addEventListener("input", () => {
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => applyFilters(), 160);
        });
        searchInput?.addEventListener("keydown", event => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            applyFilters({ updateUrl: true });
        });
        searchButton?.addEventListener("click", () => applyFilters({ updateUrl: true }));
        for (const select of [stateFilter, typeFilter, streamFilter].filter(Boolean)) {
            select.addEventListener("change", () => applyFilters({ updateUrl: true }));
        }
        loadMore?.addEventListener("click", () => {
            visibleLimit += PAGE_SIZE;
            render();
        });
    }

    function applyFilters(options = {}) {
        visibleLimit = PAGE_SIZE;
        const query = normalize(searchInput?.value || "");
        const state = stateFilter?.value || "";
        const type = typeFilter?.value || "";
        const stream = streamFilter?.value || "";
        const tokens = query.split(" ").filter(Boolean);

        filtered = collapseDiscoveryMatches(records.filter(item => {
            if (state && item.state !== state) return false;
            if (type && item.type !== type) return false;
            if (stream && !(item.streams || []).includes(stream)) return false;
            if (!tokens.length) return true;
            const corpus = normalize([
                item.name,
                ...(item.aliases || []),
                item.type,
                item.city,
                item.state,
                ...(item.streams || [])
            ].filter(Boolean).join(" "));
            return tokens.every(token => corpus.includes(token));
        }));

        render();
        renderActiveFilters(query, state, type, stream);
        if (options.updateUrl) updateUrl(query, state, type, stream);
    }

    function collapseDiscoveryMatches(matches) {
        const identities = new Map();
        for (const item of matches) {
            const key = item.discoveryCanonicalId || item.id;
            const previous = identities.get(key);
            // Prefer the canonical row only when it also satisfies the filters.
            // Alias-only searches retain the record that matched the query.
            if (!previous || item.id === key) identities.set(key, item);
        }
        return [...identities.values()].sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "en"));
    }

    function render() {
        const visible = filtered.slice(0, visibleLimit);
        grid.innerHTML = visible.map(renderCard).join("");
        if (empty) empty.hidden = filtered.length > 0;
        if (summary) summary.textContent = `${format(filtered.length)} government/public institution${filtered.length === 1 ? "" : "s"} found. Showing ${format(visible.length)}.`;
        if (loadMore) loadMore.hidden = visible.length >= filtered.length;
    }

    function renderCard(item) {
        const detailId = item.discoveryCanonicalId || item.id || "";
        const streams = (item.streams || []).slice(0, 4).map(value => `<span class="uni-stream-chip">${escapeHtml(value)}</span>`).join("");
        const location = [item.city, item.state].filter(Boolean).join(", ") || "India";
        return `<article class="university-card">
            <span class="uni-card-type">${escapeHtml(item.type || "Government/public institution")}</span>
            <h3><a href="details.html?id=${encodeURIComponent(detailId)}">${escapeHtml(item.name || "Institution")}</a></h3>
            ${(item.aliases || []).length ? `<div class="uni-aliases">${escapeHtml((item.aliases || []).slice(0, 2).join(" / "))}</div>` : ""}
            <div class="uni-location"><i class="bi bi-geo-alt"></i>${escapeHtml(location)}</div>
            ${streams ? `<div class="uni-streams">${streams}</div>` : ""}
            <div class="uni-card-actions"><a href="details.html?id=${encodeURIComponent(detailId)}">View Details</a></div>
        </article>`;
    }

    function updateStats() {
        setText("institutionCount", collapseDiscoveryMatches(records).length);
        setText("programCount", "—");
        setText("stateCount", unique(records.map(item => item.state)).length);
        setText("streamCount", unique(records.flatMap(item => item.streams || [])).length);
    }

    function renderActiveFilters(query, state, type, stream) {
        if (!activeFilters) return;
        const values = [query ? `Search: ${query}` : "", state, type, stream].filter(Boolean);
        activeFilters.textContent = values.join(" · ");
    }

    function updateUrl(query, state, type, stream) {
        const url = new URL(window.location.href);
        const values = { search: query, state, type, stream };
        for (const [key, value] of Object.entries(values)) {
            if (value) url.searchParams.set(key, value);
            else url.searchParams.delete(key);
        }
        history.replaceState(null, "", `${url.pathname}${url.search}`);
    }

    function populateSelect(select, values, label) {
        if (!select) return;
        select.innerHTML = `<option value="">${escapeHtml(label)}</option>` + values.map(value => `<option value="${escapeAttr(value)}">${escapeHtml(value)}</option>`).join("");
    }

    function setSelect(select, value) {
        if (select && value && [...select.options].some(option => option.value === value)) select.value = value;
    }

    function setText(id, value) {
        const node = document.getElementById(id);
        if (node) node.textContent = typeof value === "number" ? format(value) : String(value);
    }

    function unique(values) {
        return [...new Set(values.map(value => String(value || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "en"));
    }

    function normalize(value) {
        return String(value || "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
    }

    function format(value) {
        return new Intl.NumberFormat("en-IN").format(Number(value || 0));
    }

    function escapeHtml(value) {
        return String(value || "").replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character]));
    }

    function escapeAttr(value) {
        return escapeHtml(value).replace(/`/g, "&#96;");
    }
})();

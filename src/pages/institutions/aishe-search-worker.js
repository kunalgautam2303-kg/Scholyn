"use strict";

const manifestUrl = new URL("../../data/registry/aishe/search-manifest.json", self.location.href);
const indexUrl = new URL("../../data/registry/aishe/search-index.json", self.location.href);
const websiteStatusUrl = new URL("../../data/staging/institutions/official-website-status-index.json", self.location.href);
const publicationIndexUrl = new URL("../../data/generated/institutions/publication-index.json", self.location.href);
const MAX_RESULTS = 100;
const MIN_QUERY_LENGTH = 2;
let manifest = null;
let rows = [];
let field = {};
let websiteStatusByCode = new Map();
let websiteStatusCounts = {};
let readyPromise = null;

self.addEventListener("message", event => {
    const message = event.data || {};
    if (message.type === "init") {
        initialize().catch(error => sendError("init", message.requestId, error));
        return;
    }
    if (message.type === "search") {
        search(message).catch(error => sendError("search", message.requestId, error));
    }
});

async function initialize() {
    if (!readyPromise) readyPromise = loadRegistry();
    await readyPromise;
    self.postMessage({
        type: "ready",
        total: rows.length,
        counts: { publicCompleteInstitutions: rows.length },
        retrievedAt: manifest.source?.retrievedAt || "",
        latestClosedSurvey: manifest.source?.latestClosedSurvey || "",
        discrepancies: [],
        states: uniqueSorted(rows.map(row => read(row, "state"))),
        types: uniqueSorted(rows.map(row => read(row, "institutionType"))),
        categories: ["universities", "colleges", "standalone"],
        websiteStatusCounts
    });
}

async function loadRegistry() {
    const [manifestResponse, indexResponse, websiteStatusResponse, publicationResponse] = await Promise.all([
        fetch(manifestUrl, { cache: "no-store" }),
        fetch(indexUrl, { cache: "no-store" }),
        fetch(websiteStatusUrl, { cache: "no-store" }),
        fetch(publicationIndexUrl, { cache: "no-store" })
    ]);
    if (!manifestResponse.ok) throw new Error(`AISHE manifest failed with ${manifestResponse.status}`);
    if (!indexResponse.ok) throw new Error(`AISHE index failed with ${indexResponse.status}`);
    if (!websiteStatusResponse.ok) throw new Error(`AISHE website status failed with ${websiteStatusResponse.status}`);
    if (!publicationResponse.ok) throw new Error(`Publication index failed with ${publicationResponse.status}`);

    manifest = await manifestResponse.json();
    const allRows = await indexResponse.json();
    const websiteStatusIndex = await websiteStatusResponse.json();
    const publicationIndex = await publicationResponse.json();
    if (!Array.isArray(allRows)) throw new Error("AISHE search index is not an array.");
    if (!Array.isArray(websiteStatusIndex?.rows)) throw new Error("AISHE website status index is not an array.");
    if (!Array.isArray(publicationIndex?.records)) throw new Error("Institution publication index is not an array.");
    field = Object.fromEntries((manifest.searchIndex?.schema || []).map((name, position) => [name, position]));
    if (allRows.length !== Number(manifest.searchIndex?.records || 0)) throw new Error("AISHE index count does not match its manifest.");
    if (websiteStatusIndex.rows.length !== allRows.length) throw new Error("AISHE website status count does not match the source search index.");

    const allowedCodes = new Set(publicationIndex.records
        .map(record => String(record?.aisheCode || "").trim().toUpperCase())
        .filter(Boolean));
    rows = allRows.filter(row => allowedCodes.has(readFrom(row, "aisheCode").toUpperCase()));

    websiteStatusByCode = new Map();
    websiteStatusCounts = {};
    for (const row of websiteStatusIndex.rows) {
        const code = String(row[0] || "").trim().toUpperCase();
        if (!allowedCodes.has(code)) continue;
        const record = {
            status: String(row[1] || "missing"),
            url: String(row[2] || ""),
            host: String(row[3] || ""),
            reason: String(row[4] || "")
        };
        websiteStatusByCode.set(code, record);
        websiteStatusCounts[record.status] = (websiteStatusCounts[record.status] || 0) + 1;
    }
}

async function search(message) {
    if (!readyPromise) readyPromise = loadRegistry();
    await readyPromise;

    const requestId = message.requestId;
    const query = normalize(message.query);
    const category = String(message.category || "").trim();
    const state = String(message.state || "").trim();
    const institutionType = String(message.institutionType || "").trim();
    const allowBrowse = message.allowBrowse === true;

    if (query.length < MIN_QUERY_LENGTH) {
        if (!allowBrowse) {
            self.postMessage({ type: "results", requestId, query: message.query || "", totalMatches: 0, results: [], requiresQuery: true });
            return;
        }
    }

    const tokens = query.split(" ").filter(Boolean);
    const matches = [];
    let totalMatches = 0;

    for (const row of rows) {
        if (category && read(row, "categoryKey") !== category) continue;
        if (state && read(row, "state") !== state) continue;
        if (institutionType && read(row, "institutionType") !== institutionType) continue;
        const score = query ? scoreRow(row, tokens, query) : 1;
        if (score <= 0) continue;
        totalMatches += 1;
        if (matches.length < MAX_RESULTS || score > matches[matches.length - 1].score) {
            matches.push({ score, row });
            matches.sort((first, second) => second.score - first.score || read(first.row, "name").localeCompare(read(second.row, "name")));
            if (matches.length > MAX_RESULTS) matches.length = MAX_RESULTS;
        }
    }

    self.postMessage({
        type: "results",
        requestId,
        query: message.query || "",
        totalMatches,
        resultCap: MAX_RESULTS,
        results: matches.map(({ row }) => mapResult(row))
    });
}

function scoreRow(row, tokens, fullQuery) {
    const code = normalize(read(row, "aisheCode"));
    const name = normalize(read(row, "name"));
    const state = normalize(read(row, "state"));
    const district = normalize(read(row, "district"));
    const type = normalize(read(row, "institutionType"));
    const management = normalize(read(row, "management"));
    const affiliation = normalize(read(row, "affiliatingUniversityName"));
    const corpus = `${code} ${name} ${state} ${district} ${type} ${management} ${affiliation}`;

    if (!tokens.every(token => corpus.includes(token))) return 0;
    let score = 0;
    if (code === fullQuery) score += 1200;
    else if (code.startsWith(fullQuery)) score += 700;
    if (name === fullQuery) score += 1000;
    else if (name.startsWith(fullQuery)) score += 600;
    else if (name.includes(fullQuery)) score += 350;

    for (const token of tokens) {
        if (name.startsWith(token)) score += 120;
        else if (name.includes(token)) score += 80;
        if (code.includes(token)) score += 100;
        if (district.includes(token)) score += 40;
        if (state.includes(token)) score += 35;
        if (affiliation.includes(token)) score += 25;
        if (type.includes(token)) score += 15;
        if (management.includes(token)) score += 10;
    }
    return score || 1;
}

function mapResult(row) {
    const aisheCode = read(row, "aisheCode");
    const websiteStatus = websiteStatusByCode.get(aisheCode.toUpperCase()) || {
        status: "missing",
        url: "",
        host: "",
        reason: "No website status is available for this published institution."
    };
    const website = websiteStatus.status.startsWith("candidate-") ? websiteStatus.url : "";
    return {
        aisheCode,
        name: read(row, "name"),
        state: read(row, "state"),
        district: read(row, "district"),
        categoryKey: read(row, "categoryKey"),
        institutionType: read(row, "institutionType"),
        management: read(row, "management"),
        yearOfEstablishment: read(row, "yearOfEstablishment"),
        location: read(row, "location"),
        affiliatingUniversityCode: read(row, "affiliatingUniversityCode"),
        affiliatingUniversityName: read(row, "affiliatingUniversityName"),
        website,
        websiteStatus: websiteStatus.status,
        websiteHost: websiteStatus.host,
        websiteNote: websiteStatus.reason
    };
}

function read(row, name) {
    return readFrom(row, name);
}

function readFrom(row, name) {
    const position = field[name];
    return position === undefined ? "" : String(row[position] || "").trim();
}

function normalize(value) {
    return String(value || "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}

function uniqueSorted(values) {
    return [...new Set(values.filter(Boolean))].sort((first, second) => first.localeCompare(second));
}

function sendError(stage, requestId, error) {
    self.postMessage({ type: "error", stage, requestId, message: error?.message || "Published institution search could not be loaded." });
}

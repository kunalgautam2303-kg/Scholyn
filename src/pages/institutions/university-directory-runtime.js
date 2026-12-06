"use strict";

const SCHOLYN_BLOCKED_EVIDENCE_HOSTS = [
    "shiksha.com",
    "careers360.com",
    "collegedunia.com",
    "collegedekho.com",
    "getmyuni.com",
    "jagranjosh.com"
];

function initializeUniversityDetail() {
    const id = new URLSearchParams(window.location.search).get("id");
    const item = universityState.universities.find(record => record.id === id);
    if (!item) {
        const target = document.getElementById("detailHero");
        if (target) target.innerHTML = `<div class="uni-empty"><i class="bi bi-search"></i><h2>Institution not found</h2><p>Return to the directory and select another institution.</p></div>`;
        return;
    }

    const titleLocation = [item.city, item.state].filter(Boolean).join(", ");
    document.title = `${item.name}${titleLocation ? `, ${titleLocation}` : ""} | Scholyn College Library`;
    renderDetailHero(item);
    renderPrograms(item);
    renderAdmissionSteps(item);
    renderAdmissionProfile(item);
    renderFeeStructure(item);
    renderEntranceExams(item);
    renderQuickFacts(item);
    renderStudentNotes(item);
    renderOfficialSources(item);
    renderRecognitionDetails(item);
    renderPlacementDetails(item);
    renderCampusDetails(item);
    renderContactDetails(item);
    renderVerificationCoverage(item);
}

function renderDetailHero(item) {
    const target = document.getElementById("detailHero");
    if (!target) return;
    const reviewed = isDeepOfficialReview(item);
    const officialSource = collectOfficialSources(item).find(source => source.kind === "institution");
    const actions = officialSource
        ? `<a href="${escapeAttribute(officialSource.url)}" target="_blank" rel="noopener"><i class="bi bi-box-arrow-up-right"></i> Official website</a>`
        : "";

    target.innerHTML = `
        <div class="uni-detail-title">
            <span class="uni-kicker">${escapeHTML(item.type || "Institution")}</span>
            <h1>${escapeHTML(item.name)}</h1>
            <p>${escapeHTML(getInstitutionSummary(item))}</p>
            <div class="uni-location"><i class="bi bi-geo-alt"></i>${escapeHTML([item.city, item.state, item.country || "India"].filter(Boolean).join(", "))}</div>
            <div class="library-profile-status">
                <span class="library-status ${reviewed ? "verified" : "pending"}"><i class="bi ${reviewed ? "bi-patch-check-fill" : "bi-hourglass-split"}"></i>${reviewed ? "Reviewed official-source profile" : "Official-source review pending"}</span>
            </div>
            ${actions ? `<div class="uni-detail-actions">${actions}</div>` : ""}
        </div>
        <aside class="uni-detail-card">
            <h2>Source priority</h2>
            <p><strong>${reviewed ? "Reviewed record." : "Source-limited record."}</strong> ${escapeHTML(reviewed
                ? "Published details below are tied to institution-owned or official-authority sources and a recorded verification date."
                : "Identity and location may be available, but changing claims stay unpublished until an institution-owned source is reviewed.")}</p>
            <div class="library-safeguard">Current programmes, admissions, fees, scholarships, approvals, placements and contacts are shown only after official-source review.</div>
        </aside>
    `;
}

function renderPrograms(item) {
    const target = document.getElementById("programList");
    if (!target) return;
    if (!isDeepOfficialReview(item) || !Array.isArray(item.programs) || !item.programs.length) {
        target.innerHTML = pendingEvidence("Programmes, specializations, streams, eligibility and duration require a current institution-owned programme or admissions source.");
        return;
    }

    target.innerHTML = item.programs.map(program => {
        const record = typeof program === "string" ? { name: program } : program || {};
        const specializations = asArray(record.specializations);
        const exams = asArray(record.entranceExams);
        return `
            <article class="program-card">
                ${record.level ? `<span>${escapeHTML(record.level)}</span>` : ""}
                <h3>${escapeHTML(record.name || "Officially listed programme")}</h3>
                ${record.stream ? `<p><strong>Stream:</strong> ${escapeHTML(record.stream)}</p>` : ""}
                ${record.duration ? `<p><strong>Duration:</strong> ${escapeHTML(record.duration)}</p>` : ""}
                ${record.eligibility ? `<p><strong>Eligibility:</strong> ${escapeHTML(record.eligibility)}</p>` : ""}
                ${specializations.length ? `<div class="program-specializations">${specializations.map(value => `<span>${escapeHTML(value)}</span>`).join("")}</div>` : ""}
                ${exams.length ? `<p><strong>Entrance route:</strong> ${escapeHTML(exams.join(", "))}</p>` : ""}
                ${safeEvidenceUrl(record.sourceUrl) ? `<a class="program-source-link" href="${escapeAttribute(record.sourceUrl)}" target="_blank" rel="noopener">Official programme source <i class="bi bi-box-arrow-up-right"></i></a>` : ""}
            </article>
        `;
    }).join("");
}

function renderAdmissionSteps(item) {
    const target = document.getElementById("admissionSteps");
    if (!target) return;
    if (!isDeepOfficialReview(item) || !item.admissionProcess) {
        target.innerHTML = pendingEvidence("Admission route, eligibility, dates and selection steps are pending review from the current official admissions page.");
        return;
    }

    const admissions = safeEvidenceUrl(item.admissionsWebsite);
    target.innerHTML = `
        <article class="admission-step wide">
            <h3>Official admission route</h3>
            <p>${escapeHTML(item.admissionProcess)}</p>
            ${admissions ? `<a class="program-source-link" href="${escapeAttribute(admissions)}" target="_blank" rel="noopener">${escapeHTML(item.admissionsWebsiteLabel || "Open official admissions page")} <i class="bi bi-box-arrow-up-right"></i></a>` : ""}
        </article>
    `;
}

function renderAdmissionProfile(item) {
    const target = document.getElementById("admissionProfile");
    if (!target) return;
    if (!isDeepOfficialReview(item)) {
        target.innerHTML = pendingEvidence("Entrance exams, selection rules and programme-level eligibility are not published until an official institution source is reviewed.");
        return;
    }

    const exams = asArray(item.entranceExams);
    const selection = asArray(item.admissionProfile?.selectionProcess);
    const cards = [];
    if (exams.length) cards.push(`<article class="admission-profile-card"><span>Entrance exams</span><h3>Officially referenced routes</h3><p>${escapeHTML(exams.join(", "))}</p></article>`);
    if (selection.length) cards.push(`<article class="admission-profile-card wide"><span>Selection process</span><h3>Steps to verify</h3><ol class="library-text-list">${selection.map(step => `<li>${escapeHTML(step)}</li>`).join("")}</ol></article>`);
    target.innerHTML = cards.join("") || pendingEvidence("No separate entrance or selection information was found in the reviewed official pages.");
}

function renderFeeStructure(item) {
    const target = document.getElementById("feeStructure");
    if (!target) return;
    const source = isDeepOfficialReview(item) ? safeEvidenceUrl(item.feeSource || item.admissionProfile?.feeStructure?.sourceUrl) : "";
    if (!source) {
        target.innerHTML = pendingEvidence("Current programme-wise fees and refund rules require an official fee notice or institution-owned fee page.");
        return;
    }

    const verifiedItems = asArray(item.admissionProfile?.feeStructure?.items).filter(fee => {
        const text = `${fee?.amount || ""} ${fee?.note || ""}`.toLowerCase();
        return fee?.amount && !/not verified|pending|check official|not available/.test(text);
    });
    const items = verifiedItems.map(fee => `
        <article class="fee-card">
            <span>${escapeHTML(fee.program || "Programme fee")}</span>
            <h3>${escapeHTML(fee.amount)}</h3>
            ${fee.frequency ? `<p>${escapeHTML(fee.frequency)}</p>` : ""}
            ${fee.note ? `<p>${escapeHTML(fee.note)}</p>` : ""}
        </article>
    `).join("");

    target.innerHTML = `
        ${items}
        <article class="fee-card wide">
            <span>Primary evidence</span>
            <h3>Official fee source</h3>
            <p>Fee values can change by programme, category and admission cycle. Use the current official document before paying.</p>
            <a href="${escapeAttribute(source)}" target="_blank" rel="noopener">Open official fee source <i class="bi bi-box-arrow-up-right"></i></a>
        </article>
    `;
}

function renderEntranceExams(item) {
    const target = document.getElementById("entranceExamList");
    if (!target) return;
    const exams = isDeepOfficialReview(item) ? asArray(item.entranceExams) : [];
    target.innerHTML = exams.length
        ? exams.map(exam => `<span class="inline-exam-link">${escapeHTML(exam)}</span>`).join("")
        : `<span class="library-pending">Pending official admissions review</span>`;
}

function renderQuickFacts(item) {
    const target = document.getElementById("quickFacts");
    if (!target) return;
    const facts = [
        ["Institution type", item.type || "Not stated"],
        ["Category", item.category || "Not stated"],
        ["City", item.city || "Not stated"],
        ["State", item.state || "Not stated"],
        ["Last verified", formatVerifiedDate(item.lastVerifiedAt)]
    ];
    target.innerHTML = facts.map(([label, value]) => `<div><strong>${escapeHTML(label)}</strong><span>${escapeHTML(value)}</span></div>`).join("");
}

function renderStudentNotes(item) {
    const target = document.getElementById("studentNotes");
    if (!target) return;
    const reviewed = isDeepOfficialReview(item);
    target.innerHTML = `
        <div><strong>Primary-source rule</strong><span>Use the institution's own current page for programmes, admissions, fees, placements and contacts.</span></div>
        <div><strong>Verification-only sources</strong><span>Regulator and authority pages support recognition, approval, category and location checks.</span></div>
        <div><strong>Review status</strong><span>${escapeHTML(reviewed ? `Reviewed ${formatVerifiedDate(item.lastVerifiedAt)}. Recheck time-sensitive claims before applying.` : "Deep official-source review is pending; missing claims are intentionally unpublished.")}</span></div>
    `;
}

function renderOfficialSources(item) {
    const target = document.getElementById("officialSourceList");
    if (!target) return;
    const sources = collectOfficialSources(item);
    target.innerHTML = sources.length
        ? sources.map(source => `<a href="${escapeAttribute(source.url)}" target="_blank" rel="noopener"><span>${escapeHTML(source.label)}<small>${escapeHTML(formatSourceKind(source.kind))}</small></span><i class="bi bi-box-arrow-up-right"></i></a>`).join("")
        : pendingEvidence("No verified institution-owned source has been attached yet.");
}

function renderRecognitionDetails(item) {
    const target = document.getElementById("recognitionDetails");
    if (!target) return;
    const reviewed = isDeepOfficialReview(item);
    const accreditation = reviewed ? asArray(item.accreditation) : [];
    const approvals = reviewed ? collectOfficialSources(item).filter(source => /approval|recognition|statutory|mandatory|act|ordinance/i.test(source.label)) : [];
    const rankings = reviewed ? asArray(item.rankings) : [];
    const blocks = [];
    if (accreditation.length) blocks.push(`<h3>Accreditation and recognition</h3><ul class="library-text-list">${accreditation.map(value => `<li>${escapeHTML(typeof value === "string" ? value : value.name || value.title || "")}</li>`).join("")}</ul>`);
    if (approvals.length) blocks.push(`<h3>Official approvals and statutory sources</h3><div class="library-source-list">${approvals.map(source => `<a href="${escapeAttribute(source.url)}" target="_blank" rel="noopener"><span>${escapeHTML(source.label)}<small>Official or regulator source</small></span><i class="bi bi-box-arrow-up-right"></i></a>`).join("")}</div>`);
    if (rankings.length) blocks.push(`<h3>Official or government-recognized rankings</h3><ul class="library-text-list">${rankings.map(value => `<li>${escapeHTML(typeof value === "string" ? value : value.name || value.title || "")}</li>`).join("")}</ul>`);
    target.innerHTML = blocks.join("") || pendingEvidence("Accreditation, approvals and rankings are pending official institution, regulator, accreditation-body or government-source review.");
}

function renderPlacementDetails(item) {
    const target = document.getElementById("placementDetails");
    if (!target) return;
    const placementSource = isDeepOfficialReview(item)
        ? collectOfficialSources(item).find(source => /placement|career services|recruit/i.test(source.label))
        : null;
    if (!placementSource) {
        target.innerHTML = pendingEvidence("Placement reports, average package, highest package and recruiter names remain unpublished until a current institution-owned placement source is reviewed.");
        return;
    }

    const placement = item.placements || item.placementInformation || {};
    const facts = [
        ["Average package", placement.averagePackage || item.averagePackage],
        ["Highest package", placement.highestPackage || item.highestPackage]
    ].filter(([, value]) => value);
    const recruiters = asArray(placement.recruiters || item.recruiters);
    target.innerHTML = `
        ${facts.length ? `<div class="library-fact-grid">${facts.map(([label, value]) => factCard(label, value)).join("")}</div>` : ""}
        ${recruiters.length ? `<h3>Recruiters officially listed</h3><div class="library-chip-list">${recruiters.map(value => `<span>${escapeHTML(value)}</span>`).join("")}</div>` : ""}
        <div class="library-source-list"><a href="${escapeAttribute(placementSource.url)}" target="_blank" rel="noopener"><span>${escapeHTML(placementSource.label)}<small>Institution-owned placement source</small></span><i class="bi bi-box-arrow-up-right"></i></a></div>
    `;
}

function renderCampusDetails(item) {
    const target = document.getElementById("campusDetails");
    if (!target) return;
    if (!isDeepOfficialReview(item)) {
        target.innerHTML = pendingEvidence("Scholarships, hostel and facilities are pending review from current institution-owned pages.");
        return;
    }
    const scholarships = asArray(item.scholarships);
    const facilities = asArray(item.facilities);
    const hostels = asArray(item.hostels).concat(facilities.filter(value => /hostel|residen/i.test(String(value))));
    const otherFacilities = facilities.filter(value => !/hostel|residen/i.test(String(value)));
    const social = asArray(item.socialLinks).filter(link => safeEvidenceUrl(link?.url || link));
    const blocks = [];
    if (scholarships.length) blocks.push(`<h3>Scholarships</h3><ul class="library-text-list">${scholarships.map(value => `<li>${escapeHTML(typeof value === "string" ? value : value.name || "")}</li>`).join("")}</ul>`);
    if (hostels.length) blocks.push(`<h3>Hostel</h3><div class="library-chip-list">${uniqueSorted(hostels).map(value => `<span>${escapeHTML(value)}</span>`).join("")}</div>`);
    if (otherFacilities.length) blocks.push(`<h3>Facilities</h3><div class="library-chip-list">${uniqueSorted(otherFacilities).map(value => `<span>${escapeHTML(value)}</span>`).join("")}</div>`);
    if (social.length) blocks.push(`<h3>Official social links</h3><div class="library-source-list">${social.map(link => {
        const url = typeof link === "string" ? link : link.url;
        const label = typeof link === "string" ? "Official social profile" : link.name || link.platform || "Official social profile";
        return `<a href="${escapeAttribute(url)}" target="_blank" rel="noopener"><span>${escapeHTML(label)}<small>Institution-published social link</small></span><i class="bi bi-box-arrow-up-right"></i></a>`;
    }).join("")}</div>`);
    target.innerHTML = blocks.join("") || pendingEvidence("No scholarship, hostel, facility or official social-link claims were found in the reviewed source set.");
}

function renderContactDetails(item) {
    const target = document.getElementById("contactDetails");
    if (!target) return;
    const contact = isDeepOfficialReview(item) && item.contact && typeof item.contact === "object" ? item.contact : null;
    const facts = [
        ["Location", [item.city, item.state, item.country || "India"].filter(Boolean).join(", ")],
        ["Address", contact?.address],
        ["Phone", contact?.phone],
        ["Admissions phone", contact?.admissionsPhone],
        ["Email", contact?.email],
        ["Admissions email", contact?.admissionsEmail],
        ["Latitude / Longitude", item.latitude != null && item.longitude != null ? `${item.latitude}, ${item.longitude}` : ""]
    ].filter(([, value]) => value);
    target.innerHTML = facts.map(([label, value]) => factCard(label, value)).join("")
        + (!contact ? pendingEvidence("Official contact details are pending institution-owned contact-page review.") : "");
}

function renderVerificationCoverage(item) {
    const target = document.getElementById("verificationCoverage");
    if (!target) return;
    const reviewed = isDeepOfficialReview(item);
    const sources = collectOfficialSources(item);
    const programObjects = reviewed ? asArray(item.programs).filter(value => value && typeof value === "object") : [];
    const coverage = [
        ["Official website", reviewed && Boolean(sources.find(source => source.kind === "institution"))],
        ["Admissions", reviewed && Boolean(safeEvidenceUrl(item.admissionsWebsite))],
        ["Programmes", reviewed && asArray(item.programs).length > 0],
        ["Specializations", programObjects.some(program => asArray(program.specializations).length)],
        ["Eligibility", programObjects.some(program => program.eligibility)],
        ["Duration", programObjects.some(program => program.duration)],
        ["Entrance exams", reviewed && asArray(item.entranceExams).length > 0],
        ["Fees", reviewed && Boolean(safeEvidenceUrl(item.feeSource))],
        ["Scholarships", reviewed && asArray(item.scholarships).length > 0],
        ["Accreditation", reviewed && asArray(item.accreditation).length > 0],
        ["Approvals", reviewed && sources.some(source => /approval|recognition|statutory|mandatory|act/i.test(source.label))],
        ["Rankings", reviewed && asArray(item.rankings).length > 0],
        ["Placements", reviewed && sources.some(source => /placement|career services|recruit/i.test(source.label))],
        ["Hostel", reviewed && (asArray(item.hostels).length > 0 || asArray(item.facilities).some(value => /hostel|residen/i.test(String(value))))],
        ["Facilities", reviewed && asArray(item.facilities).length > 0],
        ["Contact", reviewed && Boolean(item.contact)],
        ["Coordinates", reviewed && item.latitude != null && item.longitude != null],
        ["Social links", reviewed && asArray(item.socialLinks).length > 0],
        ["Regulator verification", sources.some(source => /ugc|regulator|authority|council/i.test(`${source.label} ${source.url}`))]
    ];
    target.innerHTML = coverage.map(([label, available]) => `
        <div class="library-status-item ${available ? "verified" : ""}">
            <strong>${escapeHTML(label)}</strong>
            <span>${available ? "Official evidence attached" : "Official-source review pending"}</span>
        </div>
    `).join("");
}

function collectOfficialSources(item) {
    const sources = [];
    const seen = new Set();
    add(item.officialWebsite, item.officialWebsiteLabel || "Official homepage", "institution");
    add(item.admissionsWebsite, item.admissionsWebsiteLabel || "Official admissions page", "admissions");
    add(item.feeSource, "Official fee source", "fees");
    add(item.contact?.sourceUrl, "Official contact page", "contact");
    for (const source of asArray(item.officialLinks)) add(source?.url, source?.name || "Official institution page", classifySource(source?.name, source?.sourceType));
    for (const source of asArray(item.regulatorSources)) add(source?.url, source?.name || "Official regulator source", "regulator");
    add(item.sourceUrl, item.sourceLabel || "Reviewed source", /ugc|aishe|regulator/i.test(item.sourceLabel || "") ? "regulator" : "review");
    return sources;

    function add(value, label, kind) {
        const url = safeEvidenceUrl(value);
        if (!url || seen.has(url) || isAishePublicSource({ url, label, kind })) return;
        seen.add(url);
        sources.push({ url, label: String(label || "Official source"), kind });
    }
}

function isAishePublicSource(source) {
    const text = `${source?.url || ""} ${source?.label || ""} ${source?.kind || ""}`.toLowerCase();
    return text.includes("aishe") || text.includes("aishe.gov.in");
}

function classifySource(name, type) {
    const value = `${name || ""} ${type || ""}`.toLowerCase();
    if (/admission|application/.test(value)) return "admissions";
    if (/fee/.test(value)) return "fees";
    if (/program|course|academic|curricul/.test(value)) return "programmes";
    if (/placement|career|recruit/.test(value)) return "placements";
    if (/accredit|naac|nba/.test(value)) return "accreditation";
    if (/approval|recognition|statutory|mandatory|act|ordinance/.test(value)) return "approvals";
    if (/contact/.test(value)) return "contact";
    if (/scholar|financial aid/.test(value)) return "scholarships";
    if (/hostel|residen/.test(value)) return "hostel";
    if (/facility|library|campus/.test(value)) return "facilities";
    if (/ugc|aishe|regulator/.test(value)) return "regulator";
    return "official-page";
}

function formatSourceKind(kind) {
    return ({
        institution: "Primary institution source",
        admissions: "Institution admissions source",
        programmes: "Institution programme source",
        fees: "Institution fee source",
        placements: "Institution placement source",
        accreditation: "Official accreditation source",
        approvals: "Official approval or statutory source",
        contact: "Institution contact source",
        scholarships: "Institution scholarship source",
        hostel: "Institution hostel source",
        facilities: "Institution facility source",
        regulator: "Verification-only regulator source",
        review: "Reviewed official source",
        "official-page": "Institution-owned page"
    })[kind] || "Official source";
}

function safeEvidenceUrl(value) {
    const text = String(value || "").trim();
    if (!/^https?:\/\//i.test(text)) return "";
    try {
        const url = new URL(text);
        const host = url.hostname.toLowerCase().replace(/^www\./, "");
        if (SCHOLYN_BLOCKED_EVIDENCE_HOSTS.some(blocked => host === blocked || host.endsWith(`.${blocked}`))) return "";
        return url.href;
    } catch {
        return "";
    }
}

function isDeepOfficialReview(item) {
    return item?.reviewStatus === "official-source-enriched"
        && item?.officialWebsiteVerificationStatus === "verified"
        && /^\d{4}-\d{2}-\d{2}/.test(String(item?.lastVerifiedAt || ""));
}

function getInstitutionSummary(item) {
    if (isDeepOfficialReview(item) && item.summary) return item.summary;
    if (isDeepOfficialReview(item)) {
        return `${item.name} has a reviewed official-source profile. Use the linked institution pages for the current programme, admission and fee details shown below.`;
    }
    return `${item.name} is included as a source-limited institution record. Current programmes, admissions, fees, recognition and placements remain unpublished until official sources are reviewed.`;
}

function getProgramCount(item) {
    return isDeepOfficialReview(item) ? asArray(item.programs).length : 0;
}

function createUniversityLiveResults(input) {
    const existing = input.parentElement?.querySelector(".uni-live-results");
    if (existing) return existing;
    const element = document.createElement("div");
    element.className = "uni-live-results";
    element.hidden = true;
    input.parentElement?.appendChild(element);
    return element;
}

function renderUniversityLiveResults(input, target) {
    if (!target) return;
    const query = normalizeText(input.value);
    if (query.length < 2 || typeof universityState === "undefined") {
        target.hidden = true;
        return;
    }
    const matches = universityState.universities
        .filter(item => normalizeText(`${item.name} ${item.city} ${item.state}`).includes(query))
        .slice(0, 6);
    target.innerHTML = matches.map(item => `<a href="details.html?id=${encodeURIComponent(item.id)}">${escapeHTML(item.name)}<small>${escapeHTML([item.city, item.state].filter(Boolean).join(", "))}</small></a>`).join("");
    target.hidden = !matches.length;
}

function updateResultsSummary(count, query, state, type, stream) {
    const target = document.getElementById("resultsSummary");
    if (!target) return;
    const filters = [query, state, type, stream].filter(Boolean);
    target.textContent = `Showing ${formatNumber(count)} reviewed or source-limited canonical record${count === 1 ? "" : "s"}${filters.length ? ` for ${filters.join(" / ")}` : ""}. Search the full directory below for all 71,841 identities.`;
}

function renderActiveFilters(query, state, type, stream) {
    const target = document.getElementById("activeFilters");
    if (!target) return;
    target.innerHTML = [query, state, type, stream].filter(Boolean).map(value => `<span>${escapeHTML(value)}</span>`).join("");
}

function updateLoadMoreButton() {
    const button = document.getElementById("loadMoreUniversities");
    if (!button || typeof universityState === "undefined") return;
    button.hidden = universityState.visibleLimit >= universityState.filtered.length;
    if (!button.hidden) button.textContent = `Load more (${formatNumber(universityState.filtered.length - universityState.visibleLimit)} remaining)`;
}

function updateUniversityUrl(query, state, type, stream) {
    const params = new URLSearchParams();
    if (query) params.set("search", query);
    if (state) params.set("state", state);
    if (type) params.set("type", type);
    if (stream) params.set("stream", stream);
    const suffix = params.toString();
    history.replaceState(null, "", `${window.location.pathname}${suffix ? `?${suffix}` : ""}`);
}

function showDirectoryError(message) {
    const grid = document.getElementById("universityGrid");
    const hero = document.getElementById("detailHero");
    const markup = `<div class="uni-empty"><i class="bi bi-exclamation-triangle"></i><h3>College Library unavailable</h3><p>${escapeHTML(message)}</p></div>`;
    if (grid) grid.innerHTML = markup;
    if (hero) hero.innerHTML = markup;
}

function setText(id, value) {
    const element = document.getElementById(id);
    if (element) element.textContent = formatNumber(value);
}

function setValue(id, value) {
    const element = document.getElementById(id);
    if (element) element.value = value || "";
}

function getValue(id) {
    return document.getElementById(id)?.value || "";
}

function normalizeText(value) {
    return String(value || "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}

function uniqueSorted(values) {
    return [...new Set(asArray(values).flat().filter(Boolean).map(value => String(value).trim()).filter(Boolean))]
        .sort((first, second) => first.localeCompare(second, "en"));
}

function asArray(value) {
    return Array.isArray(value) ? value.filter(Boolean) : value ? [value] : [];
}

function pendingEvidence(message) {
    return `<div class="library-pending"><i class="bi bi-shield-exclamation"></i> ${escapeHTML(message)}</div>`;
}

function factCard(label, value) {
    return `<div class="library-fact"><strong>${escapeHTML(label)}</strong><span>${escapeHTML(value)}</span></div>`;
}

function formatVerifiedDate(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? "Official-source review pending"
        : new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

function formatNumber(value) {
    return new Intl.NumberFormat("en-IN").format(Number(value || 0));
}

function escapeHTML(value) {
    return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

function escapeAttribute(value) {
    return escapeHTML(value || "#").replace(/`/g, "&#096;");
}

Object.assign(window, {
    initializeUniversityDetail,
    renderDetailHero,
    renderPrograms,
    renderAdmissionSteps,
    renderAdmissionProfile,
    renderFeeStructure,
    renderEntranceExams,
    renderQuickFacts,
    renderStudentNotes,
    renderOfficialSources,
    renderRecognitionDetails,
    renderPlacementDetails,
    renderCampusDetails,
    renderContactDetails,
    renderVerificationCoverage,
    getInstitutionSummary,
    getProgramCount,
    isDeepOfficialReview,
    createUniversityLiveResults,
    renderUniversityLiveResults,
    updateResultsSummary,
    renderActiveFilters,
    updateLoadMoreButton,
    updateUniversityUrl,
    showDirectoryError,
    setText,
    setValue,
    getValue,
    normalizeText,
    uniqueSorted,
    escapeHTML,
    escapeAttribute
});

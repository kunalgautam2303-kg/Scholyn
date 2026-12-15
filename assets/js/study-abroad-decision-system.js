/* Scholyn Study Abroad Decision System */
"use strict";

const decisionDataRoot = document.currentScript?.src
  ? new URL("../../data/", document.currentScript.src).href
  : "/data/";

const SA_DECISION_DATA_URL = decisionDataRoot + "study-abroad-decision-system.json";
const SA_SHORTLIST_KEY = "scholynStudyAbroadShortlist.v1";
const SA_APPLICATION_KEY = "scholynStudyAbroadApplications.v1";

document.addEventListener("DOMContentLoaded", initializeStudyAbroadDecisionSystem);

async function initializeStudyAbroadDecisionSystem() {
  const root = document.getElementById("studyAbroadApp");
  if (!root) return;

  const base = await waitForStudyAbroadData();
  const decision = await fetchJson(SA_DECISION_DATA_URL, { programmeFamilies: [], scholarshipRoutes: [], plannerStages: [] });
  if (!base) return;

  enhanceStudyAbroadNavigation();
  const mode = document.body.dataset.studyAbroadPage || "home";
  const renderers = {
    home: renderDecisionHome,
    courses: renderDecisionCourses,
    universities: renderDecisionUniversities,
    scholarships: renderDecisionScholarships,
    cost: renderDecisionCost,
    compare: renderDecisionCountryCompare,
    universityCompare: renderDecisionUniversityCompare,
    eligibility: renderDecisionReadiness,
    planner: renderDecisionPlanner
  };

  if (renderers[mode]) renderers[mode](root, base, decision);
}

async function waitForStudyAbroadData() {
  for (let attempt = 0; attempt < 160; attempt += 1) {
    try {
      if (typeof studyAbroadData !== "undefined" && studyAbroadData?.countries?.length) return studyAbroadData;
    } catch {}
    await sleep(50);
  }
  return fetchJson(decisionDataRoot + "study-abroad.json", null);
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function fetchJson(url, fallback) {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
    return await response.json();
  } catch (error) {
    console.error(`Unable to load ${url}`, error);
    return fallback;
  }
}

function enhanceStudyAbroadNavigation() {
  const nav = document.querySelector(".sa-links");
  if (!nav) return;
  nav.innerHTML = `
    <a href="/study-abroad/">Overview</a>
    <a href="/study-abroad/countries/">Countries</a>
    <a href="/study-abroad/courses/">Programmes</a>
    <a href="/study-abroad/universities/">Universities</a>
    <a href="/study-abroad/scholarships/">Scholarships</a>
    <a href="/study-abroad/country-comparison/">Compare</a>
    <a href="/study-abroad/eligibility-checker/">Readiness</a>
    <a href="/study-abroad/cost-calculator/">Cost</a>
    <a href="/study-abroad/application-planner/">Apply</a>
  `;
  const path = window.location.pathname.replace(/index\.html$/, "");
  [...nav.querySelectorAll("a")].forEach(link => {
    if (link.getAttribute("href") === path || (path === "/study-abroad/" && link.getAttribute("href") === "/study-abroad/")) {
      link.classList.add("active");
    }
  });
}

function renderDecisionHome(root, base, decision) {
  const shortlist = loadShortlist();
  root.innerHTML = `
    ${decisionHero(
      "Study Abroad Decision System",
      "Move from browsing to an evidence-backed study-abroad plan.",
      "Search countries, universities, programme families, scholarships, exams and visa routes together. Then shortlist, compare, test readiness, model affordability and build your application timeline.",
      [
        "Official-source-first discovery",
        "Programme and university shortlisting",
        "Readiness instead of admission prediction",
        "Affordability and application planning"
      ],
      true
    )}
    ${decisionSearchSection()}
    ${decisionActionsSection()}
    ${shortlistSummarySection(shortlist)}
    <section class="sa-section"><div class="sa-shell">
      <div class="sa-section-head"><div><span class="sa-kicker">Programme depth</span><h2>${decision.programmeFamilies.length} programme families ready for discovery</h2><p>Use broad programme families to find direction, then verify exact programme requirements, fees, intakes and deadlines on official university records.</p></div><a class="sa-ghost" href="/study-abroad/courses/">Explore programmes</a></div>
      <div class="sa-grid">${decision.programmeFamilies.slice(0, 12).map(programmeFamilyCard).join("")}</div>
    </div></section>
    <section class="sa-section"><div class="sa-shell">
      <div class="sa-section-head"><div><span class="sa-kicker">Priority destinations</span><h2>12 country profiles remain the verified foundation</h2><p>Country guidance continues to hold visa, work, education-system, cost and official-source boundaries. Use the decision tools only as a planning layer on top.</p></div></div>
      <div class="sa-grid">${base.countries.map(countryDecisionCard).join("")}</div>
    </div></section>
  `;
  bindFederatedSearch(root, base, decision);
  bindSaveButtons(root);
}

function decisionSearchSection() {
  return `
    <section class="sa-section"><div class="sa-shell">
      <div class="sa-section-head"><div><span class="sa-kicker">Federated search</span><h2>Search the whole Study Abroad Library</h2><p>Search once across countries, universities, programmes, scholarships, exams and visa routes.</p></div></div>
      <div class="sa-search sa-decision-search">
        <i class="bi bi-search"></i>
        <input id="saDecisionSearch" type="search" autocomplete="off" placeholder="Try: data science Canada, design Italy, MBA scholarship, IELTS, Germany visa">
        <button id="saDecisionSearchBtn" class="sa-button" type="button">Search</button>
      </div>
      <div id="saDecisionSearchResults" class="sa-decision-results" aria-live="polite"></div>
    </div></section>
  `;
}

function decisionActionsSection() {
  const cards = [
    ["Programmes", "Find programme families by level, country direction and common evidence requirements.", "/study-abroad/courses/", "bi-journal-bookmark"],
    ["Universities", "Shortlist official university routes and compare programme/fee evidence status.", "/study-abroad/universities/", "bi-buildings"],
    ["Scholarship Matcher", "Filter source-backed scholarship discovery routes by country and study level.", "/study-abroad/scholarships/", "bi-mortarboard"],
    ["Readiness", "Check academic, prerequisite, English, budget, document, timing and visa readiness separately.", "/study-abroad/eligibility-checker/", "bi-clipboard2-check"],
    ["Advanced Cost", "Model tuition, fees, deposits, living costs, insurance, travel, contingency and inflation.", "/study-abroad/cost-calculator/", "bi-calculator"],
    ["Application Planner", "Build a backward intake plan and track applications through offers and visa.", "/study-abroad/application-planner/", "bi-calendar2-check"]
  ];
  return `
    <section class="sa-section"><div class="sa-shell">
      <div class="sa-section-head"><div><span class="sa-kicker">Decision tools</span><h2>One connected planning flow</h2></div></div>
      <div class="sa-grid sa-grid-2">${cards.map(([title, body, href, icon]) => `
        <article class="sa-card"><i class="bi ${icon} sa-decision-icon"></i><h3>${escapeHTML(title)}</h3><p>${escapeHTML(body)}</p><a class="sa-button" href="${href}">Open</a></article>
      `).join("")}</div>
    </div></section>
  `;
}

function renderDecisionCourses(root, base, decision) {
  root.innerHTML = `
    ${decisionHero(
      "Programme Finder",
      "Choose a field first, then verify exact programmes.",
      "Browse 34 programme families, filter by study level and country direction, and connect each family to official programme-fee evidence already verified in Scholyn.",
      ["Field and level", "Country direction", "Evidence requirements", "Verified programme examples"]
    )}
    <section class="sa-section"><div class="sa-shell">
      <div class="sa-filter-bar">
        <input id="decisionCourseSearch" type="search" placeholder="Search AI, design, law, psychology, public health...">
        <select id="decisionCourseLevel"><option value="">All study levels</option>${unique(decision.programmeFamilies.flatMap(item => item.levels)).sort().map(optionTag).join("")}</select>
        <select id="decisionCourseCountry"><option value="">All country directions</option>${base.countries.map(country => `<option value="${attr(country.id)}">${escapeHTML(country.name)}</option>`).join("")}</select>
        <select id="decisionCourseIntake"><option value="">All country-level intakes</option>${unique(base.countries.flatMap(country => country.intakes.map(intake => intake.name))).sort().map(optionTag).join("")}</select>
      </div>
      <div class="sa-alert">The intake filter is a country-level planning signal. Exact programme intake and deadline must still be verified on the university programme page.</div>
      <div id="decisionCourseMeta" class="sa-result-meta"></div>
      <div id="decisionCourseResults" class="sa-grid"></div>
    </div></section>
    ${verifiedProgrammeEvidenceSection(base)}
  `;

  const search = root.querySelector("#decisionCourseSearch");
  const level = root.querySelector("#decisionCourseLevel");
  const country = root.querySelector("#decisionCourseCountry");
  const intake = root.querySelector("#decisionCourseIntake");
  const results = root.querySelector("#decisionCourseResults");
  const meta = root.querySelector("#decisionCourseMeta");

  const params = new URLSearchParams(window.location.search);
  if (params.get("search")) search.value = params.get("search");
  if (params.get("country")) country.value = params.get("country");

  const render = () => {
    const q = search.value.trim().toLowerCase();
    const selectedLevel = level.value;
    const selectedCountry = country.value;
    const selectedIntake = intake.value;
    const filtered = decision.programmeFamilies.filter(family => {
      const text = normalizeSearch([family.title, family.keywords, family.requirements, family.levels]);
      const levelOk = !selectedLevel || family.levels.includes(selectedLevel);
      const countryObj = selectedCountry ? base.countries.find(item => item.id === selectedCountry) : null;
      const countryOk = !selectedCountry || programmeCountrySignal(family, countryObj, base);
      const intakeOk = !selectedIntake || (!selectedCountry
        ? base.countries.some(item => item.intakes.some(row => row.name === selectedIntake) && programmeCountrySignal(family, item, base))
        : countryObj?.intakes.some(row => row.name === selectedIntake));
      return text.includes(q) && levelOk && countryOk && intakeOk;
    });
    meta.textContent = `${filtered.length} programme families match`;
    results.innerHTML = filtered.length ? filtered.map(programmeFamilyCard).join("") : `<div class="sa-empty">No programme family matches these filters.</div>`;
    bindSaveButtons(results);
  };

  [search, level, country, intake].forEach(element => {
    element.addEventListener("input", render);
    element.addEventListener("change", render);
  });
  render();
}

function programmeCountrySignal(family, country, base) {
  if (!country) return true;
  const legacy = (base.programPathways || []).find(item =>
    normalizeSearch([item.title]).includes(family.id.replaceAll("-", " ")) ||
    normalizeSearch([family.title]).includes(normalizeSearch([item.title]).replace(" abroad", ""))
  );
  if (legacy?.countryIds?.length) return legacy.countryIds.includes(country.id);
  const haystack = normalizeSearch([country.popularFields, family.title, family.keywords]);
  return family.keywords.some(keyword => haystack.includes(String(keyword).toLowerCase())) ||
    country.popularFields.some(field => normalizeSearch([family.title, family.keywords]).includes(String(field).toLowerCase()));
}

function verifiedProgrammeEvidenceSection(base) {
  const records = base.officialProgrammeFeeRecords || [];
  return `
    <section class="sa-section"><div class="sa-shell">
      <div class="sa-section-head"><div><span class="sa-kicker">Verified programme evidence</span><h2>${records.length} exact programme-fee records</h2><p>These records contain official programme and fee evidence. They are examples, not complete coverage of every university route.</p></div></div>
      <div class="sa-grid">${records.slice(0, 12).map(record => {
        const university = base.universities.find(item => item.id === record.universityId);
        const country = base.countries.find(item => item.id === record.countryId);
        return `<article class="sa-card">
          <span class="sa-tag sa-green">${escapeHTML(country?.name || record.countryId)}</span>
          <h3>${escapeHTML(record.programmeName)}</h3>
          <p><strong>${escapeHTML(university?.name || record.universityId)}</strong></p>
          <p>${escapeHTML(record.studyLevel)} · ${escapeHTML(record.duration)}</p>
          <p class="sa-note">${escapeHTML(record.tuition?.amountText || "Official fee evidence available")}</p>
          <div class="sa-evidence-row"><span>Verified</span><strong>${escapeHTML(record.lastVerified || base.lastVerified || "Check source")}</strong></div>
          ${saveButton("programme", record.id, record.programmeName, university?.name || "", `/study-abroad/courses/#${attr(record.id)}`)}
        </article>`;
      }).join("")}</div>
    </div></section>
  `;
}

function renderDecisionUniversities(root, base) {
  const degreeOptions = unique(base.universities.flatMap(item => item.popularDegreeCategories || [])).sort();
  const levelOptions = unique(base.universities.flatMap(item => item.applicationLevels || [])).sort();
  root.innerHTML = `
    ${decisionHero(
      "University Shortlist",
      "Shortlist universities by programme direction and evidence quality.",
      `Browse ${base.universities.length} official application routes across 12 destinations. The shortlist shows whether programme and fee evidence is already verified instead of hiding source gaps.`,
      ["Country and city", "Degree category", "Study level", "Programme/fee evidence"]
    )}
    <section class="sa-section"><div class="sa-shell">
      <div class="sa-filter-bar">
        <input id="decisionUniversitySearch" type="search" placeholder="Search university, city or degree">
        <select id="decisionUniversityCountry"><option value="">All countries</option>${base.countries.map(country => `<option value="${attr(country.id)}">${escapeHTML(country.name)}</option>`).join("")}</select>
        <select id="decisionUniversityDegree"><option value="">All degree categories</option>${degreeOptions.map(optionTag).join("")}</select>
        <select id="decisionUniversityLevel"><option value="">All study levels</option>${levelOptions.map(optionTag).join("")}</select>
      </div>
      <div class="sa-shortlist-toolbar">
        <span id="decisionUniversityMeta"></span>
        <a class="sa-ghost" href="/study-abroad/university-comparison/">Compare shortlisted universities</a>
      </div>
      <div id="decisionUniversityResults" class="sa-grid"></div>
    </div></section>
    ${shortlistSummarySection(loadShortlist())}
  `;

  const elements = {
    search: root.querySelector("#decisionUniversitySearch"),
    country: root.querySelector("#decisionUniversityCountry"),
    degree: root.querySelector("#decisionUniversityDegree"),
    level: root.querySelector("#decisionUniversityLevel"),
    meta: root.querySelector("#decisionUniversityMeta"),
    results: root.querySelector("#decisionUniversityResults")
  };
  const params = new URLSearchParams(window.location.search);
  if (params.get("search")) elements.search.value = params.get("search");
  if (params.get("country")) elements.country.value = params.get("country");
  if (params.get("degree")) elements.degree.value = params.get("degree");

  const render = () => {
    const q = elements.search.value.trim().toLowerCase();
    const filtered = base.universities.filter(university => {
      const country = base.countries.find(item => item.id === university.countryId);
      const text = normalizeSearch([university.officialName, university.city, country?.name, university.popularDegreeCategories, university.applicationLevels]);
      return text.includes(q)
        && (!elements.country.value || university.countryId === elements.country.value)
        && (!elements.degree.value || (university.popularDegreeCategories || []).includes(elements.degree.value))
        && (!elements.level.value || (university.applicationLevels || []).includes(elements.level.value));
    });
    elements.meta.textContent = `${filtered.length} official university routes`;
    elements.results.innerHTML = filtered.length ? filtered.map(universityDecisionCard.bind(null, base)).join("") : `<div class="sa-empty">No university route matches these filters.</div>`;
    bindSaveButtons(elements.results);
  };
  [elements.search, elements.country, elements.degree, elements.level].forEach(element => {
    element.addEventListener("input", render);
    element.addEventListener("change", render);
  });
  render();
}

function universityDecisionCard(base, university) {
  const country = base.countries.find(item => item.id === university.countryId);
  const highlights = (base.officialProgrammeFeeRecords || []).filter(record => record.universityId === university.id);
  const evidenceStatus = highlights.length ? `${highlights.length} verified programme-fee record${highlights.length === 1 ? "" : "s"}` : "Programme/fee enrichment pending";
  return `
    <article class="sa-card">
      <span class="sa-tag sa-blue">${escapeHTML(country?.name || university.countryId)}</span>
      <h3>${escapeHTML(university.officialName)}</h3>
      <p>${escapeHTML(university.city || "City varies")} · ${(university.applicationLevels || []).map(escapeHTML).join(", ")}</p>
      <div class="sa-chip-row">${(university.popularDegreeCategories || []).slice(0,5).map(value => `<span class="sa-chip">${escapeHTML(value)}</span>`).join("")}</div>
      <div class="sa-evidence-grid">
        <span>Programme evidence</span><strong>${escapeHTML(university.officialProgramSourceStatus || "Official route")}</strong>
        <span>Fee evidence</span><strong>${escapeHTML(university.officialFeeSourceStatus || "Source-limited")}</strong>
        <span>Verified highlights</span><strong>${escapeHTML(evidenceStatus)}</strong>
      </div>
      <p class="sa-note">${escapeHTML(university.indiaApplicantBoundary || university.sourceLimitedNotice || "Indian applicants must verify exact programme requirements officially.")}</p>
      <div class="sa-card-actions">
        <a class="sa-ghost" href="${attr(university.internationalAdmissionsUrl || university.officialWebsite)}" target="_blank" rel="noopener">Official admissions</a>
        ${saveButton("university", university.id, university.officialName, `${country?.name || ""} · ${university.city || ""}`, decisionUniversityUrl(university))}
      </div>
    </article>
  `;
}

function renderDecisionScholarships(root, base, decision) {
  const routes = mergeScholarshipRoutes(base, decision);
  root.innerHTML = `
    ${decisionHero(
      "Scholarship Matcher",
      "Find source-backed funding routes without implying an award.",
      "Filter scholarship discovery routes by destination and study level. Exact award amount, Indian eligibility, deadline and application status remain official-provider fields.",
      ["Country", "Study level", "Funding route", "Official source"]
    )}
    <section class="sa-section"><div class="sa-shell">
      <div class="sa-filter-bar">
        <input id="decisionScholarshipSearch" type="search" placeholder="Search scholarship, provider or country">
        <select id="decisionScholarshipCountry" aria-label="Scholarship country"><option value="">All countries</option>${base.countries.map(country => `<option value="${attr(country.id)}">${escapeHTML(country.name)}</option>`).join("")}</select>
        <select id="decisionScholarshipLevel" aria-label="Scholarship study level"><option value="">All levels</option>${unique(routes.flatMap(item => item.levels || item.level || [])).sort().map(optionTag).join("")}</select>
      </div>
      <div class="sa-alert">A match means the route is relevant to your destination/level—not that you qualify or will receive funding. Open the official provider before using any scholarship in your budget.</div>
      <div id="decisionScholarshipMeta" class="sa-result-meta"></div>
      <div id="decisionScholarshipResults" class="sa-grid"></div>
    </div></section>
  `;

  const search = root.querySelector("#decisionScholarshipSearch");
  const country = root.querySelector("#decisionScholarshipCountry");
  const level = root.querySelector("#decisionScholarshipLevel");
  const results = root.querySelector("#decisionScholarshipResults");
  const meta = root.querySelector("#decisionScholarshipMeta");
  const render = () => {
    const q = search.value.trim().toLowerCase();
    const filtered = routes.filter(route => normalizeSearch([route.name, route.provider, route.type, countryName(base, route.countryId), route.levels || route.level]).includes(q)
      && (!country.value || route.countryId === country.value || (route.countryIds || []).includes(country.value))
      && (!level.value || (route.levels || route.level || []).includes(level.value)));
    meta.textContent = `${filtered.length} source-backed funding routes`;
    results.innerHTML = filtered.map(route => scholarshipDecisionCard(base, route)).join("") || `<div class="sa-empty">No scholarship route matches these filters.</div>`;
    bindSaveButtons(results);
  };
  [search, country, level].forEach(element => {
    element.addEventListener("input", render);
    element.addEventListener("change", render);
  });
  render();
}

function mergeScholarshipRoutes(base, decision) {
  const legacy = (base.scholarships || []).map(item => ({
    id: item.id,
    name: item.name,
    provider: item.provider,
    countryId: item.countryIds?.[0] || "",
    countryIds: item.countryIds || [],
    levels: item.level || [],
    type: item.fundingType,
    officialSourceId: item.officialSourceId,
    indiaBoundary: item.studentEligibility,
    sourceLimitedNotice: item.sourceLimitedNotice
  }));
  const map = new Map();
  [...legacy, ...(decision.scholarshipRoutes || [])].forEach(item => map.set(item.id, item));
  return [...map.values()];
}

function scholarshipDecisionCard(base, route) {
  const source = (base.sources || []).find(item => item.id === route.officialSourceId);
  const country = route.countryId ? countryName(base, route.countryId) : (route.countryIds || []).map(id => countryName(base, id)).join(", ");
  return `<article class="sa-card">
    <span class="sa-tag sa-green">${escapeHTML(country || "International")}</span>
    <h3>${escapeHTML(route.name)}</h3>
    <p><strong>${escapeHTML(route.provider || route.type || "Official discovery route")}</strong></p>
    <p>${escapeHTML((route.levels || route.level || []).join(", "))}</p>
    <p class="sa-note">${escapeHTML(route.indiaBoundary || route.sourceLimitedNotice || "Verify Indian eligibility on the official provider page.")}</p>
    <div class="sa-card-actions">
      ${source?.url ? `<a class="sa-ghost" href="${attr(source.url)}" target="_blank" rel="noopener">Official source</a>` : ""}
      ${saveButton("scholarship", route.id, route.name, country, "/study-abroad/scholarships/")}
    </div>
  </article>`;
}

function renderDecisionReadiness(root, base, decision) {
  root.innerHTML = `
    ${decisionHero(
      "Study Abroad Readiness",
      "Assess readiness dimensions—not admission probability.",
      "Scholyn no longer assigns generic country-strength labels from marks and budget. This assessment separates academics, prerequisites, English, tests, budget, documents, timing and visa readiness.",
      ["No admission prediction", "Transparent dimensions", "Country planning baselines", "Programme verification required"]
    )}
    <section class="sa-section"><div class="sa-shell">
      <div class="sa-tool">
        <h2>Your planning profile</h2>
        <div class="sa-tool-grid">
          <label>Target study level<select id="readyLevel">${["Bachelor's","Master's","MBA","PhD"].map(optionTag).join("")}</select></label>
          <label>Programme family<select id="readyProgramme">${decision.programmeFamilies.map(item => `<option value="${attr(item.id)}">${escapeHTML(item.title)}</option>`).join("")}</select></label>
          <label>Academic marks / percentage<input id="readyMarks" type="number" min="0" max="100" value="75"></label>
          <label>Annual family budget in INR<input id="readyBudget" type="number" min="0" step="50000" value="2500000"></label>
          <label>English readiness<select id="readyEnglish"><option value="done">Test done / official waiver evidence</option><option value="planned">Test planned</option><option value="not-started">Not started</option></select></label>
          <label>Prerequisites<select id="readyPrereq"><option value="checked">Checked against programme</option><option value="partial">Partially checked</option><option value="unknown">Not checked</option></select></label>
          <label>Other test / portfolio<select id="readyTests"><option value="not-needed">Not required based on official programme</option><option value="ready">Ready / booked</option><option value="unknown">Requirement not checked</option></select></label>
          <label>Application documents ready<input id="readyDocs" type="number" min="0" max="14" value="8"></label>
          <label>Target intake<select id="readyIntake">${unique(base.countries.flatMap(country => country.intakes.map(row => row.name))).sort().map(optionTag).join("")}</select></label>
          <label>Target year<input id="readyYear" type="number" min="2026" max="2035" value="2027"></label>
        </div>
        <button id="runReadiness" class="sa-button" type="button">Assess readiness</button>
        <div id="readinessResult" class="sa-tool-result" hidden></div>
      </div>
    </div></section>
  `;

  root.querySelector("#runReadiness").addEventListener("click", () => {
    const profile = {
      level: value("readyLevel"),
      family: decision.programmeFamilies.find(item => item.id === value("readyProgramme")),
      marks: number("readyMarks"),
      budget: number("readyBudget"),
      english: value("readyEnglish"),
      prereq: value("readyPrereq"),
      tests: value("readyTests"),
      docs: number("readyDocs"),
      intake: value("readyIntake"),
      year: number("readyYear")
    };
    const result = root.querySelector("#readinessResult");
    result.hidden = false;
    result.innerHTML = readinessOutput(base, profile);
  });
}

function readinessOutput(base, profile) {
  const countryRows = base.countries.map(country => {
    const annual = (country.planningDefaults?.annualTuitionInr || 0) + 12 * (country.planningDefaults?.monthlyLivingInr || 0);
    const academic = profile.marks >= 75 ? "Ready to research" : profile.marks >= 60 ? "Programme-specific review" : "Academic gap risk";
    const prerequisites = profile.prereq === "checked" ? "Checked" : profile.prereq === "partial" ? "Incomplete" : "Must verify";
    const english = profile.english === "done" ? "Evidence ready" : profile.english === "planned" ? "In progress" : "Not started";
    const tests = profile.tests === "unknown" ? "Requirement unknown" : profile.tests === "ready" ? "Ready / booked" : "Officially not needed";
    const budget = profile.budget >= annual ? "Within planning baseline" : profile.budget >= annual * 0.75 ? "Funding gap to solve" : "Material funding gap";
    const documents = profile.docs >= 12 ? "Near complete" : profile.docs >= 8 ? "In progress" : "Early stage";
    const supportsIntake = country.intakes.some(row => row.name === profile.intake);
    const timing = supportsIntake ? "Country-level intake exists" : "Intake not typical / verify";
    const visa = "Admission + official funds evidence required";
    const checks = [academic, prerequisites, english, tests, budget, documents, timing, visa];
    const readyCount = checks.filter(item => /Ready|Checked|Within|Near complete|exists|not needed/i.test(item)).length;
    return { country, annual, checks, readyCount };
  }).sort((a,b) => b.readyCount - a.readyCount);

  return `
    <div class="sa-alert">This is a readiness assessment, not an admission, scholarship or visa prediction. Exact programmes decide eligibility from official requirements.</div>
    <div class="sa-readiness-summary"><strong>Programme direction:</strong> ${escapeHTML(profile.family?.title || "")} · ${escapeHTML(profile.level)} · target ${escapeHTML(profile.intake)} ${profile.year}</div>
    <div class="sa-readiness-list">${countryRows.map(row => `
      <article class="sa-readiness-card">
        <div><span class="sa-tag sa-blue">${escapeHTML(row.country.name)}</span><h3>${row.readyCount}/8 planning dimensions currently stronger</h3><p>Annual planning baseline: ${formatInr(row.annual)} before scholarship assumptions.</p></div>
        <dl class="sa-evidence-grid">
          ${["Academic","Prerequisites","English","Tests/portfolio","Budget","Documents","Timing","Visa"].map((label,index) => `<span>${label}</span><strong>${escapeHTML(row.checks[index])}</strong>`).join("")}
        </dl>
        <a class="sa-ghost" href="/study-abroad/countries/${attr(row.country.id)}/">Open country evidence</a>
      </article>
    `).join("")}</div>
  `;
}

function renderDecisionCost(root, base) {
  root.innerHTML = `
    ${decisionHero(
      "Advanced Affordability Calculator",
      "Model the full cost—not tuition alone.",
      "Estimate tuition, mandatory fees, deposits, living costs, health cover, visa, travel, materials, contingency and inflation. Replace planning defaults with official programme and government figures before decisions.",
      ["First-year cost", "Full-degree cost", "Funding gap", "Inflation and contingency"]
    )}
    <section class="sa-section"><div class="sa-shell">
      <div class="sa-tool">
        <div class="sa-tool-grid">
          <label>Country<select id="costCountryV2">${base.countries.map(country => `<option value="${attr(country.id)}">${escapeHTML(country.name)}</option>`).join("")}</select></label>
          <label>Duration (years)<input id="costDurationV2" type="number" min="1" max="8" step="0.5" value="2"></label>
          <label>Annual tuition INR<input id="costTuitionV2" type="number" min="0"></label>
          <label>Annual scholarship INR<input id="costScholarshipV2" type="number" min="0" value="0"></label>
          <label>Mandatory annual university fees INR<input id="costMandatoryV2" type="number" min="0" value="100000"></label>
          <label>Application + admission deposit INR<input id="costDepositV2" type="number" min="0" value="150000"></label>
          <label>Monthly living cost INR<input id="costLivingV2" type="number" min="0"></label>
          <label>Health cover / surcharge INR<input id="costHealthV2" type="number" min="0" value="150000"></label>
          <label>Visa / biometrics INR<input id="costVisaV2" type="number" min="0" value="100000"></label>
          <label>Travel + arrival setup INR<input id="costTravelV2" type="number" min="0" value="150000"></label>
          <label>Books / laptop / materials INR<input id="costBooksV2" type="number" min="0" value="100000"></label>
          <label>Annual inflation %<input id="costInflationV2" type="number" min="0" max="20" step="0.5" value="5"></label>
          <label>Contingency %<input id="costContingencyV2" type="number" min="0" max="30" step="1" value="10"></label>
          <label>Available family funds INR<input id="costFundsV2" type="number" min="0" value="3000000"></label>
        </div>
        <button id="calculateCostV2" class="sa-button" type="button">Calculate affordability</button>
        <div id="costResultV2" class="sa-tool-result" hidden></div>
      </div>
    </div></section>
  `;
  const country = root.querySelector("#costCountryV2");
  const fill = () => {
    const record = base.countries.find(item => item.id === country.value);
    root.querySelector("#costTuitionV2").value = record?.planningDefaults?.annualTuitionInr || "";
    root.querySelector("#costLivingV2").value = record?.planningDefaults?.monthlyLivingInr || "";
    root.querySelector("#costVisaV2").value = Math.round((record?.planningDefaults?.visaInsuranceTravelInr || 300000) * 0.3);
    root.querySelector("#costTravelV2").value = Math.round((record?.planningDefaults?.visaInsuranceTravelInr || 300000) * 0.35);
    root.querySelector("#costHealthV2").value = Math.round((record?.planningDefaults?.visaInsuranceTravelInr || 300000) * 0.35);
  };
  country.addEventListener("change", fill);
  fill();

  root.querySelector("#calculateCostV2").addEventListener("click", () => {
    const duration = Math.max(1, number("costDurationV2") || 1);
    const inflation = Math.max(0, number("costInflationV2")) / 100;
    const tuition = number("costTuitionV2");
    const scholarship = number("costScholarshipV2");
    const mandatory = number("costMandatoryV2");
    const deposit = number("costDepositV2");
    const livingAnnual = number("costLivingV2") * 12;
    const health = number("costHealthV2");
    const visa = number("costVisaV2");
    const travel = number("costTravelV2");
    const books = number("costBooksV2");
    const contingencyRate = Math.max(0, number("costContingencyV2")) / 100;
    const funds = number("costFundsV2");

    const years = Math.ceil(duration);
    let tuitionTotal = 0;
    let mandatoryTotal = 0;
    let livingTotal = 0;
    let healthTotal = 0;
    let booksTotal = 0;
    for (let year = 0; year < years; year += 1) {
      const factor = Math.pow(1 + inflation, year);
      tuitionTotal += Math.max(0, tuition - scholarship) * factor;
      mandatoryTotal += mandatory * factor;
      livingTotal += livingAnnual * factor;
      healthTotal += health * factor;
      booksTotal += books * factor;
    }
    const core = tuitionTotal + mandatoryTotal + livingTotal + healthTotal + booksTotal + deposit + visa + travel;
    const contingency = core * contingencyRate;
    const total = core + contingency;
    const firstYearCore = Math.max(0, tuition - scholarship) + mandatory + livingAnnual + health + books + deposit + visa + travel;
    const firstYear = firstYearCore * (1 + contingencyRate);
    const gap = Math.max(0, total - funds);
    const result = root.querySelector("#costResultV2");
    result.hidden = false;
    result.innerHTML = `
      <div class="sa-cost-summary">
        <div><span>Estimated first year</span><strong>${formatInr(firstYear)}</strong></div>
        <div><span>Estimated full degree</span><strong>${formatInr(total)}</strong></div>
        <div><span>Available family funds</span><strong>${formatInr(funds)}</strong></div>
        <div><span>Indicative funding gap</span><strong>${formatInr(gap)}</strong></div>
      </div>
      <dl class="sa-evidence-grid">
        <span>Net tuition with inflation</span><strong>${formatInr(tuitionTotal)}</strong>
        <span>Mandatory university fees</span><strong>${formatInr(mandatoryTotal)}</strong>
        <span>Living cost</span><strong>${formatInr(livingTotal)}</strong>
        <span>Health cover</span><strong>${formatInr(healthTotal)}</strong>
        <span>Books/materials</span><strong>${formatInr(booksTotal)}</strong>
        <span>Application/deposit + visa + travel</span><strong>${formatInr(deposit + visa + travel)}</strong>
        <span>Contingency</span><strong>${formatInr(contingency)}</strong>
      </dl>
      <div class="sa-alert">Planning estimate only. Verify exact tuition, mandatory charges, scholarship renewal, proof-of-funds, visa fees and insurance on official sources before applying or borrowing.</div>
    `;
  });
}

function renderDecisionCountryCompare(root, base) {
  root.innerHTML = `
    ${decisionHero(
      "Country Comparison",
      "Compare destinations on the decisions that actually change your plan.",
      "Compare up to three destinations across education structure, intakes, cost planning, visa route, work boundaries, major cities, fields and official-source freshness.",
      ["Cost", "Intakes", "Visa and work", "Cities and fields"]
    )}
    <section class="sa-section"><div class="sa-shell">
      <div class="sa-tool-grid">${[1,2,3].map(index => `<label>Country ${index}<select id="compareCountryV2${index}">${base.countries.map(country => `<option value="${attr(country.id)}">${escapeHTML(country.name)}</option>`).join("")}</select></label>`).join("")}</div>
      <button id="runCountryCompareV2" class="sa-button" type="button">Compare countries</button>
      <div id="countryCompareV2" class="sa-table-wrap"></div>
    </div></section>
  `;
  root.querySelector("#compareCountryV22").selectedIndex = Math.min(1, base.countries.length - 1);
  root.querySelector("#compareCountryV23").selectedIndex = Math.min(2, base.countries.length - 1);
  const render = () => {
    const countries = [1,2,3].map(index => base.countries.find(country => country.id === value(`compareCountryV2${index}`))).filter(Boolean);
    const rows = [
      ["Education after Class 12", countries.map(country => country.educationSystem.afterClass12.slice(0,4).join(", "))],
      ["Postgraduate routes", countries.map(country => country.educationSystem.afterGraduation.slice(0,4).join(", "))],
      ["Major intakes", countries.map(country => country.intakes.map(row => `${row.name} (${row.typicalMonths})`).join(", "))],
      ["Annual tuition planning boundary", countries.map(country => country.costProfile.annualTuitionPlanningRange)],
      ["Monthly living planning boundary", countries.map(country => country.costProfile.monthlyLivingPlanningRange)],
      ["Visa route", countries.map(country => country.visa.name)],
      ["Work during study", countries.map(country => country.work.duringStudy)],
      ["After graduation", countries.map(country => country.work.afterGraduation)],
      ["Popular fields", countries.map(country => country.popularFields.slice(0,6).join(", "))],
      ["Major student cities", countries.map(country => country.majorStudentCities.slice(0,6).join(", "))],
      ["Best-fit signals", countries.map(country => country.rightForYou.slice(0,3).join(" • "))],
      ["Cautions", countries.map(country => country.cautions.slice(0,3).join(" • "))],
      ["Official-source status", countries.map(() => `Profile verified ${base.lastVerified || "check source"}; volatile visa/work fields require current official confirmation`)]
    ];
    root.querySelector("#countryCompareV2").innerHTML = comparisonTable(countries.map(country => country.name), rows);
  };
  root.querySelector("#runCountryCompareV2").addEventListener("click", render);
  render();
}

function renderDecisionUniversityCompare(root, base) {
  const savedUniversityIds = loadShortlist().filter(item => item.type === "university").map(item => item.id);
  root.innerHTML = `
    ${decisionHero(
      "University Comparison",
      "Compare university routes with evidence status visible.",
      "Compare up to three universities across location, study levels, degree categories, programme evidence, fee evidence, verified programme-fee highlights and India-applicant boundaries.",
      ["Programme evidence", "Fee evidence", "India applicant boundary", "Official admissions route"]
    )}
    <section class="sa-section"><div class="sa-shell">
      <div class="sa-tool-grid">${[1,2,3].map((index) => `<label>University ${index}<select id="compareUniversityV2${index}">${base.universities.map(university => `<option value="${attr(university.id)}"${savedUniversityIds[index-1] === university.id ? " selected" : ""}>${escapeHTML(university.officialName)} — ${escapeHTML(countryName(base, university.countryId))}</option>`).join("")}</select></label>`).join("")}</div>
      <button id="runUniversityCompareV2" class="sa-button" type="button">Compare universities</button>
      <div id="universityCompareV2" class="sa-table-wrap"></div>
    </div></section>
  `;
  if (!savedUniversityIds.length) {
    root.querySelector("#compareUniversityV22").selectedIndex = Math.min(1, base.universities.length - 1);
    root.querySelector("#compareUniversityV23").selectedIndex = Math.min(2, base.universities.length - 1);
  }
  const render = () => {
    const universities = [1,2,3].map(index => base.universities.find(item => item.id === value(`compareUniversityV2${index}`))).filter(Boolean);
    const rows = [
      ["Country", universities.map(item => countryName(base, item.countryId))],
      ["City", universities.map(item => item.city || "Check official campus")],
      ["Study levels", universities.map(item => (item.applicationLevels || []).join(", "))],
      ["Degree categories", universities.map(item => (item.popularDegreeCategories || []).slice(0,6).join(", "))],
      ["Programme evidence", universities.map(item => item.officialProgramSourceStatus || "Official route")],
      ["Fee evidence", universities.map(item => item.officialFeeSourceStatus || "Source-limited")],
      ["Verified programme-fee highlights", universities.map(item => {
        const records = (base.officialProgrammeFeeRecords || []).filter(record => record.universityId === item.id);
        return records.length ? records.map(record => `${record.programmeName}: ${record.tuition?.amountText || "official fee evidence"}`).join(" | ") : "No exact programme-fee record yet";
      })],
      ["India applicant boundary", universities.map(item => item.indiaApplicantBoundary || item.sourceLimitedNotice || "Check official admissions requirements")],
      ["Official admissions", universities.map(item => item.internationalAdmissionsUrl || item.officialWebsite)]
    ];
    root.querySelector("#universityCompareV2").innerHTML = comparisonTable(universities.map(item => item.officialName), rows, true);
  };
  root.querySelector("#runUniversityCompareV2").addEventListener("click", render);
  render();
}

function renderDecisionPlanner(root, base, decision) {
  root.innerHTML = `
    ${decisionHero(
      "Application Planner & Tracker",
      "Turn a target intake into a backward plan and track every application.",
      "Generate planning milestones from the target intake, then maintain status, deadline and next action for each programme. Programme deadlines remain official-source fields and must be entered from the university page.",
      ["Backward timeline", "Application status", "Deadlines", "Next actions"]
    )}
    <section class="sa-section"><div class="sa-shell">
      <div class="sa-tool">
        <h2>Backward intake planner</h2>
        <div class="sa-tool-grid">
          <label>Country<select id="plannerCountryV2">${base.countries.map(country => `<option value="${attr(country.id)}">${escapeHTML(country.name)}</option>`).join("")}</select></label>
          <label>Target intake<select id="plannerIntakeV2">${unique(base.countries.flatMap(country => country.intakes.map(row => row.name))).sort().map(optionTag).join("")}</select></label>
          <label>Target year<input id="plannerYearV2" type="number" min="2026" max="2035" value="2027"></label>
        </div>
        <button id="generatePlannerV2" class="sa-button" type="button">Generate timeline</button>
        <div id="plannerTimelineV2"></div>
      </div>
    </div></section>
    <section class="sa-section"><div class="sa-shell">
      <div class="sa-section-head"><div><span class="sa-kicker">My applications</span><h2>Application tracker</h2><p>Store only planning metadata in this browser. Deadlines and status should be updated from official university/application portals.</p></div></div>
      <form id="applicationFormV2" class="sa-tool-grid">
        <label>University<input name="university" required placeholder="University name"></label>
        <label>Programme<input name="programme" required placeholder="Exact programme title"></label>
        <label>Intake<input name="intake" required placeholder="September 2027"></label>
        <label>Official deadline<input name="deadline" type="date"></label>
        <label>Status<select name="status">${["Researching","Shortlisted","Preparing","Submitted","Additional documents","Conditional offer","Unconditional offer","Deposit paid","Visa","Enrolled"].map(optionTag).join("")}</select></label>
        <label>Next action<input name="nextAction" placeholder="Finish SOP / upload transcript / pay deposit"></label>
        <button class="sa-button" type="submit">Add application</button>
      </form>
      <div id="applicationTrackerV2"></div>
    </div></section>
  `;
  const renderTimeline = () => {
    const year = number("plannerYearV2");
    const intake = value("plannerIntakeV2");
    const month = intakeMonth(intake);
    const target = new Date(year, month, 1);
    const country = base.countries.find(item => item.id === value("plannerCountryV2"));
    root.querySelector("#plannerTimelineV2").innerHTML = `
      <div class="sa-alert">Planning timeline for ${escapeHTML(country?.name || "")} · ${escapeHTML(intake)} ${year}. Exact university, scholarship and visa deadlines can be earlier or later.</div>
      <div class="sa-timeline">${(decision.plannerStages || []).map(stage => {
        const date = addMonths(target, stage.offsetMonths);
        return `<article class="sa-card"><span class="sa-tag sa-blue">${date.toLocaleString("en-IN",{month:"short",year:"numeric"})}</span><h3>${escapeHTML(stage.title)}</h3></article>`;
      }).join("")}</div>`;
  };
  root.querySelector("#generatePlannerV2").addEventListener("click", renderTimeline);
  renderTimeline();

  const form = root.querySelector("#applicationFormV2");
  const tracker = root.querySelector("#applicationTrackerV2");
  const renderApplications = () => {
    const rows = loadApplications().sort((a,b) => String(a.deadline || "9999").localeCompare(String(b.deadline || "9999")));
    tracker.innerHTML = rows.length ? `<div class="sa-application-list">${rows.map(item => `
      <article class="sa-application-row" data-application-id="${attr(item.id)}">
        <div><strong>${escapeHTML(item.university)}</strong><span>${escapeHTML(item.programme)} · ${escapeHTML(item.intake)}</span></div>
        <div><span>Status</span><strong>${escapeHTML(item.status)}</strong></div>
        <div><span>Deadline</span><strong>${escapeHTML(item.deadline || "Not entered")}</strong></div>
        <div><span>Next action</span><strong>${escapeHTML(item.nextAction || "Review official portal")}</strong></div>
        <button class="sa-ghost" type="button" data-delete-application="${attr(item.id)}">Remove</button>
      </article>
    `).join("")}</div>` : `<div class="sa-empty">No applications tracked yet.</div>`;
    tracker.querySelectorAll("[data-delete-application]").forEach(button => button.addEventListener("click", () => {
      saveApplications(loadApplications().filter(item => item.id !== button.dataset.deleteApplication));
      renderApplications();
    }));
  };
  form.addEventListener("submit", event => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(form).entries());
    const rows = loadApplications();
    rows.push({ id: `app-${Date.now()}`, ...values });
    saveApplications(rows);
    form.reset();
    renderApplications();
  });
  renderApplications();
}

function bindFederatedSearch(root, base, decision) {
  const input = root.querySelector("#saDecisionSearch");
  const button = root.querySelector("#saDecisionSearchBtn");
  const results = root.querySelector("#saDecisionSearchResults");
  if (!input || !results) return;

  const run = () => {
    const q = input.value.trim().toLowerCase();
    if (q.length < 2) {
      results.innerHTML = q ? `<div class="sa-empty">Type at least two characters.</div>` : "";
      return;
    }
    const groups = federatedSearch(base, decision, q);
    const total = Object.values(groups).reduce((sum, list) => sum + list.length, 0);
    results.innerHTML = total ? Object.entries(groups).filter(([,items]) => items.length).map(([label,items]) => `
      <section class="sa-search-group"><h3>${escapeHTML(label)} <span>${items.length}</span></h3><div class="sa-grid">${items.slice(0,8).map(searchResultCard).join("")}</div></section>
    `).join("") : `<div class="sa-empty">No Study Abroad record matches “${escapeHTML(q)}”.</div>`;
  };
  button?.addEventListener("click", run);
  input.addEventListener("input", debounce(run, 120));
  input.addEventListener("keydown", event => { if (event.key === "Enter") run(); });
}

function federatedSearch(base, decision, q) {
  const countries = base.countries.filter(item => normalizeSearch([item.name,item.overview,item.majorStudentCities,item.popularFields]).includes(q)).map(item => ({
    title:item.name, meta:"Country", body:item.overview, href:`/study-abroad/countries/${item.id}/`
  }));
  const universities = base.universities.filter(item => normalizeSearch([item.officialName,item.city,item.popularDegreeCategories,countryName(base,item.countryId)]).includes(q)).map(item => ({
    title:item.officialName, meta:`University · ${countryName(base,item.countryId)}`, body:(item.popularDegreeCategories || []).slice(0,5).join(", "), href:decisionUniversityUrl(item)
  }));
  const programmes = decision.programmeFamilies.filter(item => normalizeSearch([item.title,item.keywords,item.requirements]).includes(q)).map(item => ({
    title:item.title, meta:"Programme family", body:item.requirements.join(" · "), href:"/study-abroad/courses/"
  }));
  const scholarships = mergeScholarshipRoutes(base, decision).filter(item => normalizeSearch([item.name,item.provider,item.type,countryName(base,item.countryId)]).includes(q)).map(item => ({
    title:item.name, meta:`Scholarship route · ${countryName(base,item.countryId) || "International"}`, body:item.type || item.sourceLimitedNotice, href:"/study-abroad/scholarships/"
  }));
  const exams = (base.exams || []).filter(item => normalizeSearch([item.name,item.id,item.category]).includes(q)).map(item => ({
    title:item.name, meta:`Exam · ${item.category || ""}`, body:"Open the Study Abroad Exam integration and official provider route.", href:"/study-abroad/exams/"
  }));
  const visas = (base.visaDecisionRecords || []).filter(item => normalizeSearch([item.countryId,item.visaRoute,item.officialSequence]).includes(q)).map(item => ({
    title:`${countryName(base,item.countryId)} — ${item.visaRoute}`, meta:"Visa route", body:"Government-source verification required for current fees, funds, work and post-study conditions.", href:"/study-abroad/visas/"
  }));
  return { Countries:countries, Universities:universities, Programmes:programmes, Scholarships:scholarships, Exams:exams, "Visa routes":visas };
}

function decisionUniversityUrl(university) {
  const params = new URLSearchParams({ country: university.countryId, search: university.officialName });
  return `/study-abroad/universities/?${params.toString()}`;
}

function searchResultCard(item) {
  return `<article class="sa-card"><span class="sa-tag sa-blue">${escapeHTML(item.meta)}</span><h3>${escapeHTML(item.title)}</h3><p>${escapeHTML(item.body || "")}</p><a class="sa-ghost" href="${attr(item.href)}">Open</a></article>`;
}

function shortlistSummarySection(shortlist) {
  const count = shortlist.length;
  return `<section class="sa-section"><div class="sa-shell">
    <div class="sa-section-head"><div><span class="sa-kicker">Saved shortlist</span><h2>${count} saved item${count === 1 ? "" : "s"}</h2><p>Saved locally in this browser so students can carry decisions across Study Abroad pages.</p></div><button id="clearStudyAbroadShortlist" class="sa-ghost" type="button"${count ? "" : " disabled"}>Clear shortlist</button></div>
    ${count ? `<div class="sa-grid">${shortlist.slice(0,12).map(item => `<article class="sa-card"><span class="sa-tag sa-blue">${escapeHTML(item.type)}</span><h3>${escapeHTML(item.title)}</h3><p>${escapeHTML(item.meta || "")}</p><a class="sa-ghost" href="${attr(item.href || "/study-abroad/")}">Open</a></article>`).join("")}</div>` : `<div class="sa-empty">Save universities, programmes and scholarship routes to build a shortlist.</div>`}
  </div></section>`;
}

function bindSaveButtons(scope) {
  scope.querySelectorAll?.("[data-save-sa]").forEach(button => {
    const refresh = () => {
      const saved = loadShortlist().some(item => item.type === button.dataset.type && item.id === button.dataset.id);
      button.textContent = saved ? "Saved" : "Save";
      button.setAttribute("aria-pressed", saved ? "true" : "false");
    };
    button.addEventListener("click", () => {
      const rows = loadShortlist();
      const match = rows.findIndex(item => item.type === button.dataset.type && item.id === button.dataset.id);
      if (match >= 0) rows.splice(match,1);
      else rows.push({
        type:button.dataset.type,
        id:button.dataset.id,
        title:button.dataset.title,
        meta:button.dataset.meta,
        href:button.dataset.href,
        savedAt:new Date().toISOString()
      });
      localStorage.setItem(SA_SHORTLIST_KEY, JSON.stringify(rows.slice(-60)));
      refresh();
    });
    refresh();
  });
  const clear = scope.querySelector?.("#clearStudyAbroadShortlist");
  clear?.addEventListener("click", () => {
    localStorage.removeItem(SA_SHORTLIST_KEY);
    window.location.reload();
  });
}

function saveButton(type,id,title,meta,href) {
  return `<button class="sa-ghost" type="button" data-save-sa data-type="${attr(type)}" data-id="${attr(id)}" data-title="${attr(title)}" data-meta="${attr(meta)}" data-href="${attr(href)}">Save</button>`;
}

function loadShortlist() {
  try {
    const data = JSON.parse(localStorage.getItem(SA_SHORTLIST_KEY) || "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function loadApplications() {
  try {
    const data = JSON.parse(localStorage.getItem(SA_APPLICATION_KEY) || "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function saveApplications(rows) {
  localStorage.setItem(SA_APPLICATION_KEY, JSON.stringify(rows.slice(-80)));
}

function programmeFamilyCard(family) {
  return `<article class="sa-card">
    <span class="sa-tag sa-blue">${escapeHTML(family.levels.join(" · "))}</span>
    <h3>${escapeHTML(family.title)}</h3>
    <p>${escapeHTML(family.requirements.join(" · "))}</p>
    <div class="sa-chip-row">${family.keywords.slice(0,4).map(item => `<span class="sa-chip">${escapeHTML(item)}</span>`).join("")}</div>
    <div class="sa-card-actions"><a class="sa-ghost" href="/study-abroad/courses/?search=${encodeURIComponent(family.title)}">Explore</a>${saveButton("programme-family", family.id, family.title, family.levels.join(", "), "/study-abroad/courses/")}</div>
  </article>`;
}

function countryDecisionCard(country) {
  return `<article class="sa-card">
    <span class="sa-tag sa-blue">${escapeHTML(country.flagCode || country.currency)}</span>
    <h3>Study in ${escapeHTML(country.name)}</h3>
    <p>${escapeHTML(country.overview)}</p>
    <div class="sa-chip-row">${country.popularFields.slice(0,4).map(item => `<span class="sa-chip">${escapeHTML(item)}</span>`).join("")}</div>
    <div class="sa-card-actions"><a class="sa-button" href="/study-abroad/countries/${attr(country.id)}/">Country profile</a><a class="sa-ghost" href="/study-abroad/universities/?country=${attr(country.id)}">Universities</a></div>
  </article>`;
}

function decisionHero(kicker, title, lead, bullets, includeSearch = false) {
  return `<section class="sa-hero"><div class="sa-shell sa-hero-grid">
    <div><span class="sa-kicker">${escapeHTML(kicker)}</span><h1>${escapeHTML(title)}</h1><p class="sa-lead">${escapeHTML(lead)}</p>${includeSearch ? `<div class="sa-card-actions"><a class="sa-button" href="/study-abroad/courses/">Find programmes</a><a class="sa-ghost" href="/study-abroad/eligibility-checker/">Check readiness</a></div>` : ""}</div>
    <aside class="sa-hero-card"><h2>What this page helps decide</h2><ul class="sa-journey">${bullets.map((item,index) => `<li><span>${index+1}</span>${escapeHTML(item)}</li>`).join("")}</ul></aside>
  </div></section>`;
}

function comparisonTable(headers, rows, linkify = false) {
  return `<table class="sa-comparison-table"><thead><tr><th>Dimension</th>${headers.map(item => `<th>${escapeHTML(item)}</th>`).join("")}</tr></thead><tbody>${rows.map(([label,values]) => `<tr><th>${escapeHTML(label)}</th>${values.map(value => {
    const text = String(value ?? "");
    const cell = linkify && /^https?:\/\//.test(text) ? `<a href="${attr(text)}" target="_blank" rel="noopener">Official admissions</a>` : escapeHTML(text);
    return `<td>${cell}</td>`;
  }).join("")}</tr>`).join("")}</tbody></table>`;
}

function countryName(base, id) {
  return base.countries.find(item => item.id === id)?.name || id || "";
}

function value(id) {
  return document.getElementById(id)?.value || "";
}

function number(id) {
  return Number(value(id) || 0);
}

function formatInr(amount) {
  return new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(Number(amount || 0));
}

function optionTag(value) {
  return `<option value="${attr(value)}">${escapeHTML(value)}</option>`;
}

function unique(items) {
  return [...new Set(items.filter(Boolean))];
}

function normalizeSearch(values) {
  return values.flat(Infinity).filter(Boolean).join(" ").toLowerCase();
}

function intakeMonth(name) {
  const value = String(name || "").toLowerCase();
  if (value.includes("jan") || value.includes("winter")) return 0;
  if (value.includes("spring") || value.includes("may")) return 4;
  if (value.includes("summer")) return 6;
  if (value.includes("fall") || value.includes("sep") || value.includes("autumn")) return 8;
  return 8;
}

function addMonths(date, offset) {
  const copy = new Date(date.getFullYear(), date.getMonth(), 1);
  copy.setMonth(copy.getMonth() + Number(offset || 0));
  return copy;
}

function debounce(fn, ms) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[char]));
}

function attr(value) {
  return escapeHTML(value);
}

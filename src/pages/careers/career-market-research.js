/* Scholyn Career Market Research — exact, official and transparent proxy salary coverage */
"use strict";

(() => {
  const original = window.renderCareerDetails;
  if (typeof original !== "function") return;

  let benchmarkPromise = null;

  window.renderCareerDetails = function renderCareerDetailsWithMarketResearch(career, domain, allCareers) {
    original(career, domain, allCareers);
    void enhanceCareerAtAGlance(career, domain);
  };

  async function enhanceCareerAtAGlance(career, domain) {
    const benchmark = await getBenchmark(domain?.id || career?.domainId || career?.domain?.id, career?.id);
    if (benchmark) {
      renderBenchmark(career, benchmark);
      return;
    }
    renderDefensiveCareerStages(career);
  }

  async function getBenchmark(domainId, careerId) {
    if (!careerId) return null;
    if (!benchmarkPromise) {
      benchmarkPromise = fetch("../data/career-salary-benchmarks.json", { cache: "no-store" })
        .then(response => response.ok ? response.json() : null)
        .catch(() => null);
    }
    const data = await benchmarkPromise;
    return data?.records?.[`${domainId}/${careerId}`] || data?.careers?.[careerId] || null;
  }

  function renderBenchmark(career, benchmark) {
    setHeroMetricLabel("Salary");
    const stageMode = benchmark.displayMode === "career-stage-range" || Boolean(benchmark.fresher || benchmark.midLevel || benchmark.seniorLevel);

    if (stageMode) {
      setGlanceCard("salaryFresher", "Fresher", benchmark.fresher, "bi-currency-rupee");
      setGlanceCard("salaryMid", "Mid Level", benchmark.midLevel, "bi-graph-up-arrow");
      setGlanceCard("salarySenior", "Senior Level", benchmark.seniorLevel, "bi-trophy");
      const salaryRange = document.getElementById("salaryRange");
      if (salaryRange) salaryRange.textContent = `${benchmark.fresher} → ${benchmark.seniorLevel}`;
    } else {
      setGlanceCard("salaryFresher", "Market low", benchmark.low, "bi-currency-rupee");
      setGlanceCard("salaryMid", "India average", benchmark.average, "bi-graph-up-arrow");
      setGlanceCard("salarySenior", "Market high", benchmark.high, "bi-trophy");
      const salaryRange = document.getElementById("salaryRange");
      if (salaryRange) salaryRange.textContent = `${benchmark.low} – ${benchmark.high}`;
    }

    setMarketNote(benchmarkNote(career, benchmark), benchmark.sourceUrl, benchmark.sourceName);
  }

  function benchmarkNote(career, benchmark) {
    const role = benchmark.benchmarkRole || career.name;
    const researched = benchmark.sourceUpdated ? ` Researched/reviewed ${benchmark.sourceUpdated}.` : "";
    if (benchmark.status === "official-pay") {
      return `Official pay-scale benchmark for ${role}. ${benchmark.sourceScope || "Allowances and posting-specific components are separate."}${researched}`;
    }
    if (benchmark.status === "exact") {
      return `India market benchmark for ${role}. ${benchmark.sourceScope || "Salary varies by city, employer, sector and experience."}${researched}`;
    }
    if (benchmark.status === "profile-range") {
      return `Indicative India career-stage bracket for ${career.name} from Scholyn’s reviewed role-specific career research. ${benchmark.sourceScope || "Use it as planning context rather than a guaranteed offer."}${researched}`;
    }
    return `Closest reviewed salary benchmark: ${role}. ${benchmark.sourceScope || `This is directional context for ${career.name}, not an exact-title salary guarantee.`}${researched}`;
  }

  function renderDefensiveCareerStages(career) {
    const progression = career?.progression || {};
    const opportunities = array(career?.careerOpportunities || career?.progressionRoles);
    setHeroMetricLabel("Career Stage");
    setGlanceCard("salaryFresher", "Entry roles", firstUseful(progression.entryRoles, opportunities.slice(0, 2), [`Entry-level ${career?.name || "role"}`]), "bi-person-badge");
    setGlanceCard("salaryMid", "Mid-career", firstUseful(progression.midCareerRoles, opportunities.slice(1, 3), [career?.name || "Mid-career role"]), "bi-briefcase");
    setGlanceCard("salarySenior", "Senior roles", firstUseful(progression.seniorRoles, opportunities.slice(-2), [`Senior ${career?.name || "role"}`]), "bi-award");
    const salaryRange = document.getElementById("salaryRange");
    if (salaryRange) salaryRange.textContent = "Career-stage roles shown below";
    setMarketNote("Salary research could not be loaded in this browser session; the source-reviewed progression is shown as a temporary defensive fallback.", "", "");
  }

  function setHeroMetricLabel(label) {
    const salaryRange = document.getElementById("salaryRange");
    const heading = salaryRange?.closest(".summary-item")?.querySelector("span");
    if (heading) heading.textContent = label;
  }

  function setGlanceCard(valueId, label, value, iconClass) {
    const valueNode = document.getElementById(valueId);
    if (!valueNode) return;
    valueNode.textContent = value || "See the researched career progression below.";
    const card = valueNode.closest(".glance-card");
    const heading = card?.querySelector("h4");
    if (heading) heading.textContent = label;
    const icon = card?.querySelector("i");
    if (icon) icon.className = `bi ${iconClass}`;
  }

  function setMarketNote(text, sourceUrl, sourceName) {
    document.getElementById("careerMarketResearchNote")?.remove();
    const grid = document.querySelector(".glance-grid");
    if (!grid?.parentNode) return;
    const note = document.createElement("p");
    note.id = "careerMarketResearchNote";
    note.className = "career-market-note";
    note.append(document.createTextNode(text));
    if (sourceUrl && sourceName) {
      note.append(document.createTextNode(" "));
      const link = document.createElement("a");
      link.href = sourceUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "View salary/pay source";
      note.append(link);
    }
    grid.insertAdjacentElement("afterend", note);
  }

  function firstUseful(...candidates) {
    for (const candidate of candidates) {
      const values = array(candidate);
      if (values.length) return values.slice(0, 2).join(" · ");
    }
    return "";
  }
  function array(value) { return Array.isArray(value) ? value.map(item => String(item || "").trim()).filter(Boolean) : []; }
})();
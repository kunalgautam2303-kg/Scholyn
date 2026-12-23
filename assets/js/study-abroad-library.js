/* Scholyn Study Abroad Library */

"use strict";

const studyAbroadDataRoot = document.currentScript?.src
  ? new URL("../../data/", document.currentScript.src).href
  : "/data/";

const studyAbroadPlanningModule = document.currentScript?.src ? new URL("study-abroad-planning.js", document.currentScript.src).href : "/assets/js/study-abroad-planning.js";
let studyAbroadData = null;

document.addEventListener("DOMContentLoaded", initializeStudyAbroadLibrary);

async function initializeStudyAbroadLibrary() {
  const root = document.getElementById("studyAbroadApp");
  if (!root) return;

  try {
    const response = await fetch(studyAbroadDataRoot + "study-abroad.json");
    if (!response.ok) throw new Error("Unable to load Study Abroad Library data.");
    studyAbroadData = await response.json();
    renderPage(root, document.body.dataset.studyAbroadPage || "home");
  } catch (error) {
    console.error(error);
    root.innerHTML = `<section class="sa-section"><div class="sa-shell"><div class="sa-empty">Unable to load the Study Abroad Library right now.</div></div></section>`;
  }
}

function renderPage(root, mode) {
  const renderers = {
    home: renderHome,
    countries: renderCountries,
    country: renderCountry,
    universities: renderUniversities,
    courses: renderCourses,
    scholarships: renderScholarships,
    exams: renderExams,
    visas: renderVisas,
    cities: renderCities,
    process: renderApplicationProcess,
    cost: renderCostCalculator,
    fees: renderFees,
    compare: renderCountryComparison,
    eligibility: renderEligibilityChecker,
    planner: renderPlanner,
    universityCompare: renderUniversityComparison,
    after12: renderAfter12Guide,
    afterGraduation: renderAfterGraduationGuide,
    documents: renderDocumentsGuide,
    resources: renderApplicationResources
  };
  (renderers[mode] || renderHome)(root);
  initializeGlobalSearch();
}

function renderHome(root) {
  root.innerHTML = `
    ${hero({
      kicker: "Study Abroad Library",
      title: "Find the right country, course, university and pathway abroad.",
      lead: "Explore priority study destinations through an official-source-first system that connects countries, universities, programs, exams, scholarships, visas, costs and application planning.",
      panelTitle: "Student journey",
      panelItems: studyAbroadData.applicationJourney.slice(0, 7)
    })}
    ${statsBand()}
    <section class="sa-section">
      <div class="sa-shell">
        <div class="sa-section-head">
          <div>
            <span class="sa-kicker">Foundation</span>
            <h2>A fourth major Scholyn library</h2>
            <p>Study Abroad now sits beside Career Library, College Library and Exam Library, with direct routes into comparison, cost planning and eligibility checking.</p>
          </div>
          <a class="sa-ghost" href="/study-abroad/countries/">Browse Countries <i class="bi bi-arrow-right"></i></a>
        </div>
        <div class="sa-grid">${studyAbroadData.sections.map(sectionCard).join("")}</div>
      </div>
    </section>
    ${studentNeedsSection()}
    ${studentJourneySection()}
    <section class="sa-section">
      <div class="sa-shell">
        <div class="sa-section-head">
          <div>
            <span class="sa-kicker">Priority destinations</span>
            <h2>Start with 12 strong country profiles</h2>
            <p>Each destination includes country fit, education system, intakes, cost planning, visa boundaries, work guidance and official source routes.</p>
          </div>
        </div>
        <div class="sa-grid">${studyAbroadData.countries.map(countryCard).join("")}</div>
      </div>
    </section>
    <section class="sa-section">
      <div class="sa-shell">
        <div class="sa-section-head">
          <div>
            <span class="sa-kicker">Tools</span>
            <h2>Decision tools already wired</h2>
            <p>Use the first release to compare countries, estimate first-year cost, check rough eligibility fit and build an application timeline.</p>
          </div>
        </div>
        <div class="sa-grid sa-grid-2">
          ${toolCard("Cost Calculator", "Estimate first-year and full-degree cost using editable tuition, scholarship, living, visa and travel values.", "/study-abroad/cost-calculator/", "bi-calculator")}
          ${toolCard("Country Comparison", "Compare up to three destinations across duration, cost, intakes, visas, work and popular fields.", "/study-abroad/country-comparison/", "bi-columns-gap")}
          ${toolCard("Eligibility Checker", "Sort destinations into strong, possible, ambitious and issue categories using visible assumptions.", "/study-abroad/eligibility-checker/", "bi-check2-square")}
          ${toolCard("Application Planner", "Generate a backward timeline from target intake year and study level.", "/study-abroad/application-planner/", "bi-calendar2-check")}
        </div>
      </div>
    </section>
    ${sourcePolicySection()}
  `;
}

function renderCountries(root) {
  root.innerHTML = `
    ${hero({
      kicker: "Country Library",
      title: "Compare study destinations before shortlisting universities.",
      lead: "Search the 12 priority country profiles by destination, city, field, intake, visa route and student-fit notes.",
      panelTitle: "Country profile fields",
      panelItems: ["Overview, cities and currency", "Education system after Class 12 and graduation", "Program-specific intake guidance", "Visa and work-source boundaries", "Cost and funding planning"]
    })}
    <section class="sa-section">
      <div class="sa-shell">
        ${filtersHtml("countrySearch", "Search country, city or field", true)}
        <div id="countryResults" class="sa-grid" aria-live="polite"></div>
      </div>
    </section>
  `;
  initializeCountryFilters();
}

function countryFlagUrl(country) {
  const code=String(country.flagCode || "").toLowerCase();
  return /^[a-z]{2}$/.test(code) ? "/assets/images/study-abroad-flags/"+code+".svg" : "";
}

function countryHubUrl(country,view,focus="") {
  const params=new URLSearchParams({view,country:country.id});
  if(focus) params.set("focus",focus);
  return "/study-abroad/?"+params.toString();
}

function budgetLakhs(n) {
  return "₹"+(Number(n)/100000).toLocaleString("en-IN",{maximumFractionDigits:1})+"L";
}

function countryProfileBudget(country) {
  const {annualTuitionInr:tuition,monthlyLivingInr:living}=country.planningDefaults;
  const total=tuition+12*living;
  const pct=Math.round(100*tuition/Math.max(1,total));
  return `<div class="sa-profile-budget"><strong>${budgetLakhs(total)} <small>/ year</small></strong>
    <div class="sa-profile-budget-bar" aria-hidden="true"><span style="width:${pct}%"></span></div>
    <div class="sa-profile-budget-split"><span>Tuition: <b>${budgetLakhs(tuition)}</b></span><span>Living: <b>${budgetLakhs(12*living)}</b></span></div>
    <small>Editable planning example; excludes visa, insurance, travel and reserve.</small></div>`;
}

function countryProfileHero(country) {
  const flag=countryFlagUrl(country);
  const major=country.intakes.filter(i=>i.status==="major").map(i=>i.name+" ("+i.typicalMonths+")").join("; ");
  return `<section class="sa-profile-hero">
    <img class="sa-profile-watermark" src="${escapeAttribute(flag)}" alt="" aria-hidden="true" width="420" height="280">
    <div class="sa-shell sa-profile-shell">
      <nav class="sa-profile-breadcrumb" aria-label="Breadcrumb"><a href="/study-abroad/">Study Abroad</a><span aria-hidden="true">/</span><a href="/study-abroad/countries/">Countries</a><span aria-hidden="true">/</span><span aria-current="page">${escapeHTML(country.name)}</span></nav>
      <div class="sa-profile-grid">
        <div class="sa-profile-main">
          <div class="sa-profile-pills"><span><img src="${escapeAttribute(flag)}" alt="" width="20" height="13">${escapeHTML(country.flagCode)} destination profile · ${escapeHTML(country.currency)}</span><span class="sa-profile-source-pill"><i aria-hidden="true"></i> Official-source links</span></div>
          <div class="sa-profile-title"><img src="${escapeAttribute(flag)}" width="64" height="43" alt=""><h1>Study in <em>${escapeHTML(country.name)}</em></h1></div>
          <p class="sa-profile-lead">${escapeHTML(country.overview)}</p>
          <div class="sa-profile-buttons">
            <a class="sa-button" href="${escapeAttribute(countryHubUrl(country,"cost"))}">Calculate Full ₹ Cost →</a>
            <a class="sa-ghost" href="#country-universities">Browse ${countryUniversities(country).length} ${escapeHTML(country.shortName||country.name)} Universities</a>
            <button class="sa-ghost sa-profile-copy-button" id="copyCountrySummary" type="button">Copy Parent Summary</button>
          </div>
          <p id="countrySummaryStatus" class="sa-note" role="status"></p>
          <textarea id="countrySummaryFallback" rows="5" readonly hidden aria-label="Parent summary to copy"></textarea>
          <div class="sa-profile-stat-grid">
            <article class="sa-profile-stat"><span>Est. annual budget</span>
              <strong class="sa-profile-kpi-budget">${budgetLakhs(country.planningDefaults.annualTuitionInr+12*country.planningDefaults.monthlyLivingInr)}<small> / yr</small></strong>
              <div class="sa-profile-budget-bar" aria-hidden="true"><span style="width:${Math.round(100*country.planningDefaults.annualTuitionInr/Math.max(1,country.planningDefaults.annualTuitionInr+12*country.planningDefaults.monthlyLivingInr))}%"></span></div>
              <small>${budgetLakhs(country.planningDefaults.annualTuitionInr)} T · ${budgetLakhs(12*country.planningDefaults.monthlyLivingInr)} L</small>
            </article>
            <article class="sa-profile-stat"><span>Major intake</span><strong>${escapeHTML(major || "Check programme dates")}</strong><small>Dates vary by programme.</small></article>
            <article class="sa-profile-stat"><span>Listed routes</span><strong class="sa-profile-kpi-routes">${countryUniversities(country).length} universities</strong><small>Official admissions links</small></article>
            <article class="sa-profile-stat"><span>Visa &amp; work</span><strong>${escapeHTML(country.visa.name)}</strong><small>Check official rules.</small></article>
          </div>
          <p class="sa-profile-annual-note">Example tuition + living; excludes visa, insurance, travel and reserve.</p>
        </div>
        <aside class="sa-profile-fit">
          <div class="sa-profile-fit-head"><div><h2>Is ${escapeHTML(country.shortName || country.name)} right for you?</h2><p>Tap the signals that match your profile.</p></div><output id="countryFitCount" aria-live="polite">0 / ${country.rightForYou.length}</output></div>
          <progress id="countryFitProgress" value="0" max="${country.rightForYou.length}" aria-label="Selected fit signals" class="sa-profile-visually-hidden"></progress>
          <div class="sa-profile-fit-list">${country.rightForYou.map((signal,i)=>`<label><input type="checkbox" data-country-fit="${i}"><b class="sa-profile-fit-number" aria-hidden="true">${i+1}</b><span>${escapeHTML(signal)}</span></label>`).join("")}</div>
          <p class="sa-note" id="countryFitNote">Select statements that align with your goals. This is a reflection tool, not an admission or visa prediction.</p>
        </aside>
      </div>
    </div>
  </section>`;
}

function initializeCountryProfile(root,country) {
  const navigation=document.querySelector(".sa-header .sa-nav");
  if(navigation && !navigation.querySelector(".sa-profile-small")){
    const actions=document.createElement("div");
    actions.className="sa-profile-small";
    actions.innerHTML=`<a class="sa-ghost" href="${escapeAttribute(countryHubUrl(country,"overview","save"))}" aria-label="Save ${escapeAttribute(country.name)} in planner">♡ Save</a><a class="sa-ghost" href="${escapeAttribute(countryHubUrl(country,"overview","compare"))}" aria-label="Compare ${escapeAttribute(country.name)} in planner">⇄ Compare</a>`;
    navigation.append(actions);
  }
  const choices=[...root.querySelectorAll("[data-country-fit]")];
  const update=()=>{
    const count=choices.filter(c=>c.checked).length;
    root.querySelector("#countryFitCount").textContent=count+" / "+choices.length;
    root.querySelector("#countryFitProgress").value=count;
  };
  choices.forEach(choice=>choice.addEventListener("change",update));
  const status=root.querySelector("#countrySummaryStatus");
  root.querySelector("#copyCountrySummary").addEventListener("click",async()=>{
    const {annualTuitionInr,monthlyLivingInr}=country.planningDefaults;
    const text=[country.name+" — Scholyn Study Abroad","Annual example tuition + living: "+budgetLakhs(annualTuitionInr+12*monthlyLivingInr)+" (not fee quote).","Typical intakes: "+country.intakes.map(i=>i.name+" ("+i.typicalMonths+")").join("; "),"Visa/work rules: check official sources on country profile.", "Guide: "+location.origin+location.pathname].join("\n");
    try { await navigator.clipboard.writeText(text);status.textContent="Parent summary copied."; }
    catch { const field=root.querySelector("#countrySummaryFallback");field.hidden=false;field.value=text;field.focus();field.select();status.textContent="Select and copy the summary below."; }
  });
  const stageButtons=[...root.querySelectorAll("[data-profile-stage]")];
  stageButtons.forEach(button=>button.addEventListener("click",()=>{
    stageButtons.forEach(b=>b.setAttribute("aria-pressed",String(b===button)));
    root.querySelectorAll("[data-profile-stage-panel]").forEach(panel=>panel.hidden=panel.dataset.profileStagePanel!==button.dataset.profileStage);
  }));
  const uniType=root.querySelector("#profileUniType"), uniQuery=root.querySelector("#profileUniQuery");
  const filterUniversities=()=>{
    let count=0; const query=uniQuery.value.trim().toLowerCase();
    root.querySelectorAll("[data-uni-type]").forEach(card=>{
      card.hidden=(uniType.value!=="all"&&card.dataset.uniType!==uniType.value)||!card.dataset.uniSearch.includes(query);
      if(!card.hidden)count++;
    });
    root.querySelector("#profileUniCount").textContent=count?count+" matching universities":"No universities match those filters.";
  };
  uniType.addEventListener("change",filterUniversities);uniQuery.addEventListener("input",filterUniversities);filterUniversities();
  const docs=[...root.querySelectorAll("[data-profile-doc]")];
  docs.forEach(box=>box.addEventListener("change",()=>{
    const count=docs.filter(b=>b.checked).length;
    root.querySelector("#profileDocsCount").textContent=count+" / "+docs.length+" ready";
    root.querySelector("#profileDocsProgress").value=count;
  }));
  const faqQuery=root.querySelector("#profileFaqSearch");
  faqQuery.addEventListener("input",()=>{
    const q=faqQuery.value.trim().toLowerCase();let matches=0;
    root.querySelectorAll("#country-faq .sa-faq-item").forEach(item=>{item.hidden=!item.textContent.toLowerCase().includes(q);if(!item.hidden)matches++});
    root.querySelector("#profileFaqCount").textContent=matches?matches+" matching questions":"No questions match that search.";
  });
  // Reuse the release-tested estimator; no duplicated tax rules or invented defaults.
  import(studyAbroadPlanningModule).then(({estimateCost,estimateTcs,bounded,LAKH})=>{
    const read=id=>bounded(root.querySelector("#"+id).value,0,10000,0)*LAKH;
    const updateCost=()=>{
      const tuition=read("profileCostTuition"),annualLiving=read("profileCostLiving"),duration=Number(root.querySelector("#profileCostYears").value);
      const m=estimateCost({duration,tuition,living:annualLiving/12,oneOff:0,available:0,inflation:0,buffer:0});
      const annual=tuition+annualLiving,t=estimateTcs({transfer:annual,prior:read("profileCostPrior"),qualifyingLoan:read("profileCostLoan")});
      root.querySelector("#profileAnnual").textContent=budgetLakhs(annual);
      root.querySelector("#profileFull").textContent=budgetLakhs(m.total);
      root.querySelector("#profileTcs").textContent="₹"+t.tcs.toLocaleString("en-IN");
      root.querySelector("#profileCostShare").style.width=Math.round(100*tuition/Math.max(1,annual))+"%";
      root.querySelector("#profileCostBreakdown").textContent="Tuition "+budgetLakhs(tuition)+" / yr · Living "+budgetLakhs(annualLiving)+" / yr";
    };
    root.querySelectorAll(".sa-profile-cost-fields input,.sa-profile-cost-fields select,.sa-profile-cost-funding input").forEach(input=>{input.addEventListener("input",updateCost);input.addEventListener("change",updateCost);});
    updateCost();
  }).catch(()=>{root.querySelector("#profileCostStatus").textContent="Quick estimate unavailable. Use the full cost calculator below.";});
  // Keep real anchor links (including old city and visa bookmarks) working across panels.
  const panels=[...root.querySelectorAll("[data-profile-panel]")];
  const tabs=[...root.querySelectorAll(".sa-profile-tabs a")];
  const selectPanel=(scroll=false)=>{
    const target=document.getElementById(location.hash.slice(1));
    const selected=target?.closest("[data-profile-panel]") || panels[0];
    panels.forEach(panel=>panel.hidden=panel!==selected);
    tabs.forEach(tab=>{
      const linked=document.getElementById(tab.hash.slice(1));
      if(linked?.closest("[data-profile-panel]")===selected) tab.setAttribute("aria-current","location");
      else tab.removeAttribute("aria-current");
    });
    if(scroll && target) requestAnimationFrame(()=>target.scrollIntoView({block:"start",behavior:"instant"}));
  };
  selectPanel(Boolean(location.hash));
  window.addEventListener("hashchange",()=>selectPanel(true));
  root.addEventListener("click",event=>{
    const link=event.target.closest('a[href^="#"]');
    if(link && link.hash===location.hash) selectPanel(true);
  });
}

function renderCountry(root) {
  const country = countryById(document.body.dataset.countryId || slugFromPath());
  if (!country) {
    root.innerHTML = `<section class="sa-section"><div class="sa-shell"><div class="sa-empty">Country profile not found.</div></div></section>`;
    return;
  }

  root.innerHTML = `
    ${countryProfileHero(country)}
    <div class="sa-profile-tabbar"><nav class="sa-shell sa-profile-tabs" aria-label="Country profile sections">
      <a href="#country-basics">Overview &amp; Fit</a><a href="#country-universities">Universities (${countryUniversities(country).length})</a><a href="#country-budget">Cost &amp; TCS</a><a href="#visa-work-cost">Visa &amp; Work Rules</a><a href="#country-roadmap">Roadmap &amp; Docs</a><a href="#country-faq">Student FAQs (${country.studentFaqs.length})</a>
    </nav></div>
    <section class="sa-section">
      <div class="sa-shell sa-detail-layout">
        <article class="sa-detail-main">
          <div class="sa-profile-panel" data-profile-panel="overview">
          <section class="sa-detail-block" id="country-basics">
            <h2>Country Snapshot</h2>
            <dl class="sa-facts">
              ${fact("Capital", country.capital)}
              ${fact("Currency & language", country.currency+" · "+country.languages.join(", "))}
              ${fact("Time difference from India", country.timeDifferenceFromIndia)}
              ${fact("Climate", country.climate)}
            </dl>
            <h3 class="sa-profile-subheading">Major student cities</h3>
            <div class="sa-city-list">${country.majorStudentCities.map(city=>`<span>${escapeHTML(city)}</span>`).join("")}</div>
          </section>
          <section class="sa-profile-benefits">
            <article class="sa-profile-benefit"><h3>✓ Why Indian students choose ${escapeHTML(country.shortName||country.name)}</h3><ul>${country.whyStudy.map(item=>`<li>${escapeHTML(item)}</li>`).join("")}</ul></article>
            <article class="sa-profile-caution"><h3>! Watch before choosing</h3><ul>${country.cautions.map(item=>`<li>${escapeHTML(item)}</li>`).join("")}</ul></article>
          </section>
          <section class="sa-detail-block sa-profile-education">
            <div class="sa-profile-education-heading"><h2>Education System by Stage</h2><div role="group" aria-label="Education stage" class="sa-profile-stage-switch"><button type="button" data-profile-stage="ug" aria-pressed="true">After Class 12 (UG)</button><button type="button" data-profile-stage="pg" aria-pressed="false">After Graduation (PG)</button></div></div>
            <ul class="sa-profile-stage-list" data-profile-stage-panel="ug">${country.educationSystem.afterClass12.map(item=>`<li>${escapeHTML(item)}</li>`).join("")}</ul>
            <ul class="sa-profile-stage-list" data-profile-stage-panel="pg" hidden>${country.educationSystem.afterGraduation.map(item=>`<li>${escapeHTML(item)}</li>`).join("")}</ul>
            <details class="sa-profile-edu-extra"><summary>Research pathways and system notes</summary><div class="sa-columns">${miniList("Research",country.educationSystem.research)}${miniList("System notes",country.educationSystem.notes)}</div></details>
          </section>
          <section class="sa-detail-block">
            <h2>Application Intakes</h2>
            <div class="sa-grid sa-profile-intakes">${country.intakes.map(intake => `
              <article class="sa-card" data-intake-status="${escapeAttribute(intake.status)}">
                <span class="sa-tag sa-blue">${escapeHTML(intake.status)}</span>
                <h3>${escapeHTML(intake.name)}</h3>
                <p>${escapeHTML(intake.typicalMonths)}</p>
                <p class="sa-note">Final deadline is program-specific and must be checked on the university page.</p>
              </article>
            `).join("")}</div>
          </section>
          ${countryCitiesSection(country)}
          </div>
          <div class="sa-profile-panel" data-profile-panel="universities">
          <section class="sa-detail-block" id="country-universities">
            <div class="sa-section-head sa-section-head-compact"><div><span class="sa-kicker">Official university routes</span><h2>Universities in ${escapeHTML(country.name)}</h2><p>${countryUniversities(country).length} listed institutions. This is not a ranking or a guarantee of admission.</p></div>
              <a class="sa-button" href="${escapeAttribute(countryHubUrl(country,"universities"))}">Browse &amp; compare universities</a></div>
            <div class="sa-profile-uni-filters"><label>Type<select id="profileUniType"><option value="all">All types (${countryUniversities(country).length})</option>${[...new Set(countryUniversities(country).map(u=>u.type))].map(type=>`<option value="${escapeAttribute(type)}">${escapeHTML(type)} (${countryUniversities(country).filter(u=>u.type===type).length})</option>`).join("")}</select></label><label>Search<input id="profileUniQuery" type="search" placeholder="Search uni, city, field..."></label></div>
            <p id="profileUniCount" class="sa-note" role="status"></p>
            <div class="sa-profile-universities">${countryUniversities(country).map(u=>`<article data-uni-type="${escapeAttribute(u.type)}" data-uni-search="${escapeAttribute([u.officialName,u.city,...u.popularDegreeCategories].join(" ").toLowerCase())}"><div class="sa-profile-uni-head"><div><h3>${escapeHTML(u.officialName)}</h3><p>${escapeHTML(u.city)}</p></div><span class="sa-profile-uni-type" data-public="${/public/i.test(u.type)}">${escapeHTML(u.type)}</span></div><div class="sa-profile-degree-chips">${u.popularDegreeCategories.map(d=>`<span>${escapeHTML(d)}</span>`).join("")}</div><a class="sa-profile-official-link" href="${escapeAttribute(u.internationalAdmissionsUrl)}" target="_blank" rel="noopener noreferrer">Official Admissions Page ↗</a></article>`).join("")}</div>
          </section>
          </div>
          <div class="sa-profile-panel" data-profile-panel="budget">
          <section class="sa-detail-block" id="country-budget">
            <h2>${escapeHTML(country.shortName||country.name)} Cost &amp; TCS Estimator</h2>
            <p>Replace example defaults with your offer, housing and loan plan. This quick estimate covers tuition and living only.</p>
            <div class="sa-profile-cost-fields">
              <label>Annual tuition (₹ lakh)<input id="profileCostTuition" type="number" min="0" max="10000" step="0.1" value="${country.planningDefaults.annualTuitionInr/100000}"></label>
              <label>Annual living (₹ lakh)<input id="profileCostLiving" type="number" min="0" max="10000" step="0.1" value="${12*country.planningDefaults.monthlyLivingInr/100000}"></label>
              <label>Course duration<select id="profileCostYears">${[1,1.5,2,3,4].map(y=>`<option value="${y}" ${y===2?"selected":""}>${y} ${y===1?"year":"years"}</option>`).join("")}</select></label>
            </div>
            <div class="sa-profile-cost-funding"><label>Prior eligible remittances this year (₹ lakh)<input id="profileCostPrior" type="number" min="0" max="10000" step="0.1" value="0"></label><label>Qualifying education-loan remittance (₹ lakh)<input id="profileCostLoan" type="number" min="0" max="10000" step="0.1" value="0"></label></div>
            <div class="sa-profile-cost-summary" aria-live="polite"><div class="sa-profile-cost-totals"><div><span>Per-year estimate</span><strong id="profileAnnual">—</strong></div><div><span>Full programme example</span><strong id="profileFull">—</strong></div><div><span>Illustrative year-1 TCS</span><strong id="profileTcs">—</strong></div></div><div class="sa-profile-budget-bar"><span id="profileCostShare" style="width:0%"></span></div><p id="profileCostBreakdown"></p></div>
            <p class="sa-note" id="profileCostStatus">Not a fee quote or tax advice. The full calculator includes one-off charges, inflation, reserve, cash flow and funding. Confirm remittance classification with your bank.</p>
            <a class="sa-button sa-profile-cta" href="${escapeAttribute(countryHubUrl(country,"cost"))}">Calculate full ₹ cost →</a>
          </section>
          ${courseFeeCountrySection(country)}
          ${detailCardSection("Budget, scholarships and affordability", country.budgetGuidance)}
          </div>
          <div class="sa-profile-panel" data-profile-panel="visa">
          <section class="sa-detail-block" id="visa-work-cost">
            <h2>Visa, work and cost boundaries</h2>
            <div class="sa-columns">
              ${noticeBlock(country.visa.name, country.visa.sourceLimitedNotice)}
              ${noticeBlock("Work while studying and after graduation", `${country.work.duringStudy} ${country.work.afterGraduation}`)}
            </div>
          </section>
          ${visaDecisionDetailSection(country)}
          ${detailCardSection("Visa and status checkpoints", country.visaStatusGuidance)}
          ${detailCardSection("Work, internships and career planning", country.workCareerGuidance)}
          </div>
          <div class="sa-profile-panel" data-profile-panel="roadmap" id="country-roadmap">
          ${detailListSection("Student questions answered on this page", country.studentQueryMap)}
          ${detailCardSection("Study routes by student stage", country.studyLevelGuidance)}
          <section class="sa-detail-block"><h2>Application Timeline</h2><div class="sa-profile-timeline">${country.applicationPlan.map((stage,i)=>`<article><span>Step ${i+1}</span><h3>${escapeHTML(stage.title)}</h3><ul>${stage.items.map(item=>`<li>${escapeHTML(item)}</li>`).join("")}</ul></article>`).join("")}</div></section>
          <section class="sa-detail-block"><div class="sa-profile-doc-heading"><div><h2>Interactive Document Checklist</h2><p>Track what you already have ready, for this visit only.</p></div><output id="profileDocsCount" aria-live="polite">0 / ${country.documentGuidance.reduce((sum,group)=>sum+group.items.length,0)} ready</output></div><progress id="profileDocsProgress" value="0" max="${country.documentGuidance.reduce((sum,group)=>sum+group.items.length,0)}" aria-label="Documents marked ready"></progress><div class="sa-profile-docs">${country.documentGuidance.flatMap(group=>group.items.map(item=>`<label><input type="checkbox" data-profile-doc><span><strong>${escapeHTML(group.title)}</strong>${escapeHTML(item)}</span></label>`)).join("")}</div></section>
          ${detailListSection("Common mistakes to avoid", country.commonMistakes)}
          </div>
          <div class="sa-profile-panel" data-profile-panel="faq" id="country-faq"><section class="sa-detail-block"><div class="sa-profile-faq-head"><h2>Student FAQs — ${escapeHTML(country.shortName||country.name)}</h2><input id="profileFaqSearch" aria-label="Search FAQs" type="search" placeholder="Search FAQs..."></div><div class="sa-faq-list">${country.studentFaqs.map(faq=>`<details class="sa-faq-item"><summary>${escapeHTML(faq.question)}</summary><p>${escapeHTML(faq.answer)}</p></details>`).join("")}</div><p id="profileFaqCount" class="sa-note" role="status"></p></section></div>
        </article>
        <aside class="sa-detail-aside">
          <section class="sa-profile-side-card">
            <div class="sa-profile-side-heading"><h2>Official ${escapeHTML(country.shortName||country.name)} Sources</h2><span>Official links</span></div>
            <details class="sa-profile-source-details" open><summary>Official links (${country.sourceIds.filter(id=>sourceById(id)).length})</summary>
              ${sourceLinks(country.sourceIds)}
            </details>
            <div class="sa-alert"><strong>Source boundary:</strong> Use the official sources for visa, financial proof, work rights and current application rules. Confirm current requirements before paying deposits.</div>
          </section>
          <section class="sa-profile-side-card sa-profile-side-actions">
            <h2>Plan your next step</h2>
            <a class="sa-button" href="#popular-cities">Popular Cities</a>
            <a class="sa-button" href="/study-abroad/country-comparison/">Compare Countries</a>
            <a class="sa-ghost" href="${escapeAttribute(countryHubUrl(country,"cost"))}">Estimate cost</a>
          </section>
        </aside>
      </div>
    </section>
  `;
  initializeCountryProfile(root,country);
}

function renderUniversities(root) {
  const universityCount = studyAbroadData.universities.length;
  root.innerHTML = `
    ${hero({
      kicker: "Universities Abroad",
      title: "Official-source routes for universities Indian students apply to.",
      lead: `Browse ${universityCount} official university and institution application routes across the 12 priority study destinations. Filter by country, popular degree category and study level before opening the official admissions page.`,
      panelTitle: "University fields",
      panelItems: ["Official identity and country", "International admissions route", "Popular degree categories", "Official programme-fee highlight where verified", "Program and fee source boundary", "Application URL"]
    })}
    <section class="sa-section"><div class="sa-shell">
      <div class="sa-section-head">
        <div>
          <span class="sa-kicker">Degree categories</span>
          <h2>Browse official links by popular degrees</h2>
          <p>These tags help students shortlist application routes for common Indian-student interests. Final program availability, entry requirements, fees and deadlines still belong to the official university page.</p>
        </div>
      </div>
      ${universityCategoryChips()}
      ${universityFiltersHtml()}
      <div id="universityResultMeta" class="sa-result-meta" aria-live="polite"></div>
      <div id="universityResults" class="sa-grid" aria-live="polite"></div>
    </div></section>
  `;
  initializeUniversityFilters();
}

function renderCourses(root) {
  root.innerHTML = `
    ${hero({
      kicker: "Courses Abroad",
      title: "Connect course choice to countries, exams and careers.",
      lead: "Course pathways show where a field is commonly explored, which exams may appear, and which existing Scholyn career domains should connect next.",
      panelTitle: "Program record blueprint",
      panelItems: ["Level and duration", "Intake and deadline", "Tuition and scholarship source", "English and academic requirements", "Official application URL"]
    })}
    <section class="sa-section"><div class="sa-shell">
      ${courseFeePlanningSection()}
      ${officialProgrammeFeeSection({
        kicker: "Verified programmes",
        title: "Official programme and fee records",
        lead: "These records store exact programme-fee evidence where an official university page or fee schedule was verified. They are examples to compare, not a substitute for checking the selected intake before applying."
      })}
      ${filtersHtml("courseSearch", "Search Computer Science, MBA, Design, Engineering...", false)}
      <div id="courseResults" class="sa-grid" aria-live="polite"></div>
    </div></section>
  `;
  initializeCourseFilters();
}

function renderScholarships(root) {
  root.innerHTML = `
    ${hero({
      kicker: "Scholarship Library",
      title: "Find official scholarship routes without stale award claims.",
      lead: "Scholarship records point to official providers and keep amounts, deadlines and eligibility source-limited until verified from the provider.",
      panelTitle: "Scholarship fields",
      panelItems: ["Provider", "Country and level", "Indian student eligibility", "Funding type", "Official source", "Last verified"]
    })}
    <section class="sa-section"><div class="sa-shell">
      <div id="scholarshipResults" class="sa-grid">${studyAbroadData.scholarships.map(scholarshipCard).join("")}</div>
    </div></section>
  `;
}

function renderExams(root) {
  const grouped = groupBy(studyAbroadData.exams, exam => exam.category);
  root.innerHTML = `
    ${hero({
      kicker: "Exam Integration",
      title: "Connect IELTS, TOEFL, SAT, GRE, GMAT and specialist exams to study-abroad choices.",
      lead: "The Study Abroad Library links into Scholyn's existing Exam Library instead of duplicating complete exam guides.",
      panelTitle: "Exam relationships",
      panelItems: ["Official exam provider", "Countries where the test is commonly checked", "University acceptance boundary", "Fee and score-reporting source"]
    })}
    <section class="sa-section"><div class="sa-shell">
      ${[...grouped.entries()].map(([category, exams]) => `
        <div class="sa-section-head"><div><span class="sa-kicker">${escapeHTML(category)}</span><h2>${escapeHTML(category)} tests</h2></div></div>
        <div class="sa-grid">${exams.map(examCard).join("")}</div>
      `).join("")}
    </div></section>
  `;
}

function renderVisas(root) {
  const records = studyAbroadData.visaDecisionRecords || [];
  root.innerHTML = `
    ${hero({
      kicker: "Visa Library",
      title: "Country-specific student visa routes for Indian applicants.",
      lead: "Each visa record separates the official sequence, document checklist, fee boundary, work boundary and post-study boundary, so students know exactly what must be checked on government sources before applying.",
      panelTitle: "Visa record fields",
      panelItems: ["Visa name", "Who needs it", "Eligibility", "Documents", "Financial proof", "Work rights", "Official immigration source"]
    })}
    <section class="sa-section"><div class="sa-shell">
      <div class="sa-grid">${records.length ? records.map(visaDecisionCard).join("") : studyAbroadData.countries.map(country => visaCard(country)).join("")}</div>
    </div></section>
  `;
}

function renderCities(root) {
  root.innerHTML = `
    ${hero({
      kicker: "City Library",
      title: "Choose a country, then explore its popular student cities.",
      lead: "City planning now sits inside each country profile, so students can understand visa, cost, weather, intakes and official university routes before comparing locations.",
      panelTitle: "City flow",
      panelItems: ["Open country profile", "Review visa, weather and cost", "Tap popular cities", "Compare city-level fit", "Open matching university routes", "Verify official admissions pages"]
    })}
    <section class="sa-section"><div class="sa-shell">
      <div class="sa-section-head">
        <div>
          <span class="sa-kicker">Country first</span>
          <h2>Popular student cities are grouped under each destination</h2>
          <p>Open a country to see its full study guide first, then jump to the popular cities in that country with city fit, weather planning, cost boundaries and matching university-route links.</p>
        </div>
      </div>
      <div class="sa-grid">${studyAbroadData.countries.map(countryCityGatewayCard).join("")}</div>
    </div></section>
  `;
}

function renderApplicationProcess(root) {
  renderGuide(root, "Study Abroad Application Process", "Follow the complete student journey from course direction to arrival and registration.", studyAbroadData.applicationJourney);
}

function renderCostCalculator(root) {
  root.innerHTML = `
    ${hero({
      kicker: "Cost Calculator",
      title: "Estimate first-year and total study-abroad cost.",
      lead: "Use editable numbers for tuition, scholarship, living, visa, insurance and travel. Defaults are planning baselines, not official fee claims.",
      panelTitle: "Cost components",
      panelItems: ["Tuition", "Scholarship deduction", "Living cost", "Visa and insurance", "Travel", "Total duration"]
    })}
    <section class="sa-section"><div class="sa-shell">
      <div class="sa-tool">
        <h2>Study Abroad Cost Calculator</h2>
        <div class="sa-tool-grid">
          ${countrySelect("costCountry")}
          ${inputField("courseName", "Course or program", "MSc Data Science")}
          ${numberField("tuition", "Annual tuition in INR", "")}
          ${numberField("scholarship", "Annual scholarship in INR", "0")}
          ${numberField("living", "Monthly living cost in INR", "")}
          ${numberField("visaTravel", "Visa, insurance and travel in INR", "")}
          ${numberField("duration", "Program duration in years", "1")}
          <label>Accommodation type<select id="accommodation"><option value="1">Shared or standard</option><option value="1.18">Private rental</option><option value="0.9">University housing estimate</option></select></label>
        </div>
        <button class="sa-button" id="calculateCost" type="button">Calculate Cost</button>
        <div id="costResult" class="sa-result" hidden></div>
        <p class="sa-note">Planning estimate only. Confirm tuition, deposits, visa fees, insurance and living-cost proof from official university and government sources.</p>
      </div>
      ${feePlanningEvidenceSection()}
    </div></section>
  `;
  initializeCostCalculator();
}

function renderFees(root) {
  root.innerHTML = `
    ${hero({
      kicker: "Fees and Budget",
      title: "Build a source-backed study-abroad budget before applying.",
      lead: "For Indian students, fees are not one number. Tuition, deposits, visa charges, health cover, living-cost proof, travel and scholarship assumptions all need separate official evidence.",
      panelTitle: "Fee proof model",
      panelItems: ["Official programme fee", "Mandatory university charges", "Visa and healthcare fees", "Living-cost proof", "Scholarship evidence", "Exchange buffer"]
    })}
    <section class="sa-section"><div class="sa-shell">
      ${feePlanningEvidenceSection()}
      ${officialProgrammeFeeSection({
        kicker: "Official fee records",
        title: "Verified tuition evidence by country",
        lead: "Use these source-backed programme records to understand how tuition is published across countries. Add visa funds, deposits, health cover, living cost and exchange buffer before deciding affordability."
      })}
      ${courseFeePlanningSection()}
      <div class="sa-card-actions" style="margin-top:18px">
        <a class="sa-button" href="/study-abroad/cost-calculator/">Open Cost Calculator</a>
        <a class="sa-ghost" href="/study-abroad/universities/">Find Official University Routes</a>
      </div>
    </div></section>
  `;
}

function renderCountryComparison(root) {
  root.innerHTML = `
    ${hero({
      kicker: "Country Comparison",
      title: "Compare up to three study destinations side by side.",
      lead: "Use this as a first shortlist screen before opening detailed country, university and visa records.",
      panelTitle: "Compare factors",
      panelItems: ["Degree duration", "Tuition planning range", "Living cost", "Intakes", "Visa route", "Work and careers"]
    })}
    <section class="sa-section"><div class="sa-shell">
      <div class="sa-tool">
        <h2>Select countries</h2>
        <div class="sa-tool-grid">
          ${countrySelect("compareA", "United Kingdom")}
          ${countrySelect("compareB", "Canada")}
          ${countrySelect("compareC", "Germany")}
        </div>
        <button class="sa-button" id="compareCountries" type="button">Compare Countries</button>
      </div>
      <div id="comparisonTable" class="sa-table-wrap" style="margin-top:16px;"></div>
    </div></section>
  `;
  initializeCountryComparison();
}

function renderEligibilityChecker(root) {
  root.innerHTML = `
    ${hero({
      kicker: "Eligibility Checker",
      title: "Check broad study-abroad fit before shortlisting programs.",
      lead: "This tool gives directional categories from transparent assumptions. It is not an admission decision and does not replace university review.",
      panelTitle: "Student profile inputs",
      panelItems: ["Qualification", "Marks or CGPA", "English test status", "Budget", "Preferred level", "Preferred countries"]
    })}
    <section class="sa-section"><div class="sa-shell">
      <div class="sa-tool">
        <h2>Study Abroad Eligibility Checker</h2>
        <div class="sa-tool-grid">
          <label>Current qualification<select id="qualification"><option>Class 12</option><option>Undergraduate degree</option><option>Working professional</option></select></label>
          <label>Target level<select id="targetLevel"><option>Bachelor's</option><option>Master's</option><option>MBA</option><option>PhD</option></select></label>
          ${numberField("marks", "Marks or equivalent percentage", "75")}
          <label>English test status<select id="englishStatus"><option value="ready">Score ready</option><option value="planned">Planned</option><option value="not-started">Not started</option></select></label>
          ${numberField("budget", "Family budget per year in INR", "2500000")}
          <label>Preferred course<input id="preferredCourse" type="text" value="Finance"></label>
        </div>
        <button class="sa-button" id="checkEligibility" type="button">Check Fit</button>
        <div id="eligibilityResult" class="sa-result" hidden></div>
      </div>
    </div></section>
  `;
  initializeEligibilityChecker();
}

function renderPlanner(root) {
  root.innerHTML = `
    ${hero({
      kicker: "Application Planner",
      title: "Generate a backward study-abroad timeline.",
      lead: "Choose target intake and study level to see the major planning stages from research through visa and pre-departure.",
      panelTitle: "Planner connects",
      panelItems: ["Career and course research", "Tests and documents", "Applications", "Scholarships", "Visa", "Pre-departure"]
    })}
    <section class="sa-section"><div class="sa-shell">
      <div class="sa-tool">
        <h2>Application Timeline Generator</h2>
        <div class="sa-tool-grid">
          <label>Target intake<select id="targetIntake"><option>September</option><option>January</option><option>May</option></select></label>
          ${numberField("targetYear", "Target intake year", "2028")}
          <label>Study level<select id="plannerLevel"><option>Bachelor's</option><option>Master's</option><option>MBA</option><option>PhD</option></select></label>
          ${countrySelect("plannerCountry", "united-kingdom")}
        </div>
        <button class="sa-button" id="generateTimeline" type="button">Generate Timeline</button>
        <div id="timelineResult" class="sa-result" hidden></div>
      </div>
    </div></section>
  `;
  initializePlanner();
}

function renderUniversityComparison(root) {
  root.innerHTML = `
    ${hero({
      kicker: "University Comparison",
      title: "Compare starter international university records.",
      lead: "This first release compares source routes and identity data. Fees, requirements and deadlines remain official-source fields for the next enrichment pass.",
      panelTitle: "Comparison fields",
      panelItems: ["Country", "City", "Type", "Official website", "Admissions route", "Source boundary"]
    })}
    <section class="sa-section"><div class="sa-shell"><div class="sa-table-wrap">${universityTable(studyAbroadData.universities)}</div></div></section>
  `;
}

function renderAfter12Guide(root) {
  renderGuide(root, "Study Abroad After Class 12", "Plan undergraduate study abroad by stream, country, course, exams, documents and budget.", [
    "Map your stream to international course families: science, commerce, humanities, design, PCM, PCB and interdisciplinary routes.",
    "Check whether the destination accepts Indian Class 12 directly or requires foundation, pathway or additional subject preparation.",
    "Start English tests, portfolio or SAT planning early only when the target country and university require them.",
    "Use the country library to compare degree duration, cost, intakes and visa-source boundaries."
  ]);
}

function renderAfterGraduationGuide(root) {
  renderGuide(root, "Study Abroad After Graduation", "Plan master's, MBA, graduate diploma and research pathways after an Indian undergraduate degree.", [
    "Match your undergraduate credits, subjects and CGPA to official program requirements.",
    "Check whether a three-year Indian degree is accepted by the target university and program.",
    "Plan GRE, GMAT, portfolio or work-experience evidence only where the official program requires it.",
    "Compare net cost using tuition, scholarships, living cost and program duration."
  ]);
}

function renderDocumentsGuide(root) {
  renderGuide(root, "Study Abroad Document Checklist", "Understand the documents students commonly need for international applications, scholarships and visas.", studyAbroadData.documentChecklist.map(item => `${item}: prepare the official version and check whether the university or visa route needs attestation, translation or upload format.`));
}

function renderApplicationResources(root) {
  renderGuide(root, "SOP, LOR, CV and Application Resources", "Prepare the writing and evidence package for country and university applications.", [
    "SOP or personal statement: explain academic direction, fit, evidence and goals without copying generic templates.",
    "LOR: choose academic or professional recommenders who can provide specific evidence.",
    "CV: keep education, projects, internships, leadership and technical skills easy to scan.",
    "Portfolio: follow the official program format, file-size and content rules.",
    "Scholarship essays: answer the exact award criteria and keep funding claims source-backed."
  ]);
}

function renderGuide(root, title, lead, points) {
  root.innerHTML = `
    ${hero({
      kicker: "Study Abroad Guide",
      title,
      lead,
      panelTitle: "Use with",
      panelItems: ["Country profiles", "Course pathways", "Cost calculator", "Eligibility checker", "Application planner"]
    })}
    <section class="sa-section"><div class="sa-shell">
      <div class="sa-grid">${points.map((point, index) => `
        <article class="sa-card">
          <span class="sa-tag sa-blue">Step ${index + 1}</span>
          <p>${escapeHTML(point)}</p>
        </article>
      `).join("")}</div>
    </div></section>
  `;
}

function hero({ kicker, title, lead, panelTitle, panelItems }) {
  return `
    <section class="sa-hero">
      <div class="sa-shell sa-hero-grid">
        <div>
          <span class="sa-kicker"><i class="bi bi-globe2"></i> ${escapeHTML(kicker)}</span>
          <h1>${escapeHTML(title)}</h1>
          <p class="sa-lead">${escapeHTML(lead)}</p>
          <div class="sa-search">
            <i class="bi bi-search"></i>
            <input id="studyAbroadGlobalSearch" type="search" placeholder="Search countries, courses, scholarships, visas or exams">
            <button class="sa-button" id="studyAbroadGlobalSearchBtn" type="button">Search</button>
          </div>
        </div>
        <aside class="sa-hero-card">
          <h2>${escapeHTML(panelTitle)}</h2>
          <ul class="sa-journey">${panelItems.slice(0, 7).map((item, index) => `<li><span>${index + 1}</span>${escapeHTML(item)}</li>`).join("")}</ul>
        </aside>
      </div>
    </section>
  `;
}

function statsBand() {
  return `
    <section class="sa-band"><div class="sa-shell sa-stat-grid">
      ${stat(studyAbroadData.countries.length, "Priority countries")}
      ${stat(studyAbroadData.universities.length, "Official university routes")}
      ${stat(studyAbroadData.officialProgrammeFeeRecords?.length || 0, "Official programme-fee records")}
      ${stat(studyAbroadData.programPathways.length, "Course pathways")}
      ${stat(studyAbroadData.sources.length, "Official sources")}
    </div></section>
  `;
}

function stat(number, label) {
  return `<article class="sa-stat"><strong>${escapeHTML(number)}</strong><span>${escapeHTML(label)}</span></article>`;
}

function sectionCard(section) {
  return `
    <article class="sa-card">
      <span class="sa-tag sa-blue">${escapeHTML(section.purpose)}</span>
      <h3>${escapeHTML(section.title)}</h3>
      <p>Open the ${escapeHTML(section.title.toLowerCase())} area and continue the student decision journey.</p>
      <div class="sa-card-actions"><a class="sa-ghost" href="${escapeAttribute(section.path)}">Open <i class="bi bi-arrow-right"></i></a></div>
    </article>
  `;
}

function countryCard(country) {
  return `
    <article class="sa-card sa-country-directory-card" data-search="${escapeAttribute(searchText([country.name, country.shortName, country.majorStudentCities, country.popularFields]))}">
      <img class="sa-country-directory-watermark" src="${escapeAttribute(countryFlagUrl(country))}" alt="" aria-hidden="true">
      <div class="sa-tags"><span class="sa-tag sa-blue">${escapeHTML(country.flagCode)} · ${escapeHTML(country.currency)} · ${countryUniversities(country).length} universities</span></div>
      <div class="sa-country-directory-title"><img src="${escapeAttribute(countryFlagUrl(country))}" alt="" width="44" height="29"><h3>${escapeHTML(country.name)}</h3></div>
      ${countryProfileBudget(country)}
      <p>${escapeHTML(country.overview)}</p>
      <div class="sa-tags">${country.popularFields.slice(0, 4).map(field => `<span class="sa-tag sa-amber">${escapeHTML(field)}</span>`).join("")}</div>
      <div class="sa-card-actions">
        <a class="sa-button" href="/study-abroad/countries/${escapeAttribute(country.slug)}/">View Country</a>
        <a class="sa-ghost" href="/study-abroad/countries/${escapeAttribute(country.slug)}/#popular-cities">Popular Cities</a>
        <a class="sa-ghost" href="/study-abroad/country-comparison/">Compare</a>
      </div>
    </article>
  `;
}

function countryCitiesSection(country) {
  const rows = countryCityRows(country);
  if (!rows.length) return "";
  return `
    <section class="sa-detail-block" id="popular-cities">
      <div class="sa-section-head sa-section-head-compact">
        <div>
          <span class="sa-kicker">City shortlist</span>
          <h2>Popular cities in ${escapeHTML(country.name)}</h2>
          <p>Use these city cards after reading the country profile. They connect city choice to weather planning, living-cost boundaries, popular fields and official university routes already indexed for ${escapeHTML(country.name)}.</p>
        </div>
        <a class="sa-ghost" href="${escapeAttribute(universitySearchUrl(country.id))}">View All ${escapeHTML(country.shortName || country.name)} Universities</a>
      </div>
      <div class="sa-grid">${rows.map(cityPlanningCard).join("")}</div>
    </section>
  `;
}

function countryCityGatewayCard(country) {
  const rows = countryCityRows(country);
  const cityList = rows.map(row => row.city);
  return `
    <article class="sa-card">
      <div class="sa-tags"><span class="sa-tag sa-blue">${escapeHTML(country.flagCode)}</span><span class="sa-tag">${escapeHTML(cityList.length)} cities</span></div>
      <h3>Popular cities in ${escapeHTML(country.name)}</h3>
      <p>Start with the ${escapeHTML(country.name)} country guide, then compare city fit for climate, cost planning, fields and official university routes.</p>
      <div class="sa-city-list">${cityList.map(city => `<span>${escapeHTML(city)}</span>`).join("")}</div>
      <dl class="sa-city-facts">
        ${cityFact("Weather planning", country.climate)}
        ${cityFact("Cost planning", country.costProfile.monthlyLivingPlanningRange)}
        ${cityFact("Official routes", `${countryUniversities(country).length} university routes indexed for this country`)}
      </dl>
      <div class="sa-card-actions">
        <a class="sa-button" href="/study-abroad/countries/${escapeAttribute(country.slug)}/#popular-cities">Open Popular Cities</a>
        <a class="sa-ghost" href="/study-abroad/countries/${escapeAttribute(country.slug)}/">Study in ${escapeHTML(country.shortName || country.name)}</a>
      </div>
    </article>
  `;
}

function cityPlanningCard(row) {
  const universityNames = row.universities.map(university => university.officialName);
  const universitySummary = universityNames.length
    ? universityNames.slice(0, 3).join(", ")
    : `Open all ${row.country.name} university routes and verify city or campus location on the official admissions page.`;
  return `
    <article class="sa-card sa-city-card" data-search="${escapeAttribute(searchText([row.city, row.country.name, row.fields, universityNames]))}">
      <span class="sa-tag sa-blue">${escapeHTML(row.country.name)}</span>
      <h3>Study in ${escapeHTML(row.city)}</h3>
      <p>${escapeHTML(row.city)} is a popular student-city option inside the ${escapeHTML(row.country.name)} study plan. Compare city fit after checking visa route, weather, costs and official university pages.</p>
      <dl class="sa-city-facts">
        ${cityFact("Popular fields", row.fields.slice(0, 4).join(", "))}
        ${cityFact("Cost planning", row.cost)}
        ${cityFact("Weather", row.climate)}
        ${cityFact("Transport check", "Compare airport access, local transit, housing commute and late-evening safety around shortlisted campuses.")}
        ${cityFact("University routes", universitySummary)}
      </dl>
      <div class="sa-card-actions">
        <a class="sa-button" href="${escapeAttribute(universitySearchUrl(row.country.id, row.city))}">Find Universities</a>
        <a class="sa-ghost" href="/study-abroad/countries/${escapeAttribute(row.country.slug)}/">Country Guide</a>
      </div>
    </article>
  `;
}

function cityFact(label, value) {
  return `<div><dt>${escapeHTML(label)}</dt><dd>${escapeHTML(value)}</dd></div>`;
}

function countryCityRows(country) {
  const universities = countryUniversities(country);
  return country.majorStudentCities.map(city => ({
    city,
    country,
    fields: country.popularFields,
    cost: country.costProfile.monthlyLivingPlanningRange,
    climate: country.climate,
    universities: universities.filter(university => cityMatchesUniversity(city, country.id, university)).slice(0, 4)
  }));
}

function countryUniversities(country) {
  return studyAbroadData.universities.filter(university => university.countryId === country.id);
}

function cityMatchesUniversity(city, countryId, university) {
  const campusCity = normalizeCityTerm(university.city);
  return cityAliasTerms(city, countryId).some(term => campusCity.includes(term) || term.includes(campusCity));
}

function cityAliasTerms(city, countryId) {
  const aliasMap = {
    "usa:san francisco bay area": ["san jose", "san francisco", "bay area", "berkeley", "palo alto"],
    "usa:new york": ["new york city"]
  };
  const baseTerms = [city, ...city.split("/"), ...(aliasMap[`${countryId}:${String(city).toLowerCase()}`] || [])];
  return [...new Set(baseTerms.map(normalizeCityTerm).filter(term => term.length > 2))];
}

function normalizeCityTerm(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function universitySearchUrl(countryId, city = "") {
  const params = new URLSearchParams();
  params.set("country", countryId);
  if (city) params.set("search", city);
  return `/study-abroad/universities/?${params.toString()}`;
}

function universityCard(university) {
  const country = countryById(university.countryId);
  const degreeTags = (university.popularDegreeCategories || []).slice(0, 5);
  const levels = university.applicationLevels || [];
  const criticalFields = university.studentCriticalFields || [];
  const programmeFeeHighlights = programmeFeeRecordsForUniversity(university.id).slice(0, 1);
  return `
    <article class="sa-card" data-search="${escapeAttribute(searchText([university.officialName, university.city, country?.name, university.type, degreeTags, levels, programmeFeeHighlights.map(record => [record.programmeName, record.tuition?.amountText])]))}">
      <span class="sa-tag sa-blue">${escapeHTML(country?.name || university.countryId)}</span>
      <h3>${escapeHTML(university.officialName)}</h3>
      <p>${escapeHTML(university.city)} · ${escapeHTML(university.type)}</p>
      <div class="sa-tags">${degreeTags.map(category => `<span class="sa-tag">${escapeHTML(category)}</span>`).join("")}</div>
      ${programmeFeeHighlights.map(programmeFeeHighlight).join("")}
      <p class="sa-card-meta">${levels.map(level => escapeHTML(level)).join(" / ")}</p>
      ${criticalFields.length ? `<ul class="sa-check-list sa-compact-list">${criticalFields.slice(0, 4).map(field => `<li>${escapeHTML(field)}</li>`).join("")}</ul>` : ""}
      <p class="sa-note">${escapeHTML(university.officialProgramSourceStatus || "")}</p>
      <p class="sa-note">${escapeHTML(university.officialFeeSourceStatus || "")}</p>
      <p class="sa-note">${escapeHTML(university.sourceLimitedNotice)}</p>
      <div class="sa-card-actions">
        <a class="sa-button" href="${escapeAttribute(university.internationalAdmissionsUrl)}" target="_blank" rel="noopener">Admissions <i class="bi bi-box-arrow-up-right"></i></a>
        <a class="sa-ghost" href="${escapeAttribute(university.officialWebsite)}" target="_blank" rel="noopener">Website</a>
      </div>
    </article>
  `;
}

function courseCard(course) {
  const countries = course.countryIds.map(id => countryById(id)?.shortName || id);
  return `
    <article class="sa-card" data-search="${escapeAttribute(searchText([course.title, countries, course.levels, course.commonRequirements]))}">
      <span class="sa-tag sa-blue">${escapeHTML(course.levels.join(" / "))}</span>
      <h3>${escapeHTML(course.title)}</h3>
      <p>${escapeHTML(countries.join(", "))}</p>
      ${miniList("Common checks", course.commonRequirements)}
      <div class="sa-card-actions">${course.careerLinks.map(link => `<a class="sa-ghost" href="${escapeAttribute(link)}">Career link</a>`).join("")}</div>
    </article>
  `;
}

function scholarshipCard(scholarship) {
  const source = sourceById(scholarship.officialSourceId);
  return `
    <article class="sa-card">
      <span class="sa-tag sa-blue">${escapeHTML(scholarship.provider)}</span>
      <h3>${escapeHTML(scholarship.name)}</h3>
      <p>${escapeHTML(scholarship.studentEligibility)}</p>
      <div class="sa-tags">${scholarship.level.map(level => `<span class="sa-tag">${escapeHTML(level)}</span>`).join("")}</div>
      <p class="sa-note">${escapeHTML(scholarship.sourceLimitedNotice)}</p>
      <div class="sa-card-actions"><a class="sa-button" href="${escapeAttribute(source.url)}" target="_blank" rel="noopener">Official Source</a></div>
    </article>
  `;
}

function examCard(exam) {
  const planning = examPlanningById(exam.id);
  const sourceIds = planning?.officialSourceIds || exam.officialSourceIds || [];
  const countryLabels = (planning?.priorityCountryIds || []).map(id => countryById(id)?.shortName || countryById(id)?.name || id).slice(0, 6);
  return `
    <article class="sa-card">
      <span class="sa-tag sa-blue">${escapeHTML(exam.category)}</span>
      <h3>${escapeHTML(exam.name)}</h3>
      <p>${escapeHTML((planning?.useFor || ["Use Scholyn's Exam Library for the full exam guide, then verify whether a specific university or program accepts or requires the test."]).join(" "))}</p>
      ${countryLabels.length ? `<div class="sa-tags">${countryLabels.map(label => `<span class="sa-tag">${escapeHTML(label)}</span>`).join("")}</div>` : ""}
      ${planning ? `<ul class="sa-check-list sa-compact-list"><li>${escapeHTML(planning.scoreBoundary)}</li><li>${escapeHTML(planning.feeBoundary)}</li><li>${escapeHTML(planning.bookingBoundary)}</li></ul>` : ""}
      ${sourceIds.length ? sourceLinks(sourceIds) : ""}
      <div class="sa-card-actions"><a class="sa-button" href="${escapeAttribute(exam.relatedExamLibraryPath)}">Open Exam Library</a></div>
    </article>
  `;
}

function visaCard(country) {
  return `
    <article class="sa-card">
      <span class="sa-tag sa-blue">${escapeHTML(country.flagCode)}</span>
      <h3>${escapeHTML(country.name)}: ${escapeHTML(country.visa.name)}</h3>
      <p>${escapeHTML(country.visa.sourceLimitedNotice)}</p>
      ${sourceLinks(country.visa.sourceIds)}
      <div class="sa-card-actions"><a class="sa-ghost" href="/study-abroad/countries/${escapeAttribute(country.slug)}/">Open Country Profile</a></div>
    </article>
  `;
}

function visaDecisionCard(record) {
  const country = countryById(record.countryId);
  return `
    <article class="sa-card">
      <span class="sa-tag sa-blue">${escapeHTML(country?.flagCode || record.countryId)}</span>
      <h3>${escapeHTML(country?.name || record.countryId)}: ${escapeHTML(record.visaRoute)}</h3>
      ${titledList("Official sequence", record.officialSequence)}
      ${titledList("Core documents", record.coreDocuments.slice(0, 6))}
      <p class="sa-note">${escapeHTML(record.feeBoundary)}</p>
      <p class="sa-note">${escapeHTML(record.workBoundary)}</p>
      ${sourceLinks(record.sourceIds)}
      <div class="sa-card-actions"><a class="sa-ghost" href="/study-abroad/countries/${escapeAttribute(country?.slug || record.countryId)}/">Open Country Profile</a></div>
    </article>
  `;
}

function toolCard(title, text, path, icon) {
  return `
    <article class="sa-card">
      <span class="sa-tag sa-blue"><i class="bi ${escapeAttribute(icon)}"></i> Tool</span>
      <h3>${escapeHTML(title)}</h3>
      <p>${escapeHTML(text)}</p>
      <div class="sa-card-actions"><a class="sa-button" href="${escapeAttribute(path)}">Open Tool</a></div>
    </article>
  `;
}

function sourcePolicySection() {
  return `
    <section class="sa-section">
      <div class="sa-shell">
        <div class="sa-section-head">
          <div>
            <span class="sa-kicker">Source architecture</span>
            <h2>Official sources control the claims</h2>
            <p>Visas, work rights, fees, scholarships and deadlines are volatile. The library stores source URL, source type, verification date and source-limited boundaries for future enrichment.</p>
          </div>
        </div>
        <div class="sa-grid sa-grid-2">${studyAbroadData.sourcePolicy.tiers.map(tier => `
          <article class="sa-card">
            <span class="sa-tag sa-blue">Tier ${tier.tier}</span>
            <h3>${escapeHTML(tier.name)}</h3>
            <p>${escapeHTML(tier.useFor)}</p>
          </article>
        `).join("")}</div>
      </div>
    </section>
  `;
}

function studentNeedsSection() {
  const needs = studyAbroadData.studentNeedsModel || [];
  if (!needs.length) return "";
  return `
    <section class="sa-section">
      <div class="sa-shell">
        <div class="sa-section-head">
          <div>
            <span class="sa-kicker">India student needs</span>
            <h2>What every study-abroad record must answer</h2>
            <p>The library now tracks the specific decisions Indian students need before they choose a country, university, course, exam plan, visa route and budget.</p>
          </div>
        </div>
        <div class="sa-grid">${needs.map(needCard).join("")}</div>
      </div>
    </section>
  `;
}

function studentJourneySection() {
  const stages = studyAbroadData.indiaStudentDecisionJourney || [];
  if (!stages.length) return "";
  return `
    <section class="sa-section">
      <div class="sa-shell">
        <div class="sa-section-head">
          <div>
            <span class="sa-kicker">Student workflow</span>
            <h2>From India profile to arrival compliance</h2>
            <p>Each step keeps official evidence attached so students can move from shortlisting to visa without relying on stale third-party claims.</p>
          </div>
        </div>
        <div class="sa-grid">${stages.map(stage => `
          <article class="sa-card">
            <h3>${escapeHTML(stage.stage)}</h3>
            <ul>${(stage.actions || []).map(action => `<li>${escapeHTML(action)}</li>`).join("")}</ul>
          </article>
        `).join("")}</div>
      </div>
    </section>
  `;
}

function needCard(need) {
  return `
    <article class="sa-card">
      <span class="sa-tag sa-blue">${escapeHTML(need.id)}</span>
      <h3>${escapeHTML(need.title)}</h3>
      ${titledList("Student checks", need.studentQuestions)}
      ${titledList("Official evidence", need.officialSourceRules)}
      <p class="sa-note">${escapeHTML(need.sourceLimitedBoundary)}</p>
    </article>
  `;
}

function visaDecisionDetailSection(country) {
  const record = visaDecisionByCountry(country.id);
  if (!record) return "";
  return `
    <section class="sa-detail-block">
      <h2>${escapeHTML(country.name)} visa decision record</h2>
      <div class="sa-detail-grid">
        <article class="sa-card">
          <h3>${escapeHTML(record.visaRoute)}</h3>
          ${titledList("Official sequence", record.officialSequence)}
        </article>
        <article class="sa-card">
          <h3>Documents and money</h3>
          ${titledList("Core documents", record.coreDocuments)}
          <p class="sa-note">${escapeHTML(record.financialProofBoundary)}</p>
          <p class="sa-note">${escapeHTML(record.feeBoundary)}</p>
        </article>
        <article class="sa-card">
          <h3>Work, dependants and stay-back</h3>
          <p>${escapeHTML(record.workBoundary)}</p>
          <p>${escapeHTML(record.dependantsBoundary)}</p>
          <p>${escapeHTML(record.postStudyBoundary)}</p>
        </article>
        <article class="sa-card">
          <h3>India applicant checks</h3>
          ${titledList("Before payment", record.indiaStudentNotes)}
          ${sourceLinks(record.sourceIds)}
        </article>
      </div>
    </section>
  `;
}

function courseFeeCountrySection(country) {
  const records = (studyAbroadData.courseFeePlanningRecords || [])
    .filter(record => (record.countryIds || []).includes(country.id))
    .slice(0, 4);
  const officialRecords = programmeFeeRecordsForCountry(country.id);
  if (!records.length) return "";
  return `
    <section class="sa-detail-block">
      <h2>Courses and fee evidence to check for ${escapeHTML(country.name)}</h2>
      <div class="sa-detail-grid">${records.map(courseFeeRecordCard).join("")}</div>
    </section>
    ${officialRecords.length ? officialProgrammeFeeSection({
      countryId: country.id,
      kicker: "Verified in this country",
      title: `Official programme-fee records for ${country.name}`,
      lead: "These are official university programme and fee records already verified for this destination. Use them as source-backed examples before opening more university pages."
    }) : ""}
  `;
}

function courseFeePlanningSection() {
  const records = studyAbroadData.courseFeePlanningRecords || [];
  if (!records.length) return "";
  return `
    <div class="sa-section-head">
      <div>
        <span class="sa-kicker">Course-fee proof</span>
        <h2>Programme and fee evidence by course family</h2>
        <p>These records tell students what must be verified on the official programme page and fee schedule before using any cost number.</p>
      </div>
    </div>
    <div class="sa-grid">${records.map(courseFeeRecordCard).join("")}</div>
  `;
}

function courseFeeRecordCard(record) {
  const countries = (record.countryIds || []).map(id => countryById(id)?.shortName || countryById(id)?.name || id);
  return `
    <article class="sa-card" data-search="${escapeAttribute(searchText([record.title, record.levels, countries]))}">
      <span class="sa-tag sa-blue">${escapeHTML((record.levels || []).join(" / "))}</span>
      <h3>${escapeHTML(record.title)}</h3>
      <p>${escapeHTML(countries.join(", "))}</p>
      ${titledList("Programme evidence", record.programmeEvidenceNeeded)}
      ${titledList("Fee evidence", record.feeEvidenceNeeded)}
      ${titledList("Exam checks", record.examChecks)}
      <p class="sa-note">${escapeHTML(record.sourceLimitedNotice)}</p>
    </article>
  `;
}

function feePlanningEvidenceSection() {
  const model = studyAbroadData.feePlanningModel;
  if (!model) return "";
  return `
    <section class="sa-detail-block">
      <div class="sa-section-head sa-section-head-compact">
        <div>
          <span class="sa-kicker">Official fee evidence</span>
          <h2>${escapeHTML(model.title)}</h2>
          <p>${escapeHTML(model.sourceLimitedNotice)}</p>
        </div>
      </div>
      <div class="sa-grid">${(model.components || []).map(component => `
        <article class="sa-card">
          <span class="sa-tag">${escapeHTML(component.id)}</span>
          <h3>${escapeHTML(component.label)}</h3>
          <p>${escapeHTML(component.studentQuestion)}</p>
          <p><strong>Official proof:</strong> ${escapeHTML(component.officialProof)}</p>
          <p class="sa-note">${escapeHTML(component.sourceLimitedBoundary)}</p>
        </article>
      `).join("")}</div>
      ${titledList("Minimum evidence before applying", model.minimumEvidenceBeforeApply)}
    </section>
  `;
}

function officialProgrammeFeeSection({ countryId = "", universityId = "", kicker = "Official programmes", title = "Official programme-fee records", lead = "", limit = 0 } = {}) {
  let records = programmeFeeRecords();
  if (countryId) records = records.filter(record => record.countryId === countryId);
  if (universityId) records = records.filter(record => record.universityId === universityId);
  if (limit > 0) records = records.slice(0, limit);
  if (!records.length) return "";
  return `
    <section class="sa-detail-block">
      <div class="sa-section-head sa-section-head-compact">
        <div>
          <span class="sa-kicker">${escapeHTML(kicker)}</span>
          <h2>${escapeHTML(title)}</h2>
          ${lead ? `<p>${escapeHTML(lead)}</p>` : ""}
        </div>
      </div>
      <div class="sa-grid">${records.map(officialProgrammeFeeCard).join("")}</div>
    </section>
  `;
}

function officialProgrammeFeeCard(record) {
  const university = universityById(record.universityId);
  const country = countryById(record.countryId);
  const tuition = record.tuition || {};
  const entry = record.entryRequirements || {};
  return `
    <article class="sa-card" data-search="${escapeAttribute(searchText([record.programmeName, record.studyLevel, record.courseFamilyId, university?.officialName, country?.name, tuition.amountText]))}">
      <div class="sa-tags">
        <span class="sa-tag sa-blue">${escapeHTML(country?.name || record.countryId)}</span>
        <span class="sa-tag">${escapeHTML(record.studyLevel)}</span>
      </div>
      <h3>${escapeHTML(record.programmeName)}</h3>
      <p><strong>${escapeHTML(university?.officialName || record.universityId)}</strong> · ${escapeHTML(record.campus || university?.city || "")}</p>
      <dl class="sa-city-facts">
        ${cityFact("Duration", record.duration)}
        ${cityFact("Intake", record.intake)}
        ${cityFact("Tuition", tuition.amountText || "Official fee boundary stored")}
        ${cityFact("Fee period", [tuition.period, tuition.academicYear].filter(Boolean).join(" · "))}
      </dl>
      ${titledList("Entry boundary", [entry.academic, entry.english, entry.entranceExam].filter(Boolean))}
      ${titledList("India applicant notes", record.indiaApplicantNotes)}
      <p class="sa-note">${escapeHTML(tuition.sourceBoundary || record.sourceLimitedNotice)}</p>
      <p class="sa-note">${escapeHTML(record.sourceLimitedNotice)}</p>
      ${sourceLinks(record.sourceIds)}
    </article>
  `;
}

function programmeFeeHighlight(record) {
  const tuition = record.tuition || {};
  return `
    <div class="sa-fee-highlight">
      <strong>${escapeHTML(record.programmeName)}</strong>
      <span>${escapeHTML(record.studyLevel)} · ${escapeHTML(tuition.amountText || "Official fee evidence stored")}</span>
    </div>
  `;
}

function programmeFeeRecords() {
  return studyAbroadData.officialProgrammeFeeRecords || [];
}

function programmeFeeRecordsForCountry(countryId) {
  return programmeFeeRecords().filter(record => record.countryId === countryId);
}

function programmeFeeRecordsForUniversity(universityId) {
  return programmeFeeRecords().filter(record => record.universityId === universityId);
}

function visaDecisionByCountry(countryId) {
  return (studyAbroadData.visaDecisionRecords || []).find(record => record.countryId === countryId);
}

function examPlanningById(examId) {
  return (studyAbroadData.examPlanningRecords || []).find(record => record.examId === examId);
}

function universityCategoryChips() {
  const priorityCategories = [
    "Computer Science",
    "Engineering",
    "Business",
    "Data Science",
    "Health Sciences",
    "Design",
    "Law",
    "Hospitality",
    "Public Policy",
    "Architecture"
  ];
  const counts = universityDegreeCategoryCounts();
  return `
    <div class="sa-chip-row" id="universityCategoryChips">
      <button class="sa-chip active" type="button" data-university-degree="">All degrees</button>
      ${priorityCategories.filter(category => counts.get(category)).map(category => `
        <button class="sa-chip" type="button" data-university-degree="${escapeAttribute(category)}">${escapeHTML(category)} <span>${counts.get(category)}</span></button>
      `).join("")}
    </div>
  `;
}

function universityFiltersHtml() {
  return `
    <div class="sa-filter-bar">
      <input id="universitySearch" type="search" placeholder="Search university, country, city or degree">
      <select id="countryFilter"><option value="">All countries</option>${countryOptions()}</select>
      <select id="degreeFilter"><option value="">All degree categories</option>${universityDegreeOptions()}</select>
      <select id="levelFilter"><option value="">All study levels</option>${universityLevelOptions()}</select>
    </div>
  `;
}

function filtersHtml(inputId, placeholder, includeField) {
  return `
    <div class="sa-filter-bar">
      <input id="${escapeAttribute(inputId)}" type="search" placeholder="${escapeAttribute(placeholder)}">
      <select id="countryFilter"><option value="">All countries</option>${countryOptions()}</select>
      ${includeField ? `<select id="fieldFilter"><option value="">All fields</option>${fieldOptions()}</select>` : `<select id="fieldFilter"><option value="">All levels/fields</option>${fieldOptions()}</select>`}
      <select id="intakeFilter"><option value="">All intakes</option><option>September</option><option>January</option><option>May</option><option>Fall</option><option>Spring</option><option>Winter</option></select>
    </div>
  `;
}

function initializeGlobalSearch() {
  const input = document.getElementById("studyAbroadGlobalSearch");
  const button = document.getElementById("studyAbroadGlobalSearchBtn");
  const run = () => {
    const query = input?.value.trim();
    window.location.href = query ? `/study-abroad/countries/?search=${encodeURIComponent(query)}` : "/study-abroad/countries/";
  };
  if (button) button.addEventListener("click", run);
  if (input) input.addEventListener("keydown", event => {
    if (event.key === "Enter") run();
  });
}

function initializeCountryFilters() {
  const input = document.getElementById("countrySearch");
  const countryFilter = document.getElementById("countryFilter");
  const fieldFilter = document.getElementById("fieldFilter");
  const intakeFilter = document.getElementById("intakeFilter");
  const results = document.getElementById("countryResults");
  const params = new URLSearchParams(window.location.search);
  if (input && params.get("search")) input.value = params.get("search");
  const render = () => {
    const query = input.value.toLowerCase();
    const countryValue = countryFilter.value;
    const fieldValue = fieldFilter.value;
    const intakeValue = intakeFilter.value.toLowerCase();
    const filtered = studyAbroadData.countries.filter(country => {
      const text = searchText([country.name, country.shortName, country.majorStudentCities, country.popularFields, country.overview]);
      const countryOk = !countryValue || country.id === countryValue;
      const fieldOk = !fieldValue || country.popularFields.includes(fieldValue);
      const intakeOk = !intakeValue || country.intakes.some(intake => searchText([intake.name, intake.typicalMonths]).includes(intakeValue));
      return text.includes(query) && countryOk && fieldOk && intakeOk;
    });
    results.innerHTML = filtered.length ? filtered.map(countryCard).join("") : `<div class="sa-empty">No country profile matches this search.</div>`;
  };
  [input, countryFilter, fieldFilter, intakeFilter].forEach(element => element?.addEventListener("input", render));
  [countryFilter, fieldFilter, intakeFilter].forEach(element => element?.addEventListener("change", render));
  render();
}

function initializeUniversityFilters() {
  const input = document.getElementById("universitySearch");
  const countryFilter = document.getElementById("countryFilter");
  const degreeFilter = document.getElementById("degreeFilter");
  const levelFilter = document.getElementById("levelFilter");
  const results = document.getElementById("universityResults");
  const resultMeta = document.getElementById("universityResultMeta");
  const categoryChips = [...document.querySelectorAll("[data-university-degree]")];
  const params = new URLSearchParams(window.location.search);
  if (input && params.get("search")) input.value = params.get("search");
  if (countryFilter && params.get("country")) countryFilter.value = params.get("country");
  if (degreeFilter && params.get("degree")) degreeFilter.value = params.get("degree");
  const render = () => {
    const query = input.value.toLowerCase();
    const countryValue = countryFilter.value;
    const degreeValue = degreeFilter.value;
    const levelValue = levelFilter.value;
    const filtered = studyAbroadData.universities.filter(university => {
      const country = countryById(university.countryId);
      const degreeOk = !degreeValue || (university.popularDegreeCategories || []).includes(degreeValue);
      const levelOk = !levelValue || (university.applicationLevels || []).includes(levelValue);
      return (!countryValue || university.countryId === countryValue)
        && degreeOk
        && levelOk
        && searchText([university.officialName, university.city, university.type, country?.name, university.popularDegreeCategories, university.applicationLevels]).includes(query);
    });
    categoryChips.forEach(chip => chip.classList.toggle("active", chip.dataset.universityDegree === degreeValue));
    if (resultMeta) {
      const countryLabel = countryValue ? countryById(countryValue)?.name || countryValue : "all countries";
      const degreeLabel = degreeValue || "all degree categories";
      const levelLabel = levelValue || "all levels";
      const queryLabel = input.value.trim() ? `, matching "${input.value.trim()}"` : "";
      resultMeta.textContent = `Showing ${filtered.length} of ${studyAbroadData.universities.length} official application routes for ${degreeLabel}, ${countryLabel}, ${levelLabel}${queryLabel}.`;
    }
    results.innerHTML = filtered.length ? filtered.map(universityCard).join("") : `<div class="sa-empty">No official university route matches this search.</div>`;
  };
  input.addEventListener("input", render);
  countryFilter.addEventListener("change", render);
  degreeFilter.addEventListener("change", render);
  levelFilter.addEventListener("change", render);
  categoryChips.forEach(chip => chip.addEventListener("click", () => {
    degreeFilter.value = chip.dataset.universityDegree || "";
    render();
  }));
  render();
}

function initializeCourseFilters() {
  const input = document.getElementById("courseSearch");
  const countryFilter = document.getElementById("countryFilter");
  const fieldFilter = document.getElementById("fieldFilter");
  const results = document.getElementById("courseResults");
  const render = () => {
    const query = input.value.toLowerCase();
    const countryValue = countryFilter.value;
    const fieldValue = fieldFilter.value;
    const filtered = studyAbroadData.programPathways.filter(course => {
      const countries = course.countryIds.map(id => countryById(id)?.name);
      return (!countryValue || course.countryIds.includes(countryValue))
        && (!fieldValue || course.title.includes(fieldValue) || course.commonRequirements.includes(fieldValue))
        && searchText([course.title, course.levels, course.commonRequirements, countries]).includes(query);
    });
    results.innerHTML = filtered.length ? filtered.map(courseCard).join("") : `<div class="sa-empty">No course pathway matches this search.</div>`;
  };
  input.addEventListener("input", render);
  countryFilter.addEventListener("change", render);
  fieldFilter.addEventListener("change", render);
  render();
}

function initializeCostCalculator() {
  const countrySelectElement = document.getElementById("costCountry");
  const result = document.getElementById("costResult");
  const fillDefaults = () => {
    const defaults = countryById(countrySelectElement.value)?.planningDefaults || {};
    setValueIfBlank("tuition", defaults.annualTuitionInr);
    setValueIfBlank("living", defaults.monthlyLivingInr);
    setValueIfBlank("visaTravel", defaults.visaInsuranceTravelInr);
  };
  const calculate = () => {
    fillDefaults();
    const tuition = numberValue("tuition");
    const scholarship = numberValue("scholarship");
    const living = numberValue("living") * Number(document.getElementById("accommodation").value || 1);
    const visaTravel = numberValue("visaTravel");
    const duration = Math.max(1, numberValue("duration") || 1);
    const annualNetTuition = Math.max(0, tuition - scholarship);
    const firstYear = annualNetTuition + (living * 12) + visaTravel;
    const fullDegree = (annualNetTuition * duration) + (living * 12 * duration) + visaTravel;
    result.hidden = false;
    result.innerHTML = `
      <strong>Estimated first year: ${formatInr(firstYear)}</strong>
      <span>Net annual tuition: ${formatInr(annualNetTuition)}</span>
      <span>Estimated annual living: ${formatInr(living * 12)}</span>
      <span>Visa, insurance and travel: ${formatInr(visaTravel)}</span>
      <strong>Estimated full degree: ${formatInr(fullDegree)}</strong>
      <span>This is a planning estimate. Replace defaults with official tuition and fee values before applying.</span>
    `;
  };
  countrySelectElement.addEventListener("change", () => {
    ["tuition", "living", "visaTravel"].forEach(id => document.getElementById(id).value = "");
    fillDefaults();
  });
  document.getElementById("calculateCost").addEventListener("click", calculate);
  fillDefaults();
}

function initializeCountryComparison() {
  const render = () => {
    const selected = ["compareA", "compareB", "compareC"].map(id => countryById(document.getElementById(id).value)).filter(Boolean);
    document.getElementById("comparisonTable").innerHTML = comparisonTable(selected);
  };
  document.getElementById("compareCountries").addEventListener("click", render);
  render();
}

function initializeEligibilityChecker() {
  document.getElementById("checkEligibility").addEventListener("click", () => {
    const marks = numberValue("marks");
    const budget = numberValue("budget");
    const englishStatus = document.getElementById("englishStatus").value;
    const strong = [];
    const possible = [];
    const ambitious = [];
    const issue = [];
    for (const country of studyAbroadData.countries) {
      const annualPlanning = country.planningDefaults.annualTuitionInr + (country.planningDefaults.monthlyLivingInr * 12);
      if (marks >= 80 && budget >= annualPlanning * 0.8 && englishStatus !== "not-started") strong.push(country);
      else if (marks >= 65 && budget >= annualPlanning * 0.55) possible.push(country);
      else if (marks >= 60) ambitious.push(country);
      else issue.push(country);
    }
    const result = document.getElementById("eligibilityResult");
    result.hidden = false;
    result.innerHTML = `
      ${fitGroup("Strong match", strong)}
      ${fitGroup("Possible match", possible)}
      ${fitGroup("Ambitious", ambitious)}
      ${fitGroup("Eligibility issue", issue)}
      <span>This is a directional shortlist only. University programs decide eligibility from official transcripts, tests, prerequisites and documents.</span>
    `;
  });
}

function initializePlanner() {
  const render = () => {
    const targetYear = numberValue("targetYear") || 2028;
    const intake = document.getElementById("targetIntake").value;
    const country = countryById(document.getElementById("plannerCountry").value);
    const result = document.getElementById("timelineResult");
    result.hidden = false;
    result.innerHTML = `
      <strong>${escapeHTML(intake)} ${targetYear} plan for ${escapeHTML(country?.name || "selected country")}</strong>
      ${studyAbroadData.plannerTemplates.map((item, index) => `
        <div>
          <strong>${escapeHTML(plannerStageLabel(index, targetYear, item.stage))}</strong>
          <ul>${item.tasks.map(task => `<li>${escapeHTML(task)}</li>`).join("")}</ul>
        </div>
      `).join("")}
      <span>Replace generic stages with program-specific deadlines once universities are shortlisted.</span>
    `;
  };
  document.getElementById("generateTimeline").addEventListener("click", render);
  render();
}

function plannerStageLabel(index, targetYear, fallback) {
  const labels = [
    `${targetYear - 2}: research and profile building`,
    `${targetYear - 2} to ${targetYear - 1}: shortlisting and tests`,
    `${targetYear - 1}: documents, SOP, LOR and scholarships`,
    `${targetYear - 1} to ${targetYear}: applications and offers`,
    `${targetYear}: visa, accommodation and pre-departure`
  ];
  return labels[index] || fallback;
}

function comparisonTable(countries) {
  const rows = [
    ["Currency", countries.map(country => country.currency)],
    ["Major intakes", countries.map(country => country.intakes.map(intake => intake.name).join(", "))],
    ["Popular fields", countries.map(country => country.popularFields.slice(0, 5).join(", "))],
    ["Major cities", countries.map(country => country.majorStudentCities.slice(0, 5).join(", "))],
    ["Visa route", countries.map(country => country.visa.name)],
    ["Cost boundary", countries.map(country => country.costProfile.annualTuitionPlanningRange)],
    ["Work source", countries.map(country => country.work.duringStudy)]
  ];
  return `
    <table class="sa-table">
      <thead><tr><th>Factor</th>${countries.map(country => `<th>${escapeHTML(country.name)}</th>`).join("")}</tr></thead>
      <tbody>${rows.map(([label, values]) => `<tr><th>${escapeHTML(label)}</th>${values.map(value => `<td>${escapeHTML(value)}</td>`).join("")}</tr>`).join("")}</tbody>
    </table>
  `;
}

function universityTable(universities) {
  return `
    <table class="sa-table">
      <thead><tr><th>University</th><th>Country</th><th>City</th><th>Type</th><th>Degree categories</th><th>Levels</th><th>Admissions</th><th>Boundary</th></tr></thead>
      <tbody>${universities.map(university => {
        const country = countryById(university.countryId);
        return `<tr>
          <td>${escapeHTML(university.officialName)}</td>
          <td>${escapeHTML(country?.name || university.countryId)}</td>
          <td>${escapeHTML(university.city)}</td>
          <td>${escapeHTML(university.type)}</td>
          <td>${escapeHTML((university.popularDegreeCategories || []).join(", "))}</td>
          <td>${escapeHTML((university.applicationLevels || []).join(", "))}</td>
          <td><a href="${escapeAttribute(university.internationalAdmissionsUrl)}" target="_blank" rel="noopener">Official admissions</a></td>
          <td>${escapeHTML(university.sourceLimitedNotice)}</td>
        </tr>`;
      }).join("")}</tbody>
    </table>
  `;
}

function miniList(title, items) {
  return `<div class="sa-card"><h3>${escapeHTML(title)}</h3><ul>${items.map(item => `<li>${escapeHTML(item)}</li>`).join("")}</ul></div>`;
}

function titledList(title, items = []) {
  if (!Array.isArray(items) || !items.length) return "";
  return `<div class="sa-inline-list"><h4>${escapeHTML(title)}</h4><ul>${items.map(item => `<li>${escapeHTML(item)}</li>`).join("")}</ul></div>`;
}

function detailListSection(title, items = []) {
  if (!Array.isArray(items) || !items.length) return "";
  return `
    <section class="sa-detail-block">
      <h2>${escapeHTML(title)}</h2>
      <ul class="sa-check-list">${items.map(item => `<li>${escapeHTML(item)}</li>`).join("")}</ul>
    </section>
  `;
}

function detailCardSection(title, cards = []) {
  if (!Array.isArray(cards) || !cards.length) return "";
  return `
    <section class="sa-detail-block">
      <h2>${escapeHTML(title)}</h2>
      <div class="sa-detail-grid">${cards.map(detailInfoCard).join("")}</div>
    </section>
  `;
}

function detailInfoCard(card) {
  const items = Array.isArray(card.items) ? card.items : [];
  return `
    <article class="sa-card">
      <h3>${escapeHTML(card.title || "Guidance")}</h3>
      <ul>${items.map(item => `<li>${escapeHTML(item)}</li>`).join("")}</ul>
    </article>
  `;
}

function faqSection(title, faqs = []) {
  if (!Array.isArray(faqs) || !faqs.length) return "";
  return `
    <section class="sa-detail-block">
      <h2>${escapeHTML(title)}</h2>
      <div class="sa-faq-list">
        ${faqs.map(faq => `
          <details class="sa-faq-item">
            <summary>${escapeHTML(faq.question)}</summary>
            <p>${escapeHTML(faq.answer)}</p>
          </details>
        `).join("")}
      </div>
    </section>
  `;
}

function noticeBlock(title, text) {
  return `<div class="sa-card"><h3>${escapeHTML(title)}</h3><p>${escapeHTML(text)}</p></div>`;
}

function sourceLinks(ids = []) {
  return `<ul class="sa-source-list">${ids.map(id => {
    const source = sourceById(id);
    if (!source) return "";
    return `<li><a href="${escapeAttribute(source.url)}" target="_blank" rel="noopener"><strong>${escapeHTML(source.title)}</strong><span>Tier ${source.tier} · ${escapeHTML(source.sourceType)} · verified ${escapeHTML(source.lastVerified)}</span></a></li>`;
  }).join("")}</ul>`;
}

function fact(label, value) {
  return `<div><dt>${escapeHTML(label)}</dt><dd>${escapeHTML(value)}</dd></div>`;
}

function countrySelect(id, selected = "usa") {
  return `<label>Country<select id="${escapeAttribute(id)}">${countryOptions(selected)}</select></label>`;
}

function countryOptions(selected = "") {
  return studyAbroadData.countries.map(country => `<option value="${escapeAttribute(country.id)}" ${country.id === selected || country.name === selected ? "selected" : ""}>${escapeHTML(country.name)}</option>`).join("");
}

function universityDegreeCategoryCounts() {
  const counts = new Map();
  for (const university of studyAbroadData.universities) {
    for (const category of university.popularDegreeCategories || []) {
      counts.set(category, (counts.get(category) || 0) + 1);
    }
  }
  return counts;
}

function universityDegreeOptions() {
  return [...universityDegreeCategoryCounts().keys()]
    .sort((a, b) => a.localeCompare(b))
    .map(category => `<option>${escapeHTML(category)}</option>`)
    .join("");
}

function universityLevelOptions() {
  return [...new Set(studyAbroadData.universities.flatMap(university => university.applicationLevels || []))]
    .sort((a, b) => a.localeCompare(b))
    .map(level => `<option>${escapeHTML(level)}</option>`)
    .join("");
}

function fieldOptions() {
  return [...new Set(studyAbroadData.countries.flatMap(country => country.popularFields).concat(studyAbroadData.programPathways.map(course => course.title)).concat([...universityDegreeCategoryCounts().keys()]))]
    .sort((a, b) => a.localeCompare(b))
    .map(field => `<option>${escapeHTML(field)}</option>`)
    .join("");
}

function inputField(id, label, value = "") {
  return `<label>${escapeHTML(label)}<input id="${escapeAttribute(id)}" type="text" value="${escapeAttribute(value)}"></label>`;
}

function numberField(id, label, value = "") {
  return `<label>${escapeHTML(label)}<input id="${escapeAttribute(id)}" type="number" min="0" step="1" value="${escapeAttribute(value)}"></label>`;
}

function setValueIfBlank(id, value) {
  const element = document.getElementById(id);
  if (element && !element.value && value) element.value = String(value);
}

function numberValue(id) {
  return Number(document.getElementById(id)?.value || 0);
}

function fitGroup(label, countries) {
  return `<div><strong>${escapeHTML(label)}</strong><span>${countries.length ? countries.map(country => country.name).join(", ") : "No country in this group from the current assumptions."}</span></div>`;
}

function countryById(id) {
  return studyAbroadData.countries.find(country => country.id === id || country.slug === id);
}

function universityById(id) {
  return studyAbroadData.universities.find(university => university.id === id);
}

function sourceById(id) {
  return studyAbroadData.sources.find(source => source.id === id);
}

function slugFromPath() {
  const segments = window.location.pathname.split("/").filter(Boolean);
  return segments[segments.length - 1] || "";
}

function groupBy(items, selector) {
  const map = new Map();
  for (const item of items) {
    const key = selector(item);
    map.set(key, [...(map.get(key) || []), item]);
  }
  return map;
}

function searchText(values) {
  return values.flat(Infinity).filter(Boolean).join(" ").toLowerCase();
}

function formatInr(value) {
  return `INR ${Math.round(Number(value || 0)).toLocaleString("en-IN")}`;
}

function escapeHTML(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function escapeAttribute(value) {
  return escapeHTML(value).replace(/`/g, "&#096;");
}

import { LAKH, bounded, fieldMatches, annualBaseline, findDestinations, estimateCost, estimateTcs, germanGrade, englishComparison } from "./study-abroad-planning.js";
import { countryEvidence, COUNTRY_EVIDENCE_CHECKED } from "./study-abroad-country-evidence.js";
(async function () {
      "use strict";
      let catalogue;
      try {
        const response = await fetch("../data/study-abroad.json", { credentials: "same-origin" });
        if (!response.ok) throw Error("catalogue unavailable");
        catalogue = await response.json();
        if (!catalogue.countries?.length || !catalogue.universities?.length) throw Error("invalid catalogue");
      } catch (_) {
        document.getElementById("appRoot").innerHTML = '<section class="card m-6 p-6"><h1>Study Abroad directory unavailable</h1><p>Please reload or use the <a href="./countries/">country library</a>.</p></section>';
        return;
      }
      const DATA = {
        countries: catalogue.countries.map(c => ({
          id:c.id, name:c.name, currency:c.currency, code:c.flagCode.toUpperCase(), universityCount:catalogue.universities.filter(u=>u.countryId===c.id).length, fields:c.popularFields, evidence:countryEvidence[c.id],
          annualTuitionInr:c.planningDefaults.annualTuitionInr, monthlyLivingInr:c.planningDefaults.monthlyLivingInr,
          ancillaryInr:c.planningDefaults.visaInsuranceTravelInr,
          threeYr:"Programme-specific; check admissions", psw:countryEvidence[c.id]?.after || c.work.afterGraduation,
          partTime:countryEvidence[c.id]?.during || c.work.duringStudy, deadlines:countryEvidence[c.id]?.start || c.intakes.filter(i=>i.status==="major").map(i=>i.typicalMonths).join("; ") || "Check programme start dates",
          tuitionTag:"Planning estimate", publicLow:false
        })),
        universities: catalogue.universities.map(u => ({
          id:u.id, name:u.officialName, countryId:u.countryId, city:u.city, type:u.type,
          degrees:u.popularDegreeCategories, url:[u.internationalAdmissionsUrl,u.officialWebsite].find(url=>typeof url==="string" && url.startsWith("https://")) || "",
          publicLow:false, hasFees:catalogue.officialProgrammeFeeRecords.some(f=>f.universityId===u.id)
        }))
      };

      const countryLink = id => "./countries/" + encodeURIComponent(id) + "/";
      const officialTax = "https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf#page=493";
      const officialRbi = "https://rbi.org.in/scripts/FAQDisplay.aspx?Id=115";

      const STORE_KEY = "scholyn_sa_v4_preview";
      const officialSources = Object.fromEntries(catalogue.sources.map(x=>[x.id,x]));

      const V4_COUNTRY_INTEL = Object.fromEntries(catalogue.countries.map(c => {
        const v = catalogue.visaDecisionRecords.find(x=>x.countryId===c.id);
        return [c.id, { evalReq:"Check institution and credential authority", deg3yr:"Check exact degree and programme prerequisites",
          backlogNote:"Confirm with the university", housing:"Check housing availability and budget",
          intakes:c.intakes.map(i=>i.name+" ("+i.typicalMonths+")"),
          workDetails:v.workBoundary, proofFunds:v.financialProofBoundary, visaFeeNote:v.feeBoundary,
          refusalTrigger:"Review the applicable official requirements", insurance:"Check insurance requirements for your course and destination",
          visaRoute:v.visaRoute, visaSources:v.sourceIds.map(id=>officialSources[id]).filter(x=>x && typeof x.url==="string" && x.url.startsWith("https://")),
          visaAndAncillaryInr:c.planningDefaults.visaInsuranceTravelInr }];
      }));
      const V4_SCHOLARSHIPS = [
        { id: "chevening", name: "Chevening Scholarships (UK)", countries: ["united-kingdom"], countryLabel: "United Kingdom", level: "pg", type: "Scholarship", coverage: "Typically for eligible one-year master’s study in the UK.", deadline: "See current provider notice", elig: "Check current India eligibility, work experience and return requirements.", url: "https://www.chevening.org/scholarship/india/" },
        { id: "fulbright-nehru", name: "Fulbright-Nehru Master's Fellowships", countries: ["usa"], countryLabel: "United States", level: "pg", type: "Scholarship", coverage: "Funding for selected postgraduate programmes.", deadline: "See current provider notice", elig: "Check current India fellowship fields and experience requirements.", url: "https://usief.org.in/fulbright-fellowships/fellowships-for-indian-citizen/fulbright-nehru-masters-fellowships/" },
        { id: "commonwealth", name: "Commonwealth Master's Scholarship", countries: ["united-kingdom"], countryLabel: "United Kingdom", level: "pg", type: "Scholarship", coverage: "Postgraduate scholarship route for eligible Commonwealth candidates.", deadline: "See current provider notice", elig: "Check current nomination route and funding eligibility before applying.", url: "https://cscuk.fcdo.gov.uk/scholarships/commonwealth-masters-scholarships/" },
        { id: "daad", name: "DAAD Scholarship Database (Germany)", countries: ["germany"], countryLabel: "Germany", level: "pg", type: "Varies", coverage: "A searchable directory of funding schemes, not one guaranteed award.", deadline: "See current provider notice", elig: "Select the actual scheme and confirm eligibility.", url: "https://www2.daad.de/deutschland/stipendium/datenbank/en/21148-scholarship-database/" },
        { id: "erasmus-mundus", name: "Erasmus Mundus Joint Masters", countries: ["germany", "france", "netherlands", "italy", "ireland"], countryLabel: "EU (Multi-Country)", level: "pg", type: "Scholarship", coverage: "Joint master’s programmes with scholarship opportunities.", deadline: "See current provider notice", elig: "Apply to the programme consortium; check its current selection rules.", url: "https://erasmus-plus.ec.europa.eu/opportunities/individuals/students/erasmus-mundus-joint-masters" },
        { id: "australia-awards", name: "Study Australia Scholarship Search", countries: ["australia"], countryLabel: "Australia", level: "all", type: "Varies", coverage: "Search awards offered by Australian universities; the amount depends on the award.", deadline: "Check the selected listing", elig: "Filter by study level, institution and international-student eligibility.", url: "https://search.studyaustralia.gov.au/scholarships" },
        { id: "nzea", name: "New Zealand Excellence Awards (NZEA)", countries: ["new-zealand"], countryLabel: "New Zealand", level: "all", type: "Varies", coverage: "Programme-specific funding from participating New Zealand universities.", deadline: "See current provider notice", elig: "Check the current award cycle and eligible Indian student programmes.", url: "https://www.studywithnewzealand.govt.nz/en/study-options/scholarships/new-zealand-excellence-awards" },
        { id: "eiffel", name: "Eiffel Excellence Scholarship", countries: ["france"], countryLabel: "France", level: "pg", type: "Stipend", coverage: "French government excellence scholarship with institution nomination.", deadline: "See current provider notice", elig: "Ask the French institution about nomination and programme eligibility.", url: "https://www.campusfrance.org/en/france-excellence-eiffel-scholarship-program" },
        { id: "inlaks", name: "Inlaks Shivdasani Scholarship", countries: ["usa", "united-kingdom", "germany", "france", "netherlands", "italy", "ireland"], countryLabel: "UK, Europe, US", level: "pg", type: "Varies", coverage: "Postgraduate study funding in eligible UK, European and US institutions.", deadline: "See current provider notice", elig: "Not an undergraduate scholarship; check eligible disciplines and limits.", url: "https://inlaksfoundation.org/opportunities/scholarship/" },
        { id: "jn-tata", name: "J. N. Tata Endowment Loan Scholarship", countries: ["global"], countryLabel: "Overseas (check eligible course)", level: "pg", type: "Loan / Partial", coverage: "A repayable postgraduate loan scholarship, not a free grant.", deadline: "See current provider notice", elig: "Check Indian graduate eligibility, repayment and current cycle.", url: "https://jntataendowment.org/" },
        { id: "lester-pearson", name: "Lester B. Pearson International Scholarship", countries: ["canada"], countryLabel: "Canada (UG)", level: "ug", type: "Scholarship", coverage: "University of Toronto undergraduate scholarship.", deadline: "See current provider notice", elig: "Check current school nomination and application process.", url: "https://future.utoronto.ca/pearson-scholarships" },
        { id: "singapore-asean-moe", name: "Singapore MOE Tuition Grant (subsidy, not a scholarship)", countries: ["singapore"], countryLabel: "Singapore (UG)", level: "ug", type: "Tuition subsidy", coverage: "May reduce tuition; it can carry a service obligation.", deadline: "See current provider notice", elig: "Read eligibility and accept the bond terms only after understanding them.", url: "https://www.moe.gov.sg/financial-matters/tuition-grant-scheme" }
      ];

      for(const entry of catalogue.scholarships){
        const url=officialSources[entry.officialSourceId]?.url;
        if(!url?.startsWith("https://") || V4_SCHOLARSHIPS.some(s=>s.url===url || s.id===entry.id)) continue;
        const countryLabel=DATA.countries.filter(c=>entry.countryIds.includes(c.id)).map(c=>c.name).join(", ");
        V4_SCHOLARSHIPS.push({id:entry.id,name:entry.name,countries:entry.countryIds,countryLabel,level:"all",
          type:"Varies",coverage:entry.fundingType,deadline:entry.sourceLimitedNotice,elig:entry.studentEligibility,url});
      }

      const V4_PREDEP_ITEMS = [
        "Verify conditional offer conditions (final marksheet, IELTS/PTE, MOI) & deposit refund clause in writing",
        "Complete credential evaluation early (APS for Germany, WES for US/Canada, Campus France, DOV/CIMEA)",
        "Lock verified student accommodation (never wire deposits to unverified landlords before video tour & contract)",
        "Confirm bank remittance documentation, classification and taxes before transferring funds",
        "Confirm mandatory health insurance (UK IHS, Australia OSHC, Germany TK/AOK, US uni plan) + flight travel cover",
        "Check university vaccination, TB test & minor (<18 UG) parental consent / guardianship requirements",
        "Register on the Indian Embassy / MEA MADAD portal & save campus emergency + local helpline numbers",
        "Pack physical + cloud Border-Entry Folder: Passport, Visa, I-20/CAS/CoE/LOA, fee receipts, bank proofs, prescriptions"
      ];

      const V4_FAQS = [
        { s: "1. Eligibility & Profile", q: "Does my 3-year Indian degree (B.Com, BBA, B.Sc, BA) qualify for a Master's abroad?", a: "Acceptance depends on the exact university, programme and credential. Request written confirmation of whether your three-year degree is accepted or requires additional study or evaluation." },
        { s: "1. Eligibility & Profile", q: "How do backlogs (active vs. cleared) and gap years affect admissions and visas?", a: "Disclose all backlogs and gaps honestly. Check the programme's entry rules and the relevant visa authority's documentary requirements; there is no universal backlog cutoff." },
        { s: "1. Eligibility & Profile", q: "Can I switch fields (e.g., Mechanical to CS/Data Science, or Non-Tech to Management)?", a: "Some programmes accept students from different fields if prerequisites are met. Check required credits, portfolio, experience and the official course description before applying." },
        { s: "1. Eligibility & Profile", q: "Do I actually need SAT, GRE, or GMAT in 2026?", a: "Test requirements vary by programme and application cycle. Check the university's current admissions page and any scholarship conditions." },
        { s: "1. Eligibility & Profile", q: "Which English test (IELTS vs. PTE vs. TOEFL vs. Duolingo) is safest?", a: "First check which test your exact programme and visa route accepts. IELTS Academic, TOEFL iBT, PTE Academic and the Duolingo English Test have different formats and score scales. TOEFL has used a 1–6 scale since 21 January 2026. Check the university’s individual section-score requirements before booking." },
        { s: "1. Eligibility & Profile", q: "What is the difference between a Research University and a University of Applied Sciences?", a: "Research institutions often emphasize theory and research; applied-sciences institutions often emphasize practical projects. Check the actual curriculum, accreditation and career outcomes." },
        { s: "2. Money, Loans & TCS", q: "What is the true all-in ₹ cost—not just headline tuition?", a: "Tuition is only the course fee. Include rent, food, transport, visa, required health insurance, travel and a reserve. Example: annual tuition ₹15 lakh plus monthly living ₹1 lakh means ₹27 lakh per year before other expenses. Enter your actual costs in the calculator." },
        { s: "2. Money, Loans & TCS", q: "How much cash must be ready upfront before the visa interview?", a: "Confirm the current funds amount, acceptable evidence and holding period with the destination's immigration authority. The cost tool models first-year spending, not mandatory visa funds." },
        { s: "2. Money, Loans & TCS", q: "How does the 2026 TCS rule under LRS work on education transfers?", a: "TCS means tax collected at source; LRS is the Liberalised Remittance Scheme. From April 2026, eligible education remittances generally attract 2% above the ₹10 lakh aggregate threshold per eligible remitter. Example: with no earlier transfers, a ₹15 lakh personal-funds education transfer gives an illustrative ₹10,000 TCS. A bank-confirmed qualifying education-loan exemption may apply. Confirm annual totals and classification with the bank; the calculation is not tax advice." },
        { s: "2. Money, Loans & TCS", q: "Secured vs. unsecured education loan: what do parents need?", a: "A secured loan uses an asset such as property as collateral; an unsecured loan does not require the same security but may have other eligibility criteria. EMI is the monthly repayment. Compare actual interest, fees, collateral, study-period interest and repayment terms. Do not count a loan as savings or a scholarship." },
        { s: "2. Money, Loans & TCS", q: "When do major scholarships actually close?", a: "Check each provider's current deadline, eligibility, application sequence and award terms. Do not assume funding before receiving a written award." },
        { s: "2. Money, Loans & TCS", q: "What happens to my tuition deposit if my visa is refused?", a: "Refundability depends on the written deposit conditions and applicable law. Obtain the university's specific refusal and withdrawal policy before paying." },
        { s: "3. Applications & Agent Traps", q: "Conditional Offer vs. Unconditional Offer vs. I-20 / CAS / CoE / LOA?", a: "A conditional offer has outstanding requirements such as final results or English scores; an unconditional offer has no outstanding admission conditions specified in that offer. I-20 (US), CAS (UK), CoE (Australia) and LOA (Canada) are country-specific documents used in the visa process. An admission offer is not a visa approval." },
        { s: "3. Applications & Agent Traps", q: "Why can copy-pasted or agent-written SOPs cause visa refusals?", a: "Write an accurate account of your own academic history, course choice and funding. Never submit invented achievements, documents or explanations." },
        { s: "3. Applications & Agent Traps", q: "What are the biggest study-abroad consultant red flags?", a: "Avoid claims of guaranteed results, payments to personal accounts and fabricated documents. Keep direct access to your university application and verify the institution and payment instructions." },
        { s: "3. Applications & Agent Traps", q: "Fall (Sep/Oct) vs. Spring (Jan/Feb) intake: which is better?", a: "An intake is when teaching begins; the application deadline is much earlier. September is common in many northern-hemisphere universities, but January, February and other starts vary by country and programme. Check the course’s exact start date, deadline and scholarship deadline." },
        { s: "4. Visa, Funds & Interviews", q: "Why do sudden large bank deposits trigger visa refusals?", a: "An unexplained deposit can require further documentation. Check the official acceptable evidence rules and preserve genuine funding records; never fabricate or misrepresent funds." },
        { s: "4. Visa, Funds & Interviews", q: "How do I prepare for US 214(b), UK Credibility, or Australia GS checks?", a: "Review the authority's interview instructions. Explain your real course choice, funding and plans clearly and truthfully; never memorize fabricated answers." },
        { s: "4. Visa, Funds & Interviews", q: "What are the social media vetting rules for student visas?", a: "Check current official visa and application-form instructions on digital identifiers and disclosure. Answer accurately; do not omit required information." },
        { s: "4. Visa, Funds & Interviews", q: "If a visa is refused, can I reapply right away?", a: "Read the refusal decision and official reapplication or review procedure. Waiting periods and appeal rights vary; address the documented issues before paying again." },
        { s: "4. Visa, Funds & Interviews", q: "What extra rules apply if the student is under 18 (UG intake)?", a: "Check the university and immigration authority's current rules for parental consent, welfare, guardianship and housing for minors." },
        { s: "5. Housing, Safety & Work", q: "How do I avoid rental scams in tight housing markets?", a: "Verify ownership or agency identity and written rental terms before sending money. Prefer university housing or verified local providers." },
        { s: "5. Housing, Safety & Work", q: "What does student health insurance cover—and what doesn't it?", a: "Read the actual policy and official health-cover requirements, including exclusions, limits, claims and coverage dates; do not assume treatment is covered." },
        { s: "5. Housing, Safety & Work", q: "Can part-time work pay my tuition fees?", a: "Budget without relying on employment. Work rights and hours depend on your visa and course, and employment is not guaranteed." },
        { s: "5. Housing, Safety & Work", q: "What banking, forex, and tax IDs do I need on arrival?", a: "Check local bank requirements, fees and exchange rates and official tax/work-identifier instructions. Keep emergency funds and records securely." },
        { s: "5. Housing, Safety & Work", q: "How should families plan for safety, emergencies & Indian food?", a: "Save campus emergency contacts and local emergency numbers. Check official Indian consular support and university student services." },
        { s: "6. PSW, PR & Returning to India", q: "What are the latest 2026–2027 Post-Study Work (PSW) rules?", a: "Work after graduation is conditional. The UK Graduate visa allows eligible applicants two years if they apply by 31 December 2026, then 18 months from 1 January 2027; doctoral qualifications have a three-year route. US OPT is a separate work-authorisation process for eligible F-1 students. For other destinations, check the current government rules. No work permit or job is automatic." },
        { s: "6. PSW, PR & Returning to India", q: "Does studying in a country guarantee Permanent Residency (PR)?", a: "No. Permanent residence (PR) is permission to live in a country indefinitely under that country’s rules. A student visa is temporary and post-study work routes are separate. Study abroad does not guarantee PR, employment or sponsorship." },
        { s: "6. PSW, PR & Returning to India", q: "Will my foreign degree be valid in India if I return?", a: "Check whether the foreign university is recognised and whether your exact qualification is accepted in India. UGC’s 2025 equivalence regulations cover eligible foreign academic qualifications; professional qualifications in medicine, pharmacy, nursing, law and architecture are excluded and must be checked with the respective Indian regulator before enrolment." }
      ];

      const defaultState = () => ({
          view: "home",
          stage: "ug",
          showAllCountries: false,
          destinationTier: "all", destinationQuery: "",
          finderField: "Computer Science",
          finderBudget: "15-30",
          shortlist: [],
          compareCountries: [],
          compareUnis: [],
          docChecks: [false, false, false, false, false, false],
          preDepChecks: [false, false, false, false, false, false, false, false],
          visaRisk: { gap: false, backlogs: false, suddenDeposit: false, courseMismatch: false, sponsorMismatch: false, priorRefusal: false },
          costCountry: "germany",
          costDur: 3,
          costFunds: 0,
          costTuition: -1, costLiving: -1, costOneOff: -1, costInflation: 5, costBuffer: 10,
          remit1: 0, remit2: 0, prior1: 0, prior2: 0, loan2: false,
          uniSearch: "", uniCountry: "", uniFees: false, uniPublic: false,
          readinessBudget: 2500000, readinessMarks: 80, readinessEnglish: "no",
          tcsSource: "personal",
          scholLevel: "all",
          scholCountry: "all",
          scholType: "all",
          scholSearch: "",
          faqStage: "all",
          faqSearch: "",
          uniTrack: "all",
          uniIntake: "all",
          finder3yr: false,
          tcsPans: 1,
          emiRate: 10.5,
          emiYears: 10,
          showAllVisa: false,
          fundingTab: "cost",
          visaToolsTab: "visa"
        });
      const state = (() => {
        const def = defaultState();
        try {
          const s = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
          if (!s || typeof s !== "object" || Array.isArray(s)) return def;
          const clean = {...def};
          for (const k of Object.keys(def)) {
            if (Array.isArray(def[k])) { if (Array.isArray(s[k])) clean[k]=s[k]; }
            else if (typeof s[k] === typeof def[k]) clean[k]=s[k];
          }
          clean.shortlist = clean.shortlist.filter(i=>i && typeof i.id==="string" && typeof i.title==="string" && ["country","university","scholarship"].includes(i.type)).slice(0,300).map(i=>{
            const item=(i.type==="country"?DATA.countries:i.type==="university"?DATA.universities:V4_SCHOLARSHIPS).find(x=>x.id===i.id);
            return item?{...i,title:item.name,detail:i.type==="scholarship"?item.type+" · "+item.countryLabel:i.detail}:i;
          });
          clean.compareCountries=clean.compareCountries.filter(id=>DATA.countries.some(c=>c.id===id)).slice(0,3);
          clean.compareUnis=clean.compareUnis.filter(id=>DATA.universities.some(u=>u.id===id)).slice(0,3);
          clean.visaRisk=Object.fromEntries(Object.keys(def.visaRisk).map(k=>[k, s.visaRisk?.[k]===true]));
          clean.docChecks=def.docChecks.map((_,i)=>clean.docChecks[i]===true);
          clean.preDepChecks=def.preDepChecks.map((_,i)=>clean.preDepChecks[i]===true);
          if (!["home","universities","cost","readiness","tools","scholarships","faq"].includes(clean.view)) clean.view="home";
          if (!["ug","pg"].includes(clean.stage)) clean.stage="ug";
          if (!["all","Scholarship","Tuition subsidy","Varies","Loan / Partial","Stipend"].includes(clean.scholType)) clean.scholType="all";
          if (!DATA.countries.some(c=>c.id===clean.costCountry)) clean.costCountry=def.costCountry;
          if (clean.uniCountry && !DATA.countries.some(c=>c.id===clean.uniCountry)) clean.uniCountry="";
          clean.costDur=bounded(clean.costDur,.5,8,3);
          clean.costFunds=bounded(clean.costFunds,0,1e9,0);
          clean.tcsPans=clean.tcsPans===2?2:1;
          clean.emiRate=bounded(clean.emiRate,0,25,10.5); clean.emiYears=bounded(clean.emiYears,1,30,10);
          for(const key of ["costTuition","costLiving","costOneOff"]) clean[key]=bounded(clean[key],-1,1e9,-1);
          for(const key of ["remit1","remit2","prior1","prior2"]) clean[key]=bounded(clean[key],0,1e9);
          clean.costInflation=bounded(clean.costInflation,0,20,5); clean.costBuffer=bounded(clean.costBuffer,0,50,10);
          return clean;
        } catch { return def; }
      })();

      const save = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch {} };
      const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
      const fmtInr = n => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(n || 0));
      const fmtLakhs = n => {
        const v = Number(n || 0);
        if (v >= 10000000) return `₹${(v / 10000000).toFixed(2)} Cr`;
        if (v >= 100000) return `₹${(v / 100000).toFixed(1)} L`;
        return fmtInr(v);
      };

      let toastTimer = null;
      function toast(msg) {
        const el = document.getElementById("toastEl");
        el.textContent = msg;
        el.classList.remove("hidden");
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.add("hidden"), 2300);
      }

      const isSaved = (type, id) => state.shortlist.some(i => i.type === type && i.id === id);
      function toggleSave(type, id, title, detail) {
        const idx = state.shortlist.findIndex(i => i.type === type && i.id === id);
        if (idx >= 0) { state.shortlist.splice(idx, 1); toast(`Removed ${title}`); }
        else { state.shortlist.push({ type, id, title, detail }); toast(`Saved ${title} to shortlist`); }
        save();
        renderShellUI();
        renderCurrentView();
      }

      function toggleCompare(kind, id, label) {
        const key = kind === "uni" ? "compareUnis" : "compareCountries";
        const arr = state[key];
        const idx = arr.indexOf(id);
        if (idx >= 0) { arr.splice(idx, 1); }
        else {
          if (arr.length >= 3) { toast("You can compare up to 3 at a time"); return; }
          arr.push(id);
          toast(`Added ${label} to Compare Tray`);
        }
        save();
        renderShellUI();
        renderCurrentView();
      }



      function renderShellUI() {
        document.getElementById("shortlistBadge").textContent = String(state.shortlist.length);
        const navView = state.view === "scholarships" ? "cost" : (state.view === "tools" ? "readiness" : state.view);
        document.querySelectorAll(".nav-tab").forEach(btn => {
          btn.setAttribute("aria-current", btn.dataset.view === navView ? "page" : "false");
        });

        document.getElementById("drawerSub").textContent = `Stage: ${state.stage === "pg" ? "After Graduation (PG)" : "After Class 12 (UG)"}`;

        const body = document.getElementById("drawerBody");
        const groups = [
          ["country", "Shortlisted Countries"],
          ["university", "Shortlisted Universities"],
          ["scholarship", "Saved Scholarships"]
        ];
        body.innerHTML = state.shortlist.length ? (
          groups.map(([t, heading]) => {
            const items = state.shortlist.filter(i => i.type === t);
            if (!items.length) return "";
            return `<div class="space-y-2">
              <p class="text-[11px] font-bold uppercase tracking-wider text-[#2154bf]">${heading} (${items.length})</p>
              ${items.map(i => `
                <div class="p-3 rounded-xl border border-[#d7e3f2] flex items-center justify-between gap-2">
                  <div><p class="text-sm font-bold">${esc(i.title)}</p><p class="text-[11px] text-[#526581]">${esc(i.detail)}</p></div>
                  <button type="button" data-save-type="${esc(i.type)}" data-save-id="${esc(i.id)}" data-save-title="${esc(i.title)}" data-save-detail="${esc(i.detail)}" class="text-xs font-semibold text-red-600 px-2 py-1">Remove</button>
                </div>
              `).join("")}
            </div>`;
          }).join("") +
          `<button id="drawerParentBriefBtn" type="button" class="w-full py-2.5 rounded-xl bg-[#e5efff] text-[#184398] hover:bg-[#d5e6ff] text-xs font-bold mt-2">Open Parent Decision Brief &rarr;</button>`
        ) : `<div class="p-4 rounded-2xl bg-[#f3f7fc] border border-[#d7e3f2] text-xs text-[#526581]">Tap <strong>+ Shortlist</strong> on any country, university, or scholarship to save it here.</div>`;
        const dpb = document.getElementById("drawerParentBriefBtn");
        if (dpb) dpb.addEventListener("click", () => { closeAllModals(); openParentBriefModal(); });

        const tray = document.getElementById("compareTray");
        const activeList = state.view === "universities"
          ? state.compareUnis.map(id => ({ kind: "uni", id, name: DATA.universities.find(u => u.id === id)?.name || id }))
          : state.compareCountries.map(id => ({ kind: "country", id, name: DATA.countries.find(c => c.id === id)?.name || id }));
        document.getElementById("openCompareModalBtn").disabled=activeList.length<2;
        document.getElementById("openCompareModalBtn").textContent=activeList.length<2?"Select one more to compare":"Compare "+activeList.length+" "+(activeList[0]?.kind==="uni"?"universities":"countries")+" →";
        if (!["home","universities"].includes(state.view) || !activeList.length) {
          tray.classList.add("hidden");
        } else {
          tray.classList.remove("hidden");
          document.getElementById("compareTrayChips").innerHTML = activeList.map(item => `
            <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 text-white text-[11px] font-semibold">
              ${esc(item.name)}
              <button type="button" data-cmp-kind="${item.kind}" data-cmp-id="${esc(item.id)}" data-cmp-label="${esc(item.name)}" aria-label="Remove ${esc(item.name)} from comparison" class="text-slate-300 hover:text-white ml-0.5">&times;</button>
            </span>
          `).join("");
        }
      }

      function openCompareModal() {
        const useUnis = state.view === "universities";

        const body = document.getElementById("compareModalBody");
        if (useUnis) {
          const items = state.compareUnis.map(id => DATA.universities.find(u => u.id === id)).filter(Boolean);
          document.getElementById("compareModalTitle").textContent = `Compare ${items.length} Universities`;
          const rows = [
            ["Country", items.map(u => DATA.countries.find(c => c.id === u.countryId)?.name || "")],
            ["City", items.map(u => u.city)],
            ["Institution Type", items.map(u => u.publicLow ? "Public (Low/Zero Tuition)" : u.type)],
            ["Teaching Language", items.map(() => "Check programme language")],
            ["Top Fields", items.map(u => u.degrees.join(", "))],
            ["Fee Evidence", items.map(u => u.hasFees ? "Published programme fee evidence (check current schedule)" : "Check official admissions link")]
          ];
          body.innerHTML = `<table class="w-full text-xs text-left border-collapse">
            <thead><tr class="border-b border-[#d7e3f2]"><th class="py-2 pr-3 text-[#526581]">Dimension</th>${items.map(u => `<th class="py-2 px-3 font-bold text-[#10244a]">${esc(u.name)}</th>`).join("")}</tr></thead>
            <tbody>${rows.map(([k, vals]) => `<tr class="border-b border-[#eef3fa]"><td class="py-2.5 pr-3 font-semibold text-[#526581]">${k}</td>${vals.map(v => `<td class="py-2.5 px-3">${esc(v)}</td>`).join("")}</tr>`).join("")}</tbody>
          </table>`;
        } else {
          const items = state.compareCountries.map(id => DATA.countries.find(c => c.id === id)).filter(Boolean);
          document.getElementById("compareModalTitle").textContent = `Compare ${items.length} Destinations`;
          const rows = [
            ["Illustrative annual tuition + living (not a quote)", items.map(c => fmtLakhs(annualBaseline(c)))],
            ["Published budget context", items.map(c => c.evidence?.cost || "Check exact university costs")],
            ["3-Yr Indian Degree", items.map(c => (V4_COUNTRY_INTEL[c.id] || {}).deg3yr || c.threeYr)],
            ["Credential Eval", items.map(c => (V4_COUNTRY_INTEL[c.id] || {}).evalReq || "—")],
            ["Mandatory Proof of Funds", items.map(c => (V4_COUNTRY_INTEL[c.id] || {}).proofFunds || "—")],
            ["Post-study route (conditional)", items.map(c => c.psw + " — " + (c.evidence?.afterDetail || ""))],
            ["Work while studying (conditional)", items.map(c => c.partTime + " — " + (c.evidence?.duringDetail || ""))],
            ["Housing Pressure", items.map(c => (V4_COUNTRY_INTEL[c.id] || {}).housing || "—")],
            ["Health Insurance", items.map(c => (V4_COUNTRY_INTEL[c.id] || {}).insurance || "—")],
            ["Requirements to check", items.map(c => (V4_COUNTRY_INTEL[c.id] || {}).refusalTrigger || "—")],
            ["Typical course start", items.map(c => c.deadlines)]
          ];
          body.innerHTML = `<table class="w-full text-xs text-left border-collapse">
            <thead><tr class="border-b border-[#d7e3f2]"><th class="py-2 pr-3 text-[#526581]">Dimension</th>${items.map(c => `<th class="py-2 px-3 font-bold text-[#10244a]">${esc(c.name)} (${esc(c.currency)})</th>`).join("")}</tr></thead>
            <tbody>${rows.map(([k, vals]) => `<tr class="border-b border-[#eef3fa]"><td class="py-2.5 pr-3 font-semibold text-[#526581]">${k}</td>${vals.map(v => `<td class="py-2.5 px-3">${esc(v)}</td>`).join("")}</tr>`).join("")}</tbody>
          </table>`;
        }
        showDialog("compareModal");
      }

      function renderHome(root) {
        const openedDetails = [...root.querySelectorAll(".destination-evidence[open]")].map(el=>el.closest("[data-destination]").dataset.destination);
        const previouslyFocused = document.activeElement;
        const focusedCard = previouslyFocused?.closest("[data-destination]");
        const focusKind = previouslyFocused?.matches("[data-save-id]") ? "[data-save-id]" : previouslyFocused?.matches("[data-cmp-id]") ? "[data-cmp-id]" : "";
        const focusedId = focusedCard?.dataset.destination;
        const toggleFocused = previouslyFocused?.id === "toggleCountriesBtn";
        const isUg = state.stage === "ug";
        const tier = ["all","low","mid","high"].includes(state.destinationTier) ? state.destinationTier : "all";
        const query = typeof state.destinationQuery === "string" ? state.destinationQuery.slice(0,100) : "";
        const filteredCountries = DATA.countries.filter(c => {
          const budget = annualBaseline(c);
          return (tier==="all" || (tier==="low" && budget<20*LAKH) || (tier==="mid" && budget>=20*LAKH && budget<35*LAKH) || (tier==="high" && budget>=35*LAKH)) &&
            [c.name,...c.fields].join(" ").toLowerCase().includes(query.trim().toLowerCase());
        });
        const countries = state.showAllCountries ? filteredCountries : filteredCountries.slice(0, 6);


        const found = findDestinations(DATA.countries,state.finderField,state.finderBudget);
        const finderMatches = found.matches.slice(0,3);
        const visibleMatches = finderMatches.length ? finderMatches : found.alternatives.slice(0,3);
        root.innerHTML = `
          <section class="hero-bg border-b border-[#d7e3f2]">
            <div class="max-w-6xl mx-auto px-4 sm:px-6 py-9 space-y-6">
              <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div class="space-y-3 max-w-2xl">
                  <span class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#d7e3f2] text-xs font-semibold text-[#184398]">
                    <span class="w-2 h-2 rounded-full bg-[#059669]"></span> 12 destinations &middot; Source-aware planning
                  </span>
                  <h1 class="text-3xl sm:text-4xl font-bold text-[#10244a] leading-tight">
                    Plan your degree abroad — <span class="font-editorial italic font-medium text-[#2154bf]">with a clear plan.</span>
                  </h1>
                  <p class="text-sm text-[#526581]">Choose your study level, find countries within your budget, compare universities, then plan costs and documents.</p><div class="inline-flex p-1.5 rounded-2xl bg-white border border-[#d7e3f2]">
                    <button type="button" data-stage="ug" aria-pressed="${isUg}" class="pill px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold">After Class 12 (UG)</button>
                    <button type="button" data-stage="pg" aria-pressed="${!isUg}" class="pill px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold">After Graduation (PG)</button>
                  </div>
                </div>
                <div class="grid grid-cols-2 gap-2 shrink-0 w-full sm:w-auto">
                  <button type="button" data-view="cost" class="px-3.5 py-2.5 rounded-xl bg-[#2154bf] hover:bg-[#184398] text-white text-xs font-semibold text-center">Estimate study costs</button>
                  <button type="button" data-view="scholarships" class="px-3.5 py-2.5 rounded-xl bg-white border border-[#d7e3f2] text-[#10244a] text-xs font-semibold hover:bg-[#f3f7fc] text-center">Scholarships (12)</button>
                  <button type="button" data-view="readiness" class="px-3.5 py-2.5 rounded-xl bg-white border border-[#d7e3f2] text-[#10244a] text-xs font-semibold hover:bg-[#f3f7fc] text-center">Visa &amp; documents</button>
                  <button type="button" data-view="faq" class="px-3.5 py-2.5 rounded-xl bg-white border border-[#d7e3f2] text-[#10244a] text-xs font-semibold hover:bg-[#f3f7fc] text-center">29 Student FAQs</button>
                </div>
              </div>

              <div class="card p-5 bg-white">
                <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h2 class="text-sm font-bold text-[#10244a]">30-Second Country Finder <span class="font-normal text-[#526581]">(no login or phone number needed)</span></h2>
                  <button id="compareTop3Btn" type="button" ${visibleMatches.length < 2 ? "disabled" : ""} class="text-xs font-bold text-[#2154bf] hover:underline">Compare ${visibleMatches.length} options &rarr;</button>
                </div>
                <div class="grid sm:grid-cols-2 gap-3">
                  <label class="text-xs font-semibold text-[#526581] grid gap-1 min-w-0">Field of Interest
                    <select id="fField" class="w-full rounded-xl border border-[#d7e3f2] px-3 py-2 text-xs text-[#10244a] bg-white">
                      ${["Computer Science","Business","Engineering","Design","Finance","Health"].map(f => `<option value="${f}" ${state.finderField === f ? "selected" : ""}>${f}</option>`).join("")}
                    </select>
                  </label>
                  <label class="text-xs font-semibold text-[#526581] grid gap-1 min-w-0">Maximum annual tuition + living budget
                    <select id="fBud" class="w-full rounded-xl border border-[#d7e3f2] px-3 py-2 text-xs text-[#10244a] bg-white">
                      <option value="under-15" ${state.finderBudget === "under-15" ? "selected" : ""}>Up to ₹15 lakh/year</option>
                      <option value="15-30" ${state.finderBudget === "15-30" ? "selected" : ""}>Up to ₹30 lakh/year</option>
                      <option value="30-plus" ${state.finderBudget === "30-plus" ? "selected" : ""}>No fixed limit / exploring</option>
                    </select>
                  </label>
                </div>
                ${!isUg ? `<label class="inline-flex items-center gap-2 mt-2.5 text-xs font-semibold text-[#184398] cursor-pointer"><input id="f3yr" type="checkbox" ${state.finder3yr ? "checked" : ""} class="accent-[#2154bf]"> I have a three-year Indian bachelor’s degree</label>` : ""}
                <p class="text-xs text-[#526581] mt-3">${state.finder3yr && !isUg ? "Three-year degrees are considered programme by programme. Ask admissions whether your degree and credits meet their requirements. " : ""}These estimates include tuition and living expenses only; see the cost calculator for travel, insurance and reserves. ${finderMatches.length ? "Showing up to three destinations in your selected field whose illustrative annual budget fits your filter; actual costs may be higher." : "No illustrative budget in this catalogue meets both filters. The examples below exceed your chosen budget. Try another field or budget."}</p><div class="grid sm:grid-cols-3 gap-3 mt-3">
                  ${visibleMatches.map(m => `
                    <div class="p-3 rounded-xl bg-[#f3f7fc] border border-[#d7e3f2] min-w-0">
                      <div class="flex justify-between items-center gap-2"><strong class="text-xs text-[#10244a] truncate">${esc(m.c.name)}</strong><span class="shrink-0 text-[11px] font-bold text-[#2154bf]">${fmtLakhs(m.annual)}/yr</span></div><p class="text-xs font-semibold ${finderMatches.length ? "text-[#047857]" : "text-amber-800"}">${finderMatches.length ? "Example within budget" : "Above selected budget"}</p>
                      <p class="text-[11px] text-[#526581] mt-1">${esc(m.c.psw)}</p><div class="flex flex-wrap gap-2 mt-2"><a href="${countryLink(m.c.id)}" class="text-xs text-[#2154bf] underline">Country guide</a><button type="button" data-cost-country="${esc(m.c.id)}" class="text-xs text-[#2154bf] underline">Estimate full cost</button></div>
                    </div>
                  `).join("")}
                </div>
              </div>
            </div>
          </section>

          <section class="destination-section" aria-labelledby="destinations-title">
            <div class="destination-heading">
              <div>
                <span class="destination-eyebrow">12 STUDY DESTINATIONS</span>
                <h2 id="destinations-title" class="text-2xl font-bold text-[#10244a]">Compare Study Destinations</h2>
                <p>Compare the same essentials for every country. Shortlist favourites or compare up to three side by side.</p>
              </div>
            </div>
            <div class="destination-toolbar">
              <div class="destination-tiers" role="group" aria-label="Filter by annual budget"><span class="destination-tier-label">Budget tier:</span>
                ${[["all","All 12"],["low","Under ₹20L"],["mid","₹20L – under ₹35L"],["high","₹35L+"]].map(([id,label])=>`<button type="button" data-destination-tier="${id}" aria-pressed="${tier===id}">${label}</button>`).join("")}
              </div>
              <div class="destination-toolbar-right"><label class="destination-search"><span class="destination-sr-only">Search countries or fields</span><input id="destinationSearch" type="search" maxlength="100" value="${esc(query)}" placeholder="Filter country or field..."></label><button id="toggleCountriesBtn" type="button" aria-expanded="${state.showAllCountries}" aria-controls="destination-grid">${state.showAllCountries ? "Show 6" : filteredCountries.length===12 ? "Show all 12" : "Show all "+filteredCountries.length+" matches"}</button></div>
              <span class="destination-result destination-sr-only" role="status">${filteredCountries.length} of 12 destinations</span>
            </div>
            <p class="destination-disclaimer">Editable rupee planning examples, not national averages, fee quotes or visa-fund requirements. Start months and fields vary by programme; work rights depend on visa rules. Check official sources.</p>
            <div id="destination-grid" class="destination-grid">
              ${countries.map(c => {
                const saved = isSaved("country", c.id);
                const cmp = state.compareCountries.includes(c.id);
                const e = c.evidence;
                const flag = "../assets/images/study-abroad-flags/"+esc(c.code.toLowerCase())+".svg";
                const tuitionPct = Math.round(100*c.annualTuitionInr/Math.max(1,annualBaseline(c)));
                return `
                  <article class="card destination-card" data-destination="${esc(c.id)}" aria-labelledby="country-${esc(c.id)}">
                    <img class="destination-watermark" src="${flag}" alt="" aria-hidden="true" width="136" height="92" decoding="async">
                    <div class="destination-body">
                    <div class="destination-topline">
                      <span class="destination-pill">${esc(c.code)} · ${esc(c.currency)} · ${c.universityCount} universities</span>                      <div class="destination-icon-actions">
                        <button type="button" data-save-type="country" data-save-id="${esc(c.id)}" data-save-title="${esc(c.name)}" data-save-detail="${esc(c.currency)}" aria-pressed="${saved}" aria-label="${saved ? "Remove from shortlist" : "Shortlist"} ${esc(c.name)}" title="Shortlist" class="save-btn"><span aria-hidden="true">${saved ? "♥" : "♡"}</span></button>
                        <button type="button" data-cmp-kind="country" data-cmp-id="${esc(c.id)}" data-cmp-label="${esc(c.name)}" aria-pressed="${cmp}" aria-label="${cmp ? "Remove from comparison" : "Compare"} ${esc(c.name)}" title="Compare" class="cmp-btn"><span aria-hidden="true">⇄</span></button>
                      </div>
                    </div>
                    <div class="destination-card-head">
                      <img class="destination-flag" src="${flag}" alt="" width="44" height="29" decoding="async">
                      <div class="destination-title"><h3 id="country-${esc(c.id)}">${esc(c.name)}</h3><span>Typical start: <strong>${esc(c.deadlines)}</strong></span></div>
                    </div>
                    <div class="destination-budget">
                      <div class="destination-budget-heading"><span class="destination-label">Example annual budget</span>
                      <strong>${fmtLakhs(annualBaseline(c)).replace(" L","L")}<small> / yr</small></strong></div>
                      <div class="destination-budget-bar" aria-hidden="true"><span style="width:${tuitionPct}%"></span></div>
                      <dl class="destination-budget-split">
                        <div><dt>Tuition</dt><dd>${fmtLakhs(c.annualTuitionInr).replace(" L","L")}</dd></div>
                        <div><dt>Living</dt><dd>${fmtLakhs(c.monthlyLivingInr*12).replace(" L","L")}</dd></div>
                      </dl>
                      <small class="destination-exclusion">Excludes visa, insurance, travel &amp; reserve.</small>
                    </div>
                    <div class="destination-subjects" aria-label="Popular study fields"><ul>${c.fields.slice(0,3).map(f=>`<li>${esc(f)}</li>`).join("")}${c.fields.length>3?`<li class="destination-field-more" title="${esc(c.fields.slice(3).join(", "))}">+${c.fields.length-3}<span class="destination-sr-only">: ${esc(c.fields.slice(3).join(", "))}</span></li>`:""}</ul></div>
                    <dl class="destination-work">
                      <div><dt>During study</dt><dd>${esc(c.partTime)}</dd></div>
                      <div><dt>After graduation</dt><dd>${esc(c.psw)}</dd></div>
                    </dl>
                    ${e ? `<details class="destination-evidence"><summary>Cost guidance &amp; official rules <span aria-hidden="true">▼</span></summary><div class="destination-evidence-body">
                      <p><strong>Published cost context</strong><br>${esc(e.costSummary)} ${esc(e.cost)}</p><p><strong>Popular fields:</strong> ${esc(c.fields.join(", "))}</p>
                      <p><strong>During study</strong><br>${esc(e.duringDetail)}</p>
                      <p><strong>After graduation</strong><br>${esc(e.afterDetail)}</p>
                      <p class="destination-reviewed">Sources reviewed ${esc(COUNTRY_EVIDENCE_CHECKED)} · recheck before applying</p>
                      <ul>${e.sources.map(([label,url])=>`<li><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a></li>`).join("")}<li><a href="${esc(e.calendar)}" target="_blank" rel="noopener noreferrer">Calendar reference ↗</a></li></ul>
                    </div></details>` : ""}
                    </div>
                    <div class="destination-actions">
                      <button type="button" class="destination-calculate" data-cost-country="${esc(c.id)}" aria-label="Calculate full cost for ${esc(c.name)}">Calculate full cost <span aria-hidden="true">→</span></button>
                      <a href="${countryLink(c.id)}" class="destination-guide" aria-label="Read official-source country guide for ${esc(c.name)}">Guide</a>
                    </div>
                  </article>
                `;
              }).join("") || '<p class="destination-empty" role="status">No destinations match these filters. Try another budget or field.</p>'}
            </div>
          </section>
        `;

        root.querySelector("#fField").addEventListener("change", e => { state.finderField = e.target.value; save(); renderHome(root); });
        root.querySelector("#fBud").addEventListener("change", e => { state.finderBudget = e.target.value; save(); renderHome(root); });
        const f3 = root.querySelector("#f3yr");
        if (f3) f3.addEventListener("change", e => { state.finder3yr = e.target.checked; save(); renderHome(root); });
        root.querySelector("#compareTop3Btn").addEventListener("click", () => {
          state.compareCountries = visibleMatches.map(m => m.c.id);
          save();
          renderShellUI();
          openCompareModal();
        });
        root.querySelectorAll("[data-destination-tier]").forEach(btn=>btn.addEventListener("click",()=>{
          state.destinationTier=btn.dataset.destinationTier; state.showAllCountries=true; save(); renderHome(root);
          root.querySelector('[data-destination-tier="'+state.destinationTier+'"]').focus({preventScroll:true});
        }));
        root.querySelector("#destinationSearch").addEventListener("input",event=>{
          const position=event.target.selectionStart; state.destinationQuery=event.target.value; state.showAllCountries=true; save(); renderHome(root);
          const next=root.querySelector("#destinationSearch"); next.focus({preventScroll:true}); if(position!==null) next.setSelectionRange(position,position);
        });
        root.querySelector("#toggleCountriesBtn").addEventListener("click", () => { state.showAllCountries = !state.showAllCountries; save(); renderHome(root); });
        for (const card of root.querySelectorAll("[data-destination]")) {
          if (openedDetails.includes(card.dataset.destination)) card.querySelector(".destination-evidence")?.setAttribute("open","");
          if (focusedId === card.dataset.destination && focusKind) card.querySelector(focusKind)?.focus({preventScroll:true});
        }
        if (toggleFocused) root.querySelector("#toggleCountriesBtn").focus({preventScroll:true});
      }

      function renderTools(root) {
        const DOCS = [
          "Valid passport with the required validity for your destination and matching name",
          "Class 10, 12 & Semester-wise College Transcripts / Provisional Degree",
          "Statement of Purpose (SOP) tailored to each university & course",
          "Letters of recommendation, if required by your programme",
          "Updated 1-Page Academic / Professional CV (Europass for EU)",
          "Financial Proof (Education Loan Sanction / Bank Statement / GIC / Blocked Account)"
        ];

        root.innerHTML = `
          <section class="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
            <div>
              <span class="text-xs font-bold uppercase tracking-wider text-[#2154bf]">New Indian-Student Utilities</span>
              <div class="inline-flex p-1 rounded-2xl bg-white border border-[#d7e3f2] mb-3">
              <button type="button" data-view="readiness" aria-pressed="false" class="pill px-3.5 py-1.5 rounded-xl text-xs font-semibold">Visa preparation</button>
              <button type="button" data-view="tools" aria-pressed="true" class="pill px-3.5 py-1.5 rounded-xl text-xs font-semibold">Scores, recognition &amp; checklist</button>
            </div>
            <h1 class="text-2xl sm:text-3xl font-bold text-[#10244a] mt-1">Understand test scores, documents and application timing</h1>
            </div>

            <div class="grid lg:grid-cols-2 gap-6">
              <div class="card p-6 space-y-4">
                <h2 class="text-lg font-bold text-[#10244a]">Understand your marks and German grade</h2><p class="text-xs text-[#526581]">The starting values are an example. Enter the actual maximum and passing grade from your university or board.</p>
                <div class="grid sm:grid-cols-2 gap-3 text-xs font-semibold text-[#344663]">
                  <label class="grid gap-1">Input Scale
                    <select id="gScale" class="rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm text-[#10244a]">
                      <option value="pct">Indian Percentage (0–100%)</option>
                      <option value="cgpa">10-Point CGPA (0–10)</option>
                    </select>
                  </label>
                  <label class="grid gap-1">Your Score
                    <input id="gVal" type="number" step="0.1" min="0" max="100" value="78" class="rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm text-[#10244a]">
                  </label>
                </div>
                <div class="grid sm:grid-cols-2 gap-3"><label class="grid gap-1 text-xs font-semibold">Maximum possible grade<input id="gMax" type="number" min="1" max="100" step="0.1" value="100" class="rounded-xl border p-2"></label><label class="grid gap-1 text-xs font-semibold">Lowest passing grade at your institution<input id="gPass" type="number" min="0" max="99" step="0.1" value="40" class="rounded-xl border p-2"></label></div><div id="gradeOut" role="status" class="grid grid-cols-2 gap-3"></div>
                <p class="text-[11px] text-[#526581]">Use the passing and maximum grades printed in your institution’s grading rules. No universal US GPA or CGPA-to-percentage conversion exists. The German result is a planning calculation using the <a href="https://www.tum.de/en/studies/application/application-info-portal/grade-conversion-formula-for-grades-earned-outside-germany" target="_blank" rel="noopener noreferrer" class="underline">TUM modified Bavarian formula</a>; official conversion can differ.</p>
              </div>

              <div class="card p-6 space-y-4">
                <h2 class="text-lg font-bold text-[#10244a]">English test planning (illustrative score comparisons)</h2>
                <label class="block text-xs font-semibold text-[#344663]">Target IELTS Band: <strong id="ieltsVal" class="text-[#2154bf]">6.5</strong>
                  <input id="ieltsSlider" type="range" min="5.5" max="8.0" step="0.5" value="6.5" class="w-full mt-1.5 accent-[#2154bf]">
                </label>
                <div id="examEqOut" class="overflow-x-auto"></div>
              </div>
            </div>

            <div class="card p-6 space-y-4">
              <div class="flex flex-wrap justify-between items-center gap-2">
                <h2 class="text-lg font-bold text-[#10244a]">12-Month Application Countdown Bar</h2>
                <span class="px-3 py-1 rounded-full bg-[#e5efff] text-[#184398] text-xs font-semibold">For Fall / September Intake</span>
              </div>
              <div class="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                ${[
                  ["Month -12 to -10","Sep–Nov","Research countries and course requirements. Plan any required English/admissions tests or German APS certificate."],
                  ["Month -9 to -7","Dec–Feb","Finalise 6–8 universities, draft SOP & collect 2–3 LORs."],
                  ["Month -6 to -5","Mar–Apr","Submit applications & scholarship forms before deadlines."],
                  ["Month -4 to -3","May–Jun","Compare offers, pay deposit, sanction Education Loan / GIC / Blocked Account."],
                  ["Month -2 to -1","Jul–Aug","Prepare the required visa documents. Confirm visa and travel conditions before non-refundable bookings."]
                ].map(([m, mo, desc], i) => `
                  <div class="p-3.5 rounded-2xl border border-[#d7e3f2] bg-[#f8fbff]">
                    <span class="inline-block px-2 py-0.5 rounded-md bg-[#2154bf] text-white font-bold text-[10px]">Step ${i+1} &middot; ${m}</span>
                    <p class="font-bold text-[#10244a] mt-1.5">${mo}</p>
                    <p class="text-[#526581] mt-1 leading-relaxed">${desc}</p>
                  </div>
                `).join("")}
              </div>
            </div>

            <div class="card p-6 space-y-3">
              <div class="flex justify-between items-center">
                <h2 class="text-lg font-bold text-[#10244a]">Core Document Readiness Checklist</h2>
                <span id="docProgress" class="text-xs font-bold text-[#047857]"></span>
              </div>
              <div class="grid sm:grid-cols-2 gap-2.5">
                ${DOCS.map((txt, i) => `
                  <label class="flex items-start gap-2.5 p-3 rounded-xl border border-[#eef3fa] bg-[#f8fafc] text-xs cursor-pointer">
                    <input type="checkbox" data-doc-idx="${i}" ${state.docChecks[i] ? "checked" : ""} class="mt-0.5 accent-[#2154bf]">
                    <span>${esc(txt)}</span>
                  </label>
                `).join("")}
              </div>
            </div>
          </section>
        `;

        const calcGrade = () => {
          const inputs=["#gVal","#gMax","#gPass"].map(sel=>root.querySelector(sel).value);
          const [raw,max,pass]=inputs.map(Number);
          const german=inputs.some(v=>v.trim()==="")?null:germanGrade(raw,max,pass);
          root.querySelector("#gradeOut").innerHTML = german===null
            ? '<p class="text-sm text-amber-800">Enter a valid score between your actual passing and maximum grades.</p>'
            : `<div class="p-3.5 rounded-2xl bg-[#f3f7fc] border border-[#d7e3f2]"><span class="text-xs">Recorded grade</span><strong class="block text-xl">${raw} / ${max}</strong></div><div class="p-3.5 rounded-2xl bg-[#e5efff] border border-[#b7cef0]"><span class="text-xs">Illustrative German grade</span><strong class="block text-xl">${german.toFixed(2)}</strong><small>1 best, 4 lowest pass</small></div>`;
        };
        root.querySelector("#gScale").addEventListener("change",()=> {
          const cgpa=root.querySelector("#gScale").value==="cgpa";
          root.querySelector("#gVal").value=cgpa?"8.2":"78";
          root.querySelector("#gVal").max=cgpa?"10":"100";
          root.querySelector("#gMax").value=cgpa?"10":"100";
          root.querySelector("#gPass").value=cgpa?"4":"40";
          calcGrade();
        });
        ["#gVal","#gMax","#gPass"].forEach(sel=>root.querySelector(sel).addEventListener("input",calcGrade));
        calcGrade();

        const calcExam = () => {
          const band = Number(root.querySelector("#ieltsSlider").value).toFixed(1);
          root.querySelector("#ieltsVal").textContent = band;
          const eq = englishComparison[band] || englishComparison["6.5"];
          root.querySelector("#examEqOut").innerHTML = `
            <table class="w-full text-xs text-left border-collapse">
              <thead><tr class="border-b border-[#d7e3f2] text-[#526581]"><th class="py-1.5">Exam</th><th class="py-1.5">Illustrative score</th><th class="py-1.5">Current fee</th><th class="py-1.5">Visa Note</th></tr></thead>
              <tbody>
                <tr class="border-b border-[#eef3fa]"><td class="py-2 font-bold">IELTS Academic</td><td>${band}</td><td>Check provider</td><td class="text-[#047857]">Check acceptance</td></tr>
                <tr class="border-b border-[#eef3fa]"><td class="py-2 font-bold"><a href="https://www.ets.org/toefl/institutions/ibt/score-scale-update.html" class="underline" target="_blank" rel="noopener noreferrer">TOEFL iBT (2026)</a></td><td>${eq.toefl} / 6</td><td>Check provider</td><td class="text-[#047857]">Check acceptance</td></tr>
                <tr class="border-b border-[#eef3fa]"><td class="py-2 font-bold"><a href="https://www.pearsonpte.com/pte-academic/scoring/" target="_blank" rel="noopener noreferrer" class="underline">PTE Academic</a></td><td>${eq.pte} / 90</td><td>Check provider</td><td class="text-[#047857]">Check acceptance</td></tr>
                <tr><td class="py-2 font-bold"><a href="https://englishtest.duolingo.com/institutions/scores" target="_blank" rel="noopener noreferrer" class="underline">Duolingo English Test</a></td><td>See provider chart</td><td>Check provider</td><td class="text-amber-700 font-semibold">Check visa acceptance</td></tr>
              </tbody>
            </table><p class="text-xs text-[#526581] mt-2">TOEFL now uses the 1–6 scale for tests taken from 21 January 2026. Comparisons use ETS and Pearson’s official overall-score charts; universities set their own overall and section minimums.</p>
          `;
        };
        root.querySelector("#ieltsSlider").addEventListener("input", calcExam);
        calcExam();

        const updateDocProg = () => {
          const done = state.docChecks.filter(Boolean).length;
          root.querySelector("#docProgress").textContent = `${done} / ${DOCS.length} ready`;
        };
        root.querySelectorAll("[data-doc-idx]").forEach(cb => cb.addEventListener("change", () => {
          state.docChecks[Number(cb.dataset.docIdx)] = cb.checked;
          save();
          updateDocProg();
        }));
        updateDocProg();

        // Append v4 Credential Eval + Returning to India + Pre-Departure Tracker
        const v4Wrap = document.createElement("section");
        v4Wrap.className = "max-w-6xl mx-auto px-4 sm:px-6 pb-10 space-y-6";
        const preDone = (state.preDepChecks || []).filter(Boolean).length;
        v4Wrap.innerHTML = `
          <div class="card p-5 sm:p-6 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 class="text-lg font-bold text-[#10244a]">Degree recognition and documents by country</h2>
                <p class="text-xs text-[#526581]">Use the country guides for specific requirements before paying fees.</p>
              </div>
              <span class="px-2.5 py-1 rounded-full bg-[#e5efff] text-[#184398] text-[11px] font-bold">Check official admissions</span>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-left border-collapse text-xs">
                <thead>
                  <tr class="border-b border-[#d7e3f2] text-[#526581]">
                    <th class="py-2 pr-3 font-semibold">Country</th>
                    <th class="py-2 px-3 font-semibold">Credential evaluation</th>
                    <th class="py-2 px-3 font-semibold">3-Yr Indian Degree</th>
                    <th class="py-2 px-3 font-semibold">Backlogs / failed subjects</th>
                    <th class="py-2 pl-3 font-semibold">Housing</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-[#eef3fa]">
                  ${DATA.countries.map(c => {
                    const info = V4_COUNTRY_INTEL[c.id] || {};
                    return `<tr>
                      <td class="py-2.5 pr-3 font-bold text-[#10244a] whitespace-nowrap"><a href="${countryLink(c.id)}" class="underline text-[#2154bf]">${esc(c.name)}</a></td>
                      <td class="py-2.5 px-3 text-[#344663]">${esc(info.evalReq || "—")}</td>
                      <td class="py-2.5 px-3 text-[#344663]">${esc(info.deg3yr || c.threeYr)}</td>
                      <td class="py-2.5 px-3 text-[#344663]">${esc(info.backlogNote || "—")}</td>
                      <td class="py-2.5 pl-3 text-[#344663]">${esc(info.housing || "—")}</td>
                    </tr>`;
                  }).join("")}
                </tbody>
              </table>
            </div>
          </div>

          <div class="card p-5 sm:p-6 bg-amber-50/70 border-amber-200 space-y-2.5">
            <h2 class="text-lg font-bold text-amber-950">Returning to India? Foreign Degree Recognition (2025–2026)</h2>
            <p class="text-xs sm:text-sm text-amber-900 leading-relaxed">
              Under the <strong>UGC (Recognition and Grant of Equivalence to Qualifications obtained from Foreign Educational Institutions) Regulations, 2025</strong> (effective 4 April 2025), the <strong>UGC</strong>—not AIU—issues academic equivalence online under its <a href="https://www.ugc.gov.in/regulations/" target="_blank" rel="noopener noreferrer" class="underline">published regulations</a>.
            </p>
            <p class="text-xs sm:text-sm text-red-900 bg-white/80 border border-red-200 rounded-xl p-3">
              <strong>Critical Regulated Profession Exception:</strong> Degrees in <strong>Medicine (NMC)</strong>, <strong>Law (BCI)</strong>, <strong>Architecture (COA)</strong>, <strong>Pharmacy (PCI)</strong>, and <strong>Nursing (INC)</strong> fall strictly outside UGC equivalence. Always verify recognition and licensing exams with the respective Indian statutory council before paying any tuition deposit.
            </p>
          </div>

          <div class="card p-5 sm:p-6 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 class="text-lg font-bold text-[#10244a]">Offer-to-Arrival (Pre-Departure) Tracker</h2>
                <p class="text-xs text-[#526581]">What happens after you get your offer letter—covering deposits, scams, forex, insurance &amp; border entry.</p>
              </div>
              <span class="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">${preDone} / ${V4_PREDEP_ITEMS.length} Done</span>
            </div>
            <div class="grid sm:grid-cols-2 gap-2.5">
              ${V4_PREDEP_ITEMS.map((item, idx) => `
                <label class="flex items-start gap-2.5 p-3 rounded-xl border ${state.preDepChecks[idx] ? "border-emerald-200 bg-emerald-50/50" : "border-[#d7e3f2] bg-white"} cursor-pointer text-xs text-[#344663]">
                  <input type="checkbox" data-predep-i="${idx}" ${state.preDepChecks[idx] ? "checked" : ""} class="mt-0.5 rounded accent-[#2154bf]">
                  <span class="${state.preDepChecks[idx] ? "line-through text-[#526581]" : ""}">${esc(item)}</span>
                </label>
              `).join("")}
            </div>
          </div>
        `;
        root.appendChild(v4Wrap);
        v4Wrap.querySelectorAll("[data-predep-i]").forEach(cb => {
          cb.addEventListener("change", () => {
            state.preDepChecks[Number(cb.dataset.predepI)] = cb.checked;
            save();
            renderTools(root);
          });
        });
      }

      function renderUniversities(root) {
        root.innerHTML = `
          <section class="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-5">
            <div>
              <span class="text-xs font-bold uppercase tracking-wider text-[#2154bf]">118 institution records &middot; Check course details on official sites</span>
              <h1 class="text-2xl sm:text-3xl font-bold text-[#10244a] mt-1">Find a university abroad</h1><p class="text-sm text-[#526581]">Filter by country and broad study field. Start months are country-level guidance, not a university’s deadline. Fee evidence covers particular programmes, not every degree.</p>
            </div>
            <div class="card p-4 flex flex-wrap items-center gap-2.5 text-xs">
              <input id="uSearch" aria-label="Search universities" type="search" value="${esc(state.uniSearch)}" placeholder="Search university or city..." class="flex-1 min-w-[180px] rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm">
              <select id="uCountry" aria-label="Country filter" class="rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm">
                <option value="">All 12 countries</option>
                ${DATA.countries.map(c => `<option value="${esc(c.id)}" ${state.uniCountry===c.id?"selected":""}>${esc(c.name)}</option>`).join("")}
              </select>
              <select id="uTrack" aria-label="Study field filter" class="rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm">
                <option value="all" ${state.uniTrack === "all" ? "selected" : ""}>All Study Fields</option>
                ${["Computer", "Business", "Engineering", "Data", "Finance", "Design", "Health"].map(t => `<option value="${t}" ${state.uniTrack === t ? "selected" : ""}>${t}</option>`).join("")}
              </select>
              <select id="uIntake" aria-label="Typical country start months" class="rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm">
                <option value="all" ${state.uniIntake === "all" ? "selected" : ""}>All typical start months</option>
                <option value="fall" ${state.uniIntake === "fall" ? "selected" : ""}>Aug–Oct start (country)</option>
                <option value="spring" ${state.uniIntake === "spring" ? "selected" : ""}>Jan–Apr start (country)</option>
              </select>
              <label class="inline-flex items-center gap-1.5 font-semibold px-3 py-2 rounded-xl bg-[#f3f7fc] border border-[#d7e3f2] cursor-pointer"><input id="uFeesOnly" type="checkbox" ${state.uniFees?"checked":""}> Programme fee evidence</label>
              <label class="inline-flex items-center gap-1.5 font-semibold px-3 py-2 rounded-xl bg-[#ecfdf5] border border-[#a7f3d0] text-[#047857] cursor-pointer"><input id="uPublicLow" type="checkbox" ${state.uniPublic?"checked":""}> Public institutions</label>
              <button type="button" id="uReset" class="px-3 py-2 border rounded-xl">Clear filters</button><span id="uCount" role="status" class="font-bold text-[#526581]"></span>
            </div>
            <div id="uGrid" class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4"></div>
          </section>
        `;

        const draw = () => {
          const q = root.querySelector("#uSearch").value.trim().toLowerCase();
          const cid = root.querySelector("#uCountry").value;
          const trk = root.querySelector("#uTrack").value;
          const ink = root.querySelector("#uIntake").value;
          state.uniTrack = trk; state.uniIntake = ink;
          const fOnly = root.querySelector("#uFeesOnly").checked;
          const pLow = root.querySelector("#uPublicLow").checked;
          Object.assign(state,{uniSearch:root.querySelector("#uSearch").value,uniCountry:cid,uniFees:fOnly,uniPublic:pLow}); save();
          const list = DATA.universities.filter(u => {
            const countryObj = DATA.countries.find(c => c.id === u.countryId);
            const cName = countryObj?.name || "";
            const cIntakes = ((V4_COUNTRY_INTEL[u.countryId] || {}).intakes || []).join(" ").toLowerCase();
            const okTrack = fieldMatches(u.degrees,trk);
            const okIntake = ink === "all" || (ink === "fall" ? /(aug|sep|oct)/.test(cIntakes) : /(jan|feb|mar|apr)/.test(cIntakes));
            return `${u.name} ${u.city} ${cName} ${u.degrees.join(" ")}`.toLowerCase().includes(q)
              && (!cid || u.countryId === cid)
              && okTrack && okIntake
              && (!fOnly || u.hasFees)
              && (!pLow || /public/i.test(u.type));
          });
          root.querySelector("#uCount").textContent = `${list.length} ${list.length===1?"university":"universities"}`;
          root.querySelector("#uGrid").innerHTML = list.map(u => {
            const cName = DATA.countries.find(c => c.id === u.countryId)?.name || "";
            const saved = isSaved("university", u.id);
            const cmp = state.compareUnis.includes(u.id);
            return `
              <article class="card p-4 flex flex-col justify-between">
                <div>
                  <div class="flex flex-wrap gap-1 mb-1.5">
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${u.publicLow ? "bg-[#ecfdf5] text-[#047857]" : "bg-[#f3f7fc] text-[#344663]"}">${u.publicLow ? "Public · Low Tuition" : esc(u.type)}</span>
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#e5efff] text-[#184398]">Check teaching language</span>
                    ${u.hasFees ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800">Programme fee evidence</span>` : ""}
                  </div>
                  <h3 class="font-bold text-sm text-[#10244a]">${esc(u.name)}</h3>
                  <p class="text-xs text-[#526581] mt-0.5">${esc(u.city)} &middot; ${esc(cName)}</p>
                </div>
                <div class="mt-3 pt-3 border-t border-[#eef3fa] space-y-1.5">
                  <div class="flex gap-1.5">
                    <button type="button" data-save-type="university" data-save-id="${esc(u.id)}" data-save-title="${esc(u.name)}" data-save-detail="${esc(cName)}" aria-pressed="${saved}" class="save-btn flex-1 py-1.5 rounded-xl border border-[#d7e3f2] text-xs font-semibold">${saved ? "&#10003; Saved" : "+ Shortlist"}</button>
                    <button type="button" data-cmp-kind="uni" data-cmp-id="${esc(u.id)}" data-cmp-label="${esc(u.name)}" aria-pressed="${cmp}" class="cmp-btn flex-1 py-1.5 rounded-xl border border-[#d7e3f2] text-xs font-semibold">${cmp ? "&#10003; Compare" : "+ Compare"}</button>
                  </div>
                  <div class="flex justify-between items-center text-[11px]">
                    ${u.url ? `<a href="${esc(u.url)}" target="_blank" rel="noopener noreferrer" class="text-[#2154bf] font-semibold hover:underline">Official Admissions &rarr;</a>` : "<span></span>"}
                    <a href="./universities/?country=${encodeURIComponent(u.countryId)}&amp;search=${encodeURIComponent(u.name)}" class="text-[#2154bf]">View programme evidence &rarr;</a>
                  </div>
                </div>
              </article>
            `;
          }).join("") || '<p class="card p-5">No universities match these filters. Try clearing one or more filters or use the programme finder.</p>';
        };
        ["#uSearch","#uCountry","#uTrack","#uIntake","#uFeesOnly","#uPublicLow"].forEach(s => {
          root.querySelector(s).addEventListener("input", draw);
          root.querySelector(s).addEventListener("change", draw);
        });
        root.querySelector("#uReset").addEventListener("click",()=>{Object.assign(state,{uniSearch:"",uniCountry:"",uniTrack:"all",uniIntake:"all",uniFees:false,uniPublic:false});save();renderUniversities(root);});
        draw();
      }

      function renderReadiness(root) {
        root.innerHTML = `
          <section class="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-5">
            <div class="inline-flex p-1 rounded-2xl bg-white border border-[#d7e3f2] mb-2">
              <button type="button" data-view="readiness" aria-pressed="true" class="pill px-3.5 py-1.5 rounded-xl text-xs font-semibold">Visa preparation</button>
              <button type="button" data-view="tools" aria-pressed="false" class="pill px-3.5 py-1.5 rounded-xl text-xs font-semibold">Scores, recognition &amp; checklist</button>
            </div>
            <h1 class="text-2xl sm:text-3xl font-bold text-[#10244a]">Check your study readiness</h1><p class="text-sm text-[#526581]">Replace the example marks and budget with your figures. This compares estimated tuition and living costs, not your admission chances.</p>
            <div class="card p-5 space-y-4">
              <div class="grid sm:grid-cols-3 gap-4 text-xs font-semibold text-[#344663]">
                <label class="grid gap-1">Marks %<input id="rM" type="number" min="0" max="100" value="${esc(state.readinessMarks)}" class="rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm"></label>
                <label class="grid gap-1">Annual budget (₹ lakh) <span id="rBH" class="text-[#2154bf]"></span><input id="rB" type="number" min="0" max="10000" step="0.5" value="${esc(state.readinessBudget/LAKH)}" class="rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm"></label>
                <label class="grid gap-1">English Test<select id="rE" class="rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm"><option value="done" ${state.readinessEnglish==="done"?"selected":""}>Completed / waiver confirmed</option><option value="plan" ${state.readinessEnglish==="plan"?"selected":""}>Planned</option><option value="no" ${state.readinessEnglish==="no"?"selected":""}>Not started</option></select></label>
              </div>
              <p id="readinessSummary" class="text-xs text-[#526581]"></p><div id="rOut" class="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-3 border-t border-[#eef3fa]"></div>
            </div>
          </section>
        `;
        const run = () => {
          const b = bounded(root.querySelector("#rB").value,0,10000)*LAKH;
          root.querySelector("#rBH").textContent = `(${fmtLakhs(b)}/yr)`;
          const marks = Math.min(100,Math.max(0,Number(root.querySelector("#rM").value)||0));
          state.readinessBudget=b; state.readinessMarks=marks; state.readinessEnglish=root.querySelector("#rE").value; save();
          const test = {"done":"Test completed or waiver reported","plan":"Test planned","no":"Test not started"}[state.readinessEnglish];
          root.querySelector("#readinessSummary").textContent = `Your profile: ${marks}% · ${test}. Check each programme's actual requirements; the cards compare budget only.`;
          const rows = DATA.countries.map(c => {
            const ann = c.annualTuitionInr + 12 * c.monthlyLivingInr;
            const sc = b >= ann ? 1 : 0;
            return { c, ann, sc };
          }).sort((a,b) => b.sc - a.sc);
          root.querySelector("#rOut").innerHTML = rows.map(r => `
            <article class="p-4 rounded-2xl border border-[#d7e3f2] bg-[#f8fafc]">
              <div class="flex justify-between"><strong class="text-sm">${esc(r.c.name)}</strong><span class="px-2 py-0.5 rounded-full text-xs font-bold ${r.sc === 1 ? "bg-[#ecfdf5] text-[#047857]" : "bg-[#e5efff] text-[#184398]"}">${r.sc ? "Within estimate" : "Funding gap"}</span></div>
              <p class="text-xs text-[#526581] mt-1">Estimated tuition + living: <strong>${fmtLakhs(r.ann)}/yr</strong></p>
              <p class="text-[11px] text-[#526581] mt-1">Work after graduation: ${esc(r.c.psw)}</p>
            </article>
          `).join("");
        };
        root.querySelectorAll("input,select").forEach(x => { x.addEventListener("input", run); x.addEventListener("change", run); });
        run();

        const riskWrap = document.createElement("section");
        riskWrap.className = "max-w-5xl mx-auto px-4 sm:px-6 pb-10 space-y-5";
        const riskItems = [
          ["gap", "Unexplained gap year(s) or drop year without work/course/medical timeline proof"],
          ["backlogs", "Active or cleared backlogs that need explanation"],
          ["suddenDeposit", "Large or unusual recent bank deposit that needs a documented explanation"],
          ["courseMismatch", "Target programme does not clearly connect to prior degree or work experience"],
          ["sponsorMismatch", "Sponsor’s income or financial evidence needs clarification"],
          ["priorRefusal", "Any prior student/visitor visa refusal or overstay in any country"]
        ];
        riskWrap.innerHTML = `
          <div class="card p-5 sm:p-6 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 class="text-xl font-bold text-[#10244a]">6 questions to discuss before applying for a visa</h2>
                <p class="text-xs text-[#526581]">Tick any items that apply to you. This is a preparation checklist, not a score or visa approval prediction.</p>
              </div>
              <span id="visaRiskBadge" class="px-3 py-1 rounded-full text-xs font-bold bg-[#f3f7fc] text-[#344663] border border-[#d7e3f2]">No items selected</span>
            </div>
            <div class="grid sm:grid-cols-2 gap-2.5">
              ${riskItems.map(([key, label]) => `
                <label class="flex items-start gap-2.5 p-3 rounded-xl border border-[#d7e3f2] bg-[#f8fbff] text-xs text-[#344663] cursor-pointer">
                  <input type="checkbox" data-risk-k="${key}" ${state.visaRisk[key] ? "checked" : ""} class="mt-0.5 accent-amber-600">
                  <span>${esc(label)}</span>
                </label>
              `).join("")}
            </div>
            <div id="visaRiskAdvice" class="p-4 rounded-xl bg-[#f3f7fc] border border-[#d7e3f2] text-xs text-[#344663]"></div>
          </div>

          <div class="card p-5 sm:p-6 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h2 class="text-lg font-bold text-[#10244a]">Country-wise official requirements to check</h2>
              <button id="toggleAllVisaBtn" type="button" class="px-3 py-1.5 rounded-xl border border-[#d7e3f2] text-xs font-bold text-[#184398] hover:bg-[#f3f7fc]">${state.showAllVisa ? "Show fewer countries" : "Show all 12 countries"}</button>
            </div>
            <div id="visaCountryGrid" class="grid md:grid-cols-2 gap-3">
              ${(state.showAllVisa ? DATA.countries : DATA.countries.slice(0, 6)).map(c => {
                const info = V4_COUNTRY_INTEL[c.id] || {};
                return `<div class="p-4 rounded-xl border border-[#d7e3f2] bg-white space-y-1.5 text-xs">
                  <p class="font-bold text-sm text-[#10244a]">${esc(c.name)}</p>
                  <p class="text-[#344663]"><strong>Proof of Funds:</strong> ${esc(info.proofFunds || "—")}</p>
                  <p class="text-[#344663]"><strong>Fees &amp; Health:</strong> ${esc(info.visaFeeNote || "—")}</p>
                  <p class="text-[#344663]"><strong>Work and graduation:</strong> ${esc(info.workDetails)}</p>
                  <p><strong>Visa route:</strong> ${esc(info.visaRoute)}</p><a href="${countryLink(c.id)}" class="text-[#2154bf] underline">Country-specific visa guide</a> ${(info.visaSources||[]).map(x=>`<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer" class="text-[#2154bf] underline">${esc(x.title)}</a>`).join(" · ")}
                </div>`;
              }).join("")}
            </div>
          </div>
        `;
        root.appendChild(riskWrap);
        const updateRisk = () => {
          const flags = Object.values(state.visaRisk).filter(Boolean).length;
          const badge = riskWrap.querySelector("#visaRiskBadge");
          const adv = riskWrap.querySelector("#visaRiskAdvice");
          if (flags === 0) {
            badge.className = "px-3 py-1 rounded-full text-xs font-bold bg-[#f3f7fc] text-[#344663] border border-[#d7e3f2]";
            badge.textContent = "No items selected";
            adv.innerHTML = "<strong>No items selected. This is not a visa decision or approval prediction.</strong> Check your country’s official requirements and confirm that your documents and application details are accurate and consistent.";
          } else if (flags > 0) {
            badge.className = "px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-900 border border-amber-200";
            badge.textContent = `${flags} item${flags===1?"":"s"} to review`;
            adv.innerHTML = "<strong>Address before filing.</strong> Document flagged items transparently with official proofs (ITR, work/medical letters, bridge courses, or cleared-backlog transcripts). Avoid applying via commission-driven agents promising 'guaranteed visas'.";
          }
        };
        riskWrap.querySelectorAll("[data-risk-k]").forEach(cb => {
          cb.addEventListener("change", () => {
            state.visaRisk[cb.dataset.riskK] = cb.checked;
            save();
            updateRisk();
          });
        });
        updateRisk();
        const tvb = riskWrap.querySelector("#toggleAllVisaBtn");
        if (tvb) tvb.addEventListener("click", () => { state.showAllVisa = !state.showAllVisa; save(); renderReadiness(root); });
      }

      function getBudgetDefaults(c) {
        return [state.costTuition>=0?state.costTuition:c.annualTuitionInr,state.costLiving>=0?state.costLiving:c.monthlyLivingInr,state.costOneOff>=0?state.costOneOff:c.ancillaryInr];
      }
      function calcCostMetrics() {
        const c=DATA.countries.find(x=>x.id===state.costCountry)||DATA.countries[0];
        const [tuition,living,oneOff]=getBudgetDefaults(c);
        const m=estimateCost({duration:state.costDur,tuition,living,oneOff,available:state.costFunds,inflation:state.costInflation,buffer:state.costBuffer,rate:state.emiRate,years:state.emiYears});
        const a=estimateTcs({transfer:state.remit1,prior:state.prior1,qualifyingLoan:state.tcsSource==="loan"?state.remit1:0});
        const b=state.tcsPans===2?estimateTcs({transfer:state.remit2,prior:state.prior2,qualifyingLoan:state.loan2?state.remit2:0}):estimateTcs({transfer:0});
        return {...m,c,info:V4_COUNTRY_INTEL[c.id],a,b,tcs2026:a.tcs+b.tcs,hasTransfer:a.transfer+b.transfer>0};
      }

      function renderCost(root) {
        const m=calcCostMetrics();
        const moneyInput=(label,id,v,help="")=>`<label class="grid gap-1 text-sm font-semibold text-[#344663]">${label}<input id="${id}" type="number" min="0" max="10000" step="0.1" inputmode="decimal" value="${esc(Number((v/LAKH).toFixed(3)))}" class="rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm"><small class="font-normal text-[#526581]">${help}</small></label>`;
        root.innerHTML = `
          <section class="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
            <div>
              <div class="inline-flex p-1 rounded-2xl bg-white border border-[#d7e3f2] mb-3">
                <button type="button" data-view="cost" aria-pressed="true" class="pill px-3.5 py-1.5 rounded-xl text-xs font-semibold">Cost calculator</button>
                <button type="button" data-view="scholarships" aria-pressed="false" class="pill px-3.5 py-1.5 rounded-xl text-xs font-semibold">Scholarships &amp; funding</button>
              </div>
              <h1 class="text-2xl sm:text-3xl font-bold text-[#10244a]">How much will studying abroad cost?</h1>
              <p class="text-sm text-[#526581] mt-1">Start with a country estimate, enter your actual university's costs, and see what your family still needs. All money inputs below are in lakhs of Indian rupees (1 lakh = ₹1,00,000).</p>
            </div>
            <div class="card p-5 space-y-4">
              <h2 class="text-lg font-bold text-[#10244a]">1. Choose your course and budget</h2>
              <div class="grid sm:grid-cols-2 gap-3 text-sm font-semibold text-[#344663]">
                <label class="grid gap-1">Country<select id="ccC" class="rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm">${DATA.countries.map(c=>`<option value="${esc(c.id)}" ${state.costCountry===c.id?"selected":""}>${esc(c.name)}</option>`).join("")}</select></label>
                <label class="grid gap-1">Course duration (years)<input id="ccD" type="number" min="0.5" max="8" step="0.5" value="${esc(state.costDur)}" class="rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm"></label>
              </div>
              <div class="flex flex-wrap gap-2 text-xs font-semibold">${[[1,"1 year"],[1.5,"1.5 years"],[2,"2 years"],[3,"3 years"],[4,"4 years"]].map(([v,l])=>`<button type="button" data-dur="${v}" aria-pressed="${state.costDur===v}" class="pill px-3 py-1.5 rounded-xl border border-[#d7e3f2]">${l}</button>`).join("")}</div>
              <p class="text-xs text-[#526581]">Starting amounts are country-level planning assumptions, not a university fee quote. Replace them with your offer, accommodation and actual travel costs. <a href="./fees/" class="underline text-[#2154bf]">Browse published programme fee evidence</a>.</p>
              <div class="grid sm:grid-cols-2 gap-3">
                ${moneyInput("Annual tuition (₹ lakh)","ccTuition",m.tuition,"Course fees per academic year")}
                ${moneyInput("Monthly living cost (₹ lakh)","ccLiving",m.living,"Rent, food, transport, everyday expenses")}
                ${moneyInput("One-off costs (₹ lakh)","ccOneOff",m.oneOff,"Visa, health costs, travel and setup; avoid counting the same cost twice")}
                ${moneyInput("Savings + confirmed non-repayable aid (₹ lakh)","ccF",state.costFunds,"Total available for the whole course; do not include loans or a hoped-for scholarship")}
              </div>
              <button type="button" id="ccReset" class="text-sm font-semibold text-[#2154bf] underline">Restore country cost estimates</button>
              <details class="p-3 rounded-xl bg-[#f3f7fc] border border-[#d7e3f2]">
                <summary class="text-sm font-semibold cursor-pointer">Optional: inflation and emergency reserve</summary>
                <div class="grid sm:grid-cols-2 gap-3 mt-3">
                  <label class="grid gap-1 text-sm">Annual cost increase (%)<input id="ccInflation" type="number" min="0" max="20" step="1" value="${esc(state.costInflation)}" class="rounded-xl border p-2"></label>
                  <label class="grid gap-1 text-sm">Extra emergency buffer (%)<input id="ccBuffer" type="number" min="0" max="50" step="1" value="${esc(state.costBuffer)}" class="rounded-xl border p-2"></label>
                </div>
                <p class="text-xs text-[#526581] mt-2">These are adjustable assumptions, not forecasts. Prices and exchange rates can change.</p>
              </details>
              <div id="ccOut" role="status" class="grid sm:grid-cols-3 gap-3 pt-3 border-t border-[#eef3fa]"></div>
              <div id="ccBreakdown" class="p-4 rounded-xl bg-[#f8fbff] border border-[#d7e3f2] text-sm"></div>
            </div>
            <div class="card p-5 space-y-3">
              <h2 class="text-lg font-bold text-[#10244a]">2. Estimate a monthly loan repayment (EMI)</h2>
              <p class="text-sm text-[#526581]">EMI means the monthly instalment you would pay if you borrowed the estimated funding gap. This assumes a fixed rate, immediate monthly repayment and no fees or study-period interest; real lenders may differ.</p>
              <div class="grid sm:grid-cols-2 gap-4">
                <label class="grid gap-1 text-sm">Annual interest rate (%)<input id="ccRate" type="number" min="0" max="25" step="0.25" value="${esc(state.emiRate)}" class="rounded-xl border p-2"></label>
                <label class="grid gap-1 text-sm">Repayment years<input id="ccYrs" type="number" min="1" max="30" step="1" value="${esc(state.emiYears)}" class="rounded-xl border p-2"></label>
              </div>
              <p id="emiBadge" role="status" class="font-bold text-lg text-[#184398]"></p><p id="emiTotal" class="text-xs text-[#526581]"></p>
              <a href="./scholarships/" class="text-sm text-[#2154bf] underline">Explore other verified funding routes</a>
            </div>
            <div class="card p-5 space-y-4">
              <h2 class="text-lg font-bold text-[#10244a]">3. Optional: tax collected on money sent abroad (TCS)</h2>
              <p class="text-sm text-[#526581]">Calculate this only if you know the education payment you intend to send from India. It is separate from tuition and is a potential temporary cash requirement, not the final tax or a college charge.</p>
              <label class="grid gap-1 text-sm font-semibold">Whose actual payments are you estimating?<select id="ccPans" class="rounded-xl border p-2"><option value="1" ${state.tcsPans===1?"selected":""}>One person</option><option value="2" ${state.tcsPans===2?"selected":""}>Two eligible people</option></select><small class="font-normal text-[#526581]">Use two only if each person is independently eligible and actually plans to remit funds.</small></label>
              <div class="grid sm:grid-cols-2 gap-3">
                ${moneyInput("Planned education transfer (₹ lakh)","ccRemit1",state.remit1,"Amount this person will actually send")}
                ${moneyInput("Earlier LRS transfers this tax year (₹ lakh)","ccPrior1",state.prior1,"April to March; confirm the cumulative amount with your bank")}
              </div>
              <label class="grid gap-1 text-sm font-semibold">Source of this transfer<select id="ccTcs" class="rounded-xl border p-2"><option value="personal" ${state.tcsSource!=="loan"?"selected":""}>Personal funds (education purpose)</option><option value="loan" ${state.tcsSource==="loan"?"selected":""}>Qualifying loan (confirmed)</option></select></label>
              <div id="ccSecond" class="${state.tcsPans===2?"":"hidden"} space-y-3 border-t pt-3">
                <p class="text-sm font-semibold">Second eligible person’s actual transfer</p>
                <div class="grid sm:grid-cols-2 gap-3">${moneyInput("Second person’s education transfer (₹ lakh)","ccRemit2",state.remit2)}${moneyInput("Their earlier LRS transfers (₹ lakh)","ccPrior2",state.prior2)}</div>
                <label class="flex gap-2 text-sm"><input type="checkbox" id="ccLoan2" ${state.loan2?"checked":""}>This entire second transfer is from a bank-confirmed qualifying education loan</label>
              </div>
              <div id="ccUpfront" class="p-4 rounded-xl bg-[#f3f7fc] border border-[#d7e3f2] text-sm" role="status"></div>
              <p class="text-xs text-[#526581]">Under section 394 of the Income-tax Act 2025 as amended for 2026, education-purpose LRS remittances may attract 2% TCS on amounts above the ₹10 lakh aggregate threshold. Qualifying education-loan transfers can be exempt under the statutory conditions. This tool does not advise splitting transfers. Mixed sources, earlier transfers for other purposes, bank classification, eligibility and tax credit require bank or tax-adviser advice. <a href="${officialTax}" target="_blank" rel="noopener noreferrer" class="underline">Income Tax Act</a> · <a href="${officialRbi}" target="_blank" rel="noopener noreferrer" class="underline">RBI LRS rules</a>.</p>
              <p class="text-xs text-[#526581]">Visa financial evidence is different from your study budget. <a href="${countryLink(m.c.id)}" id="ccVisaLink" class="underline">Read the destination’s official-source visa guide</a>.</p>
            </div>
            <div class="card p-5 space-y-2">
              <h2 class="text-lg font-bold">4. Discuss the numbers with your family</h2>
              <p class="text-sm text-[#526581]">Open your Parent Brief for an explanation of your current estimate, funding gap and saved choices.</p>
              <button type="button" id="ccParent" class="px-4 py-2 rounded-xl bg-[#2154bf] text-white text-sm font-bold">Open Parent Brief</button>
            </div>
          </section>
        `;
        const input=id=>root.querySelector("#"+id);
        const money=id=>bounded(input(id).value,0,10000)*LAKH;
        const run=()=>{
          Object.assign(state,{costCountry:input("ccC").value,costDur:bounded(input("ccD").value,.5,8,1),costTuition:money("ccTuition"),costLiving:money("ccLiving"),costOneOff:money("ccOneOff"),costFunds:money("ccF"),costInflation:bounded(input("ccInflation").value,0,20,5),costBuffer:bounded(input("ccBuffer").value,0,50,10),emiRate:bounded(input("ccRate").value,0,25,10.5),emiYears:bounded(input("ccYrs").value,1,30,10),tcsPans:Number(input("ccPans").value)===2?2:1,tcsSource:input("ccTcs").value,remit1:money("ccRemit1"),prior1:money("ccPrior1"),remit2:money("ccRemit2"),prior2:money("ccPrior2"),loan2:input("ccLoan2").checked}); save();
          const x=calcCostMetrics();
          input("ccSecond").classList.toggle("hidden",state.tcsPans!==2);
          root.querySelectorAll("[data-dur]").forEach(btn=>btn.setAttribute("aria-pressed",String(Number(btn.dataset.dur)===x.duration)));
          input("ccOut").innerHTML=`<div class="p-4 rounded-xl bg-[#e5efff] border border-[#b7cef0]"><span class="text-sm">Full course estimate</span><strong class="block text-xl">${fmtLakhs(x.total)}</strong><small>All years including reserve</small></div><div class="p-4 rounded-xl bg-[#f3f7fc] border border-[#d7e3f2]"><span class="text-sm">First-year budget</span><strong class="block text-xl">${fmtLakhs(x.firstYear)}</strong><small>Including one-off costs and reserve</small></div><div class="p-4 rounded-xl bg-amber-50 border border-amber-200"><span class="text-sm">Still to arrange</span><strong class="block text-xl">${fmtLakhs(x.gap)}</strong><small>Full cost less savings and confirmed aid</small></div>`;
          input("ccBreakdown").innerHTML=`<strong>Where the money goes</strong><dl class="grid grid-cols-2 gap-2 mt-2"><dt>Tuition, all years</dt><dd class="text-right">${fmtInr(x.tuitionTotal)}</dd><dt>Living, all years</dt><dd class="text-right">${fmtInr(x.livingTotal)}</dd><dt>One-off costs</dt><dd class="text-right">${fmtInr(x.oneOff)}</dd><dt>Emergency reserve</dt><dd class="text-right">${fmtInr(x.reserve)}</dd><dt>Savings / confirmed aid</dt><dd class="text-right">${fmtInr(x.available)}</dd></dl>`;
          input("emiBadge").textContent=x.gap>0?`Estimated EMI: ${fmtInr(x.emi)} per month`:"Estimated funding gap: ₹0 (no gap-based loan modeled)";
          input("emiTotal").textContent=x.gap>0?`If you borrow ${fmtInr(x.gap)}, total repayment over ${x.years} years is about ${fmtInr(x.repayTotal)}.`:"";
          input("ccUpfront").innerHTML=x.hasTransfer?`<strong>Estimated TCS: ${fmtInr(x.tcs2026)}</strong><p>First person: ${fmtInr(x.a.tcs)}${state.tcsPans===2?` · second person: ${fmtInr(x.b.tcs)}`:""}. Total payment plus estimated collection: ${fmtInr(x.a.transfer+x.b.transfer+x.tcs2026)}.</p>`:"Enter the planned education transfer amount to estimate TCS. This is not included in your course total.";
          input("ccVisaLink").href=countryLink(x.c.id);
        };
        const resetCountry=()=>{state.costCountry=input("ccC").value; const c=DATA.countries.find(x=>x.id===state.costCountry); input("ccTuition").value=c.annualTuitionInr/LAKH; input("ccLiving").value=c.monthlyLivingInr/LAKH; input("ccOneOff").value=c.ancillaryInr/LAKH;run();};
        root.querySelectorAll("input,select").forEach(el=>{if(el.id!=="ccC"){el.addEventListener("input",run);el.addEventListener("change",run);}});
        input("ccC").addEventListener("change",resetCountry);
        input("ccReset").addEventListener("click",resetCountry);
        root.querySelectorAll("[data-dur]").forEach(b=>b.addEventListener("click",()=>{input("ccD").value=b.dataset.dur;run();}));
        input("ccParent").addEventListener("click",openParentBriefModal);
        run();
      }

      function renderScholarships(root) {
        root.innerHTML = `
          <section class="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-5">
            <div class="flex flex-wrap items-end justify-between gap-3">
              <div>
                <div class="inline-flex p-1 rounded-2xl bg-white border border-[#d7e3f2] mb-3">
                  <button type="button" data-view="cost" aria-pressed="false" class="pill px-3.5 py-1.5 rounded-xl text-xs font-semibold">Cost calculator</button>
                  <button type="button" data-view="scholarships" aria-pressed="true" class="pill px-3.5 py-1.5 rounded-xl text-xs font-semibold">Scholarships &amp; funding</button>
                </div>
                <h1 class="text-2xl sm:text-3xl font-bold text-[#10244a]">Find scholarships and funding</h1>
                <p class="text-sm text-[#526581] mt-1">Funding sources include scholarships, repayable loans, grants and search directories. A listing does not mean that applications are open, you qualify, or the award covers the full cost.</p>
              </div>
              <span class="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">Check current provider terms</span>
            </div>
            <div class="card p-4 grid sm:grid-cols-4 gap-3 text-xs font-semibold text-[#344663]">
              <input id="schSearch" aria-label="Search scholarships" type="search" value="${esc(state.scholSearch)}" placeholder="Search Chevening, DAAD, Pearson..." class="rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm font-normal">
              <select id="schLevel" aria-label="Study level" class="rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm"><option value="all" ${state.scholLevel === "all" ? "selected" : ""}>All Levels (UG/PG)</option><option value="pg" ${state.scholLevel === "pg" ? "selected" : ""}>Master's / PG</option><option value="ug" ${state.scholLevel === "ug" ? "selected" : ""}>Undergraduate / UG</option></select>
              <select id="schCountry" aria-label="Destination" class="rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm"><option value="all" ${state.scholCountry === "all" ? "selected" : ""}>All Destinations</option>${DATA.countries.map(c => `<option value="${esc(c.id)}" ${state.scholCountry === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select>
              <select id="schType" aria-label="Funding type" class="rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm"><option value="all" ${state.scholType === "all" ? "selected" : ""}>All Funding Types</option><option value="Scholarship" ${state.scholType === "Scholarship" ? "selected" : ""}>Scholarship</option><option value="Tuition subsidy" ${state.scholType === "Tuition subsidy" ? "selected" : ""}>Tuition subsidy</option><option value="Varies" ${state.scholType === "Varies" ? "selected" : ""}>Varies by programme</option><option value="Stipend" ${state.scholType === "Stipend" ? "selected" : ""}>Stipend</option><option value="Loan / Partial" ${state.scholType === "Loan / Partial" ? "selected" : ""}>Loan / Partial</option></select>
            </div>
            <p id="schCount" role="status" class="text-sm text-[#526581]"></p><button id="schReset" type="button" class="text-sm text-[#2154bf] underline">Clear scholarship filters</button><div id="schGrid" class="grid md:grid-cols-2 gap-4"></div>
          </section>
        `;
        const drawSch = () => {
          const list = V4_SCHOLARSHIPS.filter(s => {
            if (state.scholLevel !== "all" && s.level !== "all" && s.level !== state.scholLevel) return false;
            if (state.scholCountry !== "all" && !s.countries.includes("global") && !s.countries.includes(state.scholCountry)) return false;
            if (state.scholType !== "all" && s.type !== state.scholType) return false;
            const q = state.scholSearch.trim().toLowerCase();
            if (q && !`${s.name} ${s.countryLabel} ${s.elig} ${s.coverage}`.toLowerCase().includes(q)) return false;
            return true;
          });
          root.querySelector("#schCount").textContent=list.length+" funding options";
          root.querySelector("#schGrid").innerHTML = list.map(s => `
            <article class="card p-5 flex flex-col justify-between gap-3">
              <div class="space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="px-2.5 py-0.5 rounded-full bg-[#e5efff] text-[#184398] text-[11px] font-bold">${esc(s.type)}</span>
                  <span class="text-[11px] font-semibold text-[#526581]">${esc(s.countryLabel)}</span>
                </div>
                <h2 class="text-base font-bold text-[#10244a]">${esc(s.name)}</h2>
                <p class="text-xs text-[#344663]"><strong>Covers:</strong> ${esc(s.coverage)}</p>
                <p class="text-xs text-[#344663]"><strong>Before applying:</strong> ${esc(s.elig)}</p>
                <p class="text-[11px] text-amber-800 font-semibold">Application timing: ${esc(s.deadline)}</p>
              </div>
              <div class="flex items-center justify-between pt-2 border-t border-[#eef3fa]">
                <a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" class="text-xs font-bold text-[#2154bf] hover:underline">Official Portal &rarr;</a>
                <button type="button" data-save-type="scholarship" data-save-id="${esc(s.id)}" data-save-title="${esc(s.name)}" data-save-detail="${esc(s.type)} · ${esc(s.countryLabel)}" class="save-btn px-3 py-1.5 rounded-lg border border-[#d7e3f2] text-xs font-semibold" aria-pressed="${isSaved("scholarship", s.id)}">${isSaved("scholarship", s.id) ? "Saved" : "+ Save"}</button>
              </div>
            </article>
          `).join("") || `<div class="card p-8 text-center text-sm text-[#526581] md:col-span-2">No scholarships match those filters. Try selecting "All Levels" or "All Destinations".</div>`;
        };
        root.querySelector("#schSearch").addEventListener("input", e => { state.scholSearch = e.target.value; save(); drawSch(); });
        root.querySelector("#schLevel").addEventListener("change", e => { state.scholLevel = e.target.value; save(); drawSch(); });
        root.querySelector("#schCountry").addEventListener("change", e => { state.scholCountry = e.target.value; save(); drawSch(); });
        root.querySelector("#schType").addEventListener("change", e => { state.scholType = e.target.value; save(); drawSch(); });
        root.querySelector("#schReset").addEventListener("click",()=>{Object.assign(state,{scholLevel:"all",scholCountry:"all",scholType:"all",scholSearch:""});save();renderScholarships(root);});
        drawSch();
      }

      function faqSource(q) {
        const links=q.includes("TCS")?[[officialTax,"Income Tax Act"],[officialRbi,"RBI LRS rules"]]:q.includes("Post-Study Work")?[["https://www.gov.uk/graduate-visa","UK Graduate visa"],["https://www.uscis.gov/opt","US OPT"]]:q.includes("valid in India")?[["https://www.ugc.gov.in/regulations/","UGC regulations"]]:q.includes("English test")?[["https://www.ets.org/toefl/institutions/ibt/score-scale-update.html","ETS TOEFL score guide"],["https://www.pearsonpte.com/pte-academic/scoring/","Pearson PTE score guide"]]:q.includes("cash must")?[["https://www.gov.uk/student-visa/money","UK official funds rules"],["https://www.canada.ca/en/immigration-refugees-citizenship/services/study-canada/study-permit/get-documents/financial-support.html","Canadian official funds rules"]]:[];
        return links.length?`<p class="mt-2 text-xs">${links.map(([url,label])=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" class="underline text-[#2154bf]">${esc(label)}</a>`).join(" · ")}</p>`:"";
      }
      function renderFAQ(root) {
        const stages = ["all", ...Array.from(new Set(V4_FAQS.map(f => f.s)))];
        root.innerHTML = `
          <section class="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-5">
            <div>
              <h1 class="text-2xl sm:text-3xl font-bold text-[#10244a]">Answers to common student and parent questions</h1>
              <p class="text-sm text-[#526581] mt-1">Search the 29 questions, or choose a topic below. The answers explain what to check before you apply.</p>
            </div>
            <div class="card p-4 space-y-3">
              <input id="faqSearch" aria-label="Search FAQs" type="search" value="${esc(state.faqSearch)}" placeholder="Search backlogs, TCS, 214(b), rental scam, NMC, 3-year degree..." class="w-full rounded-xl border border-[#d7e3f2] px-3.5 py-2.5 text-sm">
              <div id="faqPills" class="flex flex-wrap gap-1.5">
                ${stages.map(st => `<button type="button" data-faq-stage="${esc(st)}" class="pill px-3 py-1.5 rounded-full border border-[#d7e3f2] text-xs font-semibold" aria-pressed="${state.faqStage === st}">${st === "all" ? `All (${V4_FAQS.length})` : esc(st)}</button>`).join("")}
              </div>
            </div>
            <details class="card p-4"><summary class="font-bold cursor-pointer">What do all these abbreviations mean?</summary><dl class="grid sm:grid-cols-2 gap-3 mt-3 text-sm"><div><dt class="font-bold">UG / PG</dt><dd>Bachelor’s / postgraduate study.</dd></div><div><dt class="font-bold">Intake</dt><dd>When the course starts, not the application deadline.</dd></div><div><dt class="font-bold">SOP / LOR</dt><dd>Statement of purpose / letter of recommendation.</dd></div><div><dt class="font-bold">TCS / LRS</dt><dd>Tax collected at source / Liberalised Remittance Scheme.</dd></div><div><dt class="font-bold">EMI</dt><dd>Monthly loan instalment.</dd></div><div><dt class="font-bold">PSW / PR</dt><dd>Work after study / permanent residence. Neither is automatic.</dd></div></dl></details><p id="faqCount" role="status" class="text-sm text-[#526581]"></p><button type="button" id="faqReset" class="text-sm text-[#2154bf] underline">Clear question filters</button><div id="faqList" class="space-y-2.5"></div>
          </section>
        `;
        const drawFaq = () => {
          const filtered = V4_FAQS.filter(f => {
            if (state.faqStage !== "all" && f.s !== state.faqStage) return false;
            const q = state.faqSearch.trim().toLowerCase();
            if (q && !`${f.q} ${f.a} ${f.s}`.toLowerCase().includes(q)) return false;
            return true;
          });
          root.querySelectorAll("[data-faq-stage]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.faqStage === state.faqStage)));
          root.querySelector("#faqCount").textContent=filtered.length+" of "+V4_FAQS.length+" questions";
          root.querySelector("#faqList").innerHTML = filtered.map((f, i) => `
            <details class="faq-item card overflow-hidden" ${i < 2 ? "open" : ""}>
              <summary class="px-5 py-4 cursor-pointer list-none flex items-center justify-between gap-3">
                <div>
                  <span class="block text-[10px] uppercase tracking-wider font-bold text-[#2154bf]">${esc(f.s)}</span>
                  <span class="text-sm font-bold text-[#10244a]">${esc(f.q)}</span>
                </div>
                <span class="faq-chevron text-[#526581] text-xs shrink-0">&#9660;</span>
              </summary>
              <div class="px-5 pb-4 text-xs sm:text-sm text-[#344663] leading-relaxed border-t border-[#eef3fa] pt-3">${esc(f.a)}${faqSource(f.q)}</div>
            </details>
          `).join("") || `<div class="card p-8 text-center text-sm text-[#526581]">No FAQ matches that search. Try clearing filters.</div>`;
        };
        root.querySelector("#faqSearch").addEventListener("input", e => { state.faqSearch = e.target.value; save(); drawFaq(); });
        root.querySelectorAll("[data-faq-stage]").forEach(b => b.addEventListener("click", () => { state.faqStage = b.dataset.faqStage; save(); drawFaq(); }));
        root.querySelector("#faqReset").addEventListener("click",()=>{Object.assign(state,{faqStage:"all",faqSearch:""});save();renderFAQ(root);});
        drawFaq();
      }

      let previousFocus = null;
      function showDialog(id) {
        closeAllModals(false);
        previousFocus = document.activeElement;
        const el = document.getElementById(id);
        el.classList.remove("hidden");
        document.body.style.overflow = "hidden";
        el.querySelector("button, a, input, select")?.focus();
      }
      function trapDialogFocus(event) {
        const dialog = ["compareModal","parentBriefModal","drawerBackdrop"].map(id=>document.getElementById(id)).find(el=>!el.classList.contains("hidden"));
        if (!dialog || event.key !== "Tab") return;
        const nodes = Array.from(dialog.querySelectorAll("button:not([disabled]),a[href],input:not([disabled]),select:not([disabled])")).filter(n=>n.getClientRects().length);
        if (!nodes.length) return;
        if (event.shiftKey && document.activeElement === nodes[0]) {event.preventDefault(); nodes.at(-1).focus();}
        else if (!event.shiftKey && document.activeElement === nodes.at(-1)) {event.preventDefault(); nodes[0].focus();}
      }
      let latestParentBriefText = "";
      function closeAllModals(restore = true) {
        ["compareModal", "parentBriefModal", "drawerBackdrop"].forEach(id => {
          const el = document.getElementById(id);
          if (el) el.classList.add("hidden");
        });
        document.body.style.overflow = "";
        if (restore && previousFocus?.isConnected) previousFocus.focus();
        previousFocus = null;
      }
      function copyTextSafe(txt) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(() => toast("Family summary copied. Share it only with someone you trust.")).catch(() => fallbackCopy(txt));
        } else { fallbackCopy(txt); }
      }
      function fallbackCopy(txt) {
        const ta = document.createElement("textarea");
        ta.value = txt; ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select();
        try { if(!document.execCommand("copy")) throw Error("copy not available"); toast("Family summary copied!"); } catch { toast("Could not copy automatically."); }
        document.body.removeChild(ta);
      }

      function openParentBriefModal() {
        const m = calcCostMetrics();
        latestParentBriefText = [
          `SCHOLYN STUDY ABROAD — FAMILY SUMMARY (${state.stage === "pg" ? "PG / Master's" : "UG / After Class 12"})`,
          `Primary Estimate: ${m.c.name} (${Math.min(8,Math.max(0.5,state.costDur))} yr) | Est. Full Degree: ${fmtLakhs(m.total)}`,
          `Estimated first-year budget: ${fmtLakhs(m.firstYear)} (planning budget, not visa proof)`,
          `Optional TCS estimate: ${m.hasTransfer?fmtInr(m.tcs2026):"not calculated — enter planned transfer"} (separate from course budget)`,
          m.gap > 0 ? `Est. Loan Gap: ${fmtLakhs(m.gap)} (~${fmtInr(m.emi)}/mo @ ${state.emiRate}% for ${state.emiYears} yrs)` : `Loan Gap: ₹0`,
          `Tuition: ${fmtInr(m.tuitionTotal)}; living: ${fmtInr(m.livingTotal)}; one-off: ${fmtInr(m.oneOff)}; reserve: ${fmtInr(m.reserve)}. Savings/confirmed aid: ${fmtInr(m.available)}.`,
          `Illustrative cost and repayment only. Confirm actual offer, fees, remittance and visa requirements with official authorities.`,
          `Returning to India: UGC foreign qualification equivalence portal; Medicine (NMC), Law (BCI), Architecture (COA), Pharmacy (PCI), Nursing (INC) require separate statutory council approval.`
        ].join("\n");
        const cs = state.shortlist.filter(i => i.type === "country").map(i => i.title);
        const us = state.shortlist.filter(i => i.type === "university").map(i => i.title);
        latestParentBriefText += "\nShortlisted countries: "+(cs.join(", ")||"None")+"\nShortlisted universities: "+(us.join(", ")||"None");
        const riskCount = Object.values(state.visaRisk).filter(Boolean).length;
        const body = document.getElementById("parentBriefBody");
        body.innerHTML = `
          <div class="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#eef3fa]">
            <div>
              <p class="text-xs font-bold uppercase tracking-wider text-[#2154bf]">Scholyn.in &middot; Family Planning Summary</p>
              <h3 class="text-xl font-bold text-[#10244a] mt-0.5">${state.stage === "pg" ? "Postgraduate (Master's)" : "Undergraduate (After Class 12)"} Abroad Plan</h3>
              <p class="text-xs text-[#526581]">Illustrative planning estimates &middot; verify with official sources</p>
            </div>
            <div class="text-right text-xs text-[#344663]">
              <p><strong>Primary Estimate:</strong> ${esc(m.c.name)} (${Math.min(8,Math.max(0.5,state.costDur))} yr)</p>
              <p><strong>Visa preparation items:</strong> ${riskCount === 0 ? "No items selected (not an approval prediction)" : `${riskCount} item(s) to review`}</p>
            </div>
          </div>

          <div class="grid sm:grid-cols-3 gap-3">
            <div class="p-4 rounded-xl bg-[#e5efff] border border-[#b7cef0]"><span class="text-xs text-[#184398]">Est. Full Degree Cost</span><strong class="block text-xl mt-1">${fmtLakhs(m.total)}</strong></div>
            <div class="p-4 rounded-xl bg-[#f3f7fc] border border-[#d7e3f2]"><span class="text-xs text-[#526581]">Estimated first-year budget</span><strong class="block text-xl mt-1">${fmtLakhs(m.firstYear)}</strong></div>
            <div class="p-4 rounded-xl bg-emerald-50 border border-emerald-200"><span class="text-xs text-emerald-900">Optional TCS estimate</span><strong class="block text-xl mt-1">${m.hasTransfer?fmtInr(m.tcs2026):"Not calculated"}</strong><span class="text-xs">Separate from course budget</span></div>
          </div>

          <div class="p-4 rounded-xl border border-[#d7e3f2]"><strong>Funding gap: ${fmtInr(m.gap)}</strong><p>After ${fmtInr(m.available)} in savings or confirmed aid. ${m.gap>0?"Estimated monthly loan repayment: "+fmtInr(m.emi):"No gap-based loan modeled."}</p><small>Budget includes ${m.inflation}% assumed annual cost increase and ${m.buffer}% reserve. It does not certify visa funds.</small></div><div class="grid sm:grid-cols-2 gap-4 text-xs">
            <div class="p-4 rounded-xl border border-[#d7e3f2] space-y-1.5">
              <p class="font-bold text-[#10244a]">Shortlisted Choices</p>
              <p><strong>Countries:</strong> ${cs.length ? esc(cs.join(", ")) : `Exploring (${esc(m.c.name)} modeled above)`}</p>
              <p><strong>Universities:</strong> ${us.length ? esc(us.join(", ")) : "None saved yet"}</p>
            </div>
            <div class="p-4 rounded-xl border border-[#d7e3f2] space-y-1.5">
              <p class="font-bold text-[#10244a]">Safety, Health &amp; Bank Rule</p>
              <p><strong>Insurance:</strong> ${esc(m.info.insurance)}</p>
              <p><strong>Bank transfer:</strong> Confirm remittance classification and eligibility with your bank.</p>
            </div>
          </div>

          <div class="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-1">
            <p><strong>Post-Study &amp; Return-to-India Note:</strong> Study visas do not guarantee PR. Academic foreign degrees follow the <strong>UGC 2025 Equivalence Regulations</strong> (check current portal). Regulated professions — <strong>Medicine (NMC), Law (BCI), Architecture (COA), Pharmacy (PCI), Nursing (INC)</strong> — require separate council verification before paying any deposit.</p>
          </div>
          <div class="p-4 rounded-xl bg-[#f8fbff] border border-[#d7e3f2] text-xs text-[#344663]">
            <strong>Parent Red-Flag Check:</strong> Never pay university tuition into an agent's personal bank account, never accept "guaranteed visa" promises, and always keep direct login access to the student's university application portal.
          </div>
        `;

        showDialog("parentBriefModal");
      }

      function renderCurrentView() {
        const root = document.getElementById("appRoot");
        if (state.view === "tools") renderTools(root);
        else if (state.view === "universities") renderUniversities(root);
        else if (state.view === "scholarships") renderScholarships(root);
        else if (state.view === "readiness") renderReadiness(root);
        else if (state.view === "cost") renderCost(root);
        else if (state.view === "faq") renderFAQ(root);
        else renderHome(root);
      }

      document.addEventListener("click", e => {
        const cost=e.target.closest("[data-cost-country]");
        if(cost){Object.assign(state,{costCountry:cost.dataset.costCountry,costTuition:-1,costLiving:-1,costOneOff:-1,view:"cost"});save();renderShellUI();renderCurrentView();window.scrollTo(0,0);return;}
        const v = e.target.closest("[data-view]");
        if (v) {
          state.view = v.dataset.view;
          save();
          document.getElementById("mobileMenu").classList.add("hidden"); document.getElementById("mobileMenuBtn").setAttribute("aria-expanded","false");
          renderShellUI();
          renderCurrentView();
          window.scrollTo({ top: 0, behavior: "instant" });
          return;
        }
        const st = e.target.closest("[data-stage]");
        if (st) { state.stage = st.dataset.stage; state.scholLevel = "all"; save(); renderShellUI(); renderCurrentView(); return; }
        const sv = e.target.closest("[data-save-id]");
        if (sv) { toggleSave(sv.dataset.saveType, sv.dataset.saveId, sv.dataset.saveTitle, sv.dataset.saveDetail); return; }
        const cm = e.target.closest("[data-cmp-id]");
        if (cm) { toggleCompare(cm.dataset.cmpKind, cm.dataset.cmpId, cm.dataset.cmpLabel); return; }

      });

      document.getElementById("resetLocalPlan").addEventListener("click",()=>{if(!window.confirm("Clear this browser’s Study Abroad plan? Your account data and other Scholyn pages are not affected."))return;Object.assign(state,defaultState());try{localStorage.removeItem(STORE_KEY);}catch{}closeAllModals();renderShellUI();renderCurrentView();window.scrollTo(0,0);});
      document.getElementById("openDrawerBtn").addEventListener("click", () => showDialog("drawerBackdrop"));
      document.getElementById("closeDrawerBtn").addEventListener("click", () => closeAllModals());
      document.getElementById("drawerBackdrop").addEventListener("click", e => { if (e.target.id === "drawerBackdrop") closeAllModals(); });
      document.getElementById("clearShortlistBtn").addEventListener("click", () => { state.shortlist = []; save(); renderShellUI(); renderCurrentView(); });

      document.getElementById("openCompareModalBtn").addEventListener("click", openCompareModal);
      document.getElementById("closeCompareModalBtn").addEventListener("click", () => closeAllModals());
      document.getElementById("compareModal").addEventListener("click", e => { if (e.target.id === "compareModal") closeAllModals(); });
      document.getElementById("clearCompareBtn").addEventListener("click", () => { const useUnis=state.view==="universities"; if(useUnis) state.compareUnis=[]; else state.compareCountries=[]; save(); renderShellUI(); renderCurrentView(); });


      document.getElementById("openParentBriefBtn").addEventListener("click", openParentBriefModal);
      document.getElementById("closeParentBriefBtn").addEventListener("click", closeAllModals);
      document.getElementById("parentBriefModal").addEventListener("click", e => { if (e.target.id === "parentBriefModal") closeAllModals(); });
      document.getElementById("printParentBriefBtn").addEventListener("click", () => window.print());
      document.getElementById("copyParentBriefBtn").addEventListener("click", () => copyTextSafe(latestParentBriefText));
      document.addEventListener("keydown", e => { if (e.key === "Escape") closeAllModals(); else trapDialogFocus(e); });

      document.getElementById("mobileMenuBtn").addEventListener("click", () => {
        const m = document.getElementById("mobileMenu");
        m.classList.toggle("hidden");
        document.getElementById("mobileMenuBtn").setAttribute("aria-expanded", String(!m.classList.contains("hidden")));
      });

      const request = new URLSearchParams(location.search);
      const requestedCountry = DATA.countries.find(c=>c.id===request.get("country"));
      if(requestedCountry && ["cost","universities","overview"].includes(request.get("view"))){
        const view=request.get("view");
        if(view==="cost" && state.costCountry!==requestedCountry.id) Object.assign(state,{costCountry:requestedCountry.id,costTuition:-1,costLiving:-1,costOneOff:-1});
        if(view==="universities") Object.assign(state,{uniCountry:requestedCountry.id,uniSearch:"",uniTrack:"all",uniIntake:"all",uniFees:false,uniPublic:false});
        if(view==="overview") Object.assign(state,{showAllCountries:true,destinationTier:"all",destinationQuery:""});
        state.view=view==="overview"?"home":view; save();
        renderShellUI(); renderCurrentView();
        if(view==="overview") {
          const focus=request.get("focus");
          if(focus==="save" && !isSaved("country",requestedCountry.id)) toggleSave("country",requestedCountry.id,requestedCountry.name,requestedCountry.currency);
          if(focus==="compare" && !state.compareCountries.includes(requestedCountry.id)) toggleCompare("country",requestedCountry.id,requestedCountry.name);
          const card=document.querySelector('[data-destination="'+requestedCountry.id+'"]');
          card?.scrollIntoView({block:"center"});
          if(request.get("focus")==="compare" || request.get("focus")==="save") card?.querySelector(request.get("focus")==="compare"?"[data-cmp-id]":"[data-save-id]")?.focus({preventScroll:true});
        }
        history.replaceState(null,"",location.pathname+location.hash);
      } else { renderShellUI(); renderCurrentView(); }
    })();

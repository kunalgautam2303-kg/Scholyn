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
          id:c.id, name:c.name, currency:c.currency, fields:c.popularFields,
          annualTuitionInr:c.planningDefaults.annualTuitionInr, monthlyLivingInr:c.planningDefaults.monthlyLivingInr,
          ancillaryInr:c.planningDefaults.visaInsuranceTravelInr,
          threeYr:"Programme-specific; check admissions", psw:c.work.afterGraduation,
          partTime:c.work.duringStudy, deadlines:"Check programme deadline",
          tuitionTag:"Planning estimate", publicLow:false
        })),
        universities: catalogue.universities.map(u => ({
          id:u.id, name:u.officialName, countryId:u.countryId, city:u.city, type:u.type,
          degrees:u.popularDegreeCategories, url:[u.internationalAdmissionsUrl,u.officialWebsite].find(url=>typeof url==="string" && url.startsWith("https://")) || "",
          publicLow:false, hasFees:catalogue.officialProgrammeFeeRecords.some(f=>f.universityId===u.id)
        }))
      };

      const countryLink = id => "./countries/" + encodeURIComponent(id) + "/";
      const officialTax = "https://www.incometaxindia.gov.in/documents/d/guest/taxcollectedatsource-tcs-revised-pdf";
      const officialRbi = "https://rbi.org.in/scripts/FAQDisplay.aspx?Id=115";

      const STORE_KEY = "scholyn_sa_v4_preview";

      const V4_COUNTRY_INTEL = Object.fromEntries(catalogue.countries.map(c => {
        const v = catalogue.visaDecisionRecords.find(x=>x.countryId===c.id);
        return [c.id, { evalReq:"Check institution and credential authority", deg3yr:"Check exact degree and programme prerequisites",
          backlogNote:"Confirm with the university", housing:"Check housing availability and budget",
          intakes:c.intakes.map(i=>i.name+" ("+i.typicalMonths+")"),
          proofFunds:v.financialProofBoundary, visaFeeNote:v.feeBoundary,
          refusalTrigger:"Review the applicable official requirements", insurance:"Check insurance requirements for your course and destination",
          upfrontProofInr:12*c.planningDefaults.monthlyLivingInr,
          visaAndAncillaryInr:c.planningDefaults.visaInsuranceTravelInr }];
      }));
      const V4_SCHOLARSHIPS = [
        { id: "chevening", name: "Chevening Scholarships (UK)", countries: ["united-kingdom"], countryLabel: "United Kingdom", level: "pg", type: "Full-Ride", coverage: "Check award terms on the provider portal", deadline: "See current provider notice", elig: "Confirm country, programme, level and current cycle with provider", url: "https://www.chevening.org/scholarship/india/" },
        { id: "fulbright-nehru", name: "Fulbright-Nehru Master's Fellowships", countries: ["usa"], countryLabel: "United States", level: "pg", type: "Full-Ride", coverage: "Check award terms on the provider portal", deadline: "See current provider notice", elig: "Confirm country, programme, level and current cycle with provider", url: "https://usief.org.in/fulbright-fellowships/fellowships-for-indian-citizen/fulbright-nehru-masters-fellowships/" },
        { id: "commonwealth", name: "Commonwealth Master's Scholarship", countries: ["united-kingdom"], countryLabel: "United Kingdom", level: "pg", type: "Full-Ride", coverage: "Check award terms on the provider portal", deadline: "See current provider notice", elig: "Confirm country, programme, level and current cycle with provider", url: "https://cscuk.fcdo.gov.uk/scholarships/commonwealth-masters-scholarships/" },
        { id: "daad", name: "DAAD Study Scholarships (Germany)", countries: ["germany"], countryLabel: "Germany", level: "pg", type: "Full-Ride", coverage: "Check award terms on the provider portal", deadline: "See current provider notice", elig: "Confirm country, programme, level and current cycle with provider", url: "https://www2.daad.de/deutschland/stipendium/datenbank/en/21148-scholarship-database/" },
        { id: "erasmus-mundus", name: "Erasmus Mundus Joint Masters", countries: ["germany", "france", "netherlands", "italy", "ireland"], countryLabel: "EU (Multi-Country)", level: "pg", type: "Full-Ride", coverage: "Check award terms on the provider portal", deadline: "See current provider notice", elig: "Confirm country, programme, level and current cycle with provider", url: "https://www.eacea.ec.europa.eu/scholarships/erasmus-mundus-catalogue_en" },
        { id: "australia-awards", name: "Australia Awards Scholarships", countries: ["australia"], countryLabel: "Australia", level: "pg", type: "Full-Ride", coverage: "Check award terms on the provider portal", deadline: "See current provider notice", elig: "Confirm country, programme, level and current cycle with provider", url: "https://australiaawardsindia.org/" },
        { id: "nzea", name: "New Zealand Excellence Awards (NZEA)", countries: ["new-zealand"], countryLabel: "New Zealand", level: "pg", type: "Tuition Waiver", coverage: "Check award terms on the provider portal", deadline: "See current provider notice", elig: "Confirm country, programme, level and current cycle with provider", url: "https://www.studywithnewzealand.govt.nz/en/new-zealand-excellence-awards" },
        { id: "eiffel", name: "Eiffel Excellence Scholarship", countries: ["france"], countryLabel: "France", level: "pg", type: "Stipend", coverage: "Check award terms on the provider portal", deadline: "See current provider notice", elig: "Confirm country, programme, level and current cycle with provider", url: "https://www.campusfrance.org/en/france-excellence-eiffel-scholarship-program" },
        { id: "inlaks", name: "Inlaks Shivdasani Scholarship", countries: ["usa", "united-kingdom", "germany", "france", "netherlands", "italy", "ireland"], countryLabel: "Global (US/UK/EU)", level: "all", type: "Full-Ride", coverage: "Check award terms on the provider portal", deadline: "See current provider notice", elig: "Confirm country, programme, level and current cycle with provider", url: "https://www.inlaksfoundation.org/scholarships/" },
        { id: "jn-tata", name: "J. N. Tata Endowment Loan Scholarship", countries: ["global"], countryLabel: "Global (All 12 Countries)", level: "pg", type: "Loan / Partial", coverage: "Check award terms on the provider portal", deadline: "See current provider notice", elig: "Confirm country, programme, level and current cycle with provider", url: "https://jntataendowment.org/" },
        { id: "lester-pearson", name: "Lester B. Pearson International Scholarship", countries: ["canada"], countryLabel: "Canada (UG)", level: "ug", type: "Full-Ride", coverage: "Check award terms on the provider portal", deadline: "See current provider notice", elig: "Confirm country, programme, level and current cycle with provider", url: "https://future.utoronto.ca/pearson/about/" },
        { id: "singapore-asean-moe", name: "MOE Tuition Grant (Singapore Public Unis)", countries: ["singapore"], countryLabel: "Singapore (UG)", level: "ug", type: "Tuition Waiver", coverage: "Check award terms on the provider portal", deadline: "See current provider notice", elig: "Confirm country, programme, level and current cycle with provider", url: "https://www.moe.gov.sg/financial-matters/tuition-grant-scheme" }
      ];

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
        { s: "1. Eligibility & Profile", q: "Which English test (IELTS vs. PTE vs. TOEFL vs. Duolingo) is safest?", a: "Compare the official test-provider information and the exact university and immigration requirements. Fees, accepted test versions and scores may change." },
        { s: "1. Eligibility & Profile", q: "What is the difference between a Research University and a University of Applied Sciences?", a: "Research institutions often emphasize theory and research; applied-sciences institutions often emphasize practical projects. Check the actual curriculum, accreditation and career outcomes." },
        { s: "2. Money, Loans & TCS", q: "What is the true all-in ₹ cost—not just headline tuition?", a: "Add tuition, mandatory fees, housing, food, insurance, travel, visa costs and a buffer. The calculator uses editable planning assumptions, not a university invoice." },
        { s: "2. Money, Loans & TCS", q: "How much cash must be ready upfront before the visa interview?", a: "Confirm the current funds amount, acceptable evidence and holding period with the destination's immigration authority. The cost tool models first-year spending, not mandatory visa funds." },
        { s: "2. Money, Loans & TCS", q: "How does the 2026 TCS rule under LRS work on education transfers?", a: "For eligible education remittances under LRS, the Income Tax Department lists 2% TCS on the amount above ₹10 lakh from April 2026. A qualifying education-loan exception may apply. Confirm aggregate financial-year remittances, classification and exemptions with your bank or tax adviser." },
        { s: "2. Money, Loans & TCS", q: "Secured vs. unsecured education loan: what do parents need?", a: "Compare written loan terms, eligible costs, collateral, rate, processing fees, foreign exchange risk, repayment and moratorium. The EMI calculator is illustrative, not a loan offer." },
        { s: "2. Money, Loans & TCS", q: "When do major scholarships actually close?", a: "Check each provider's current deadline, eligibility, application sequence and award terms. Do not assume funding before receiving a written award." },
        { s: "2. Money, Loans & TCS", q: "What happens to my tuition deposit if my visa is refused?", a: "Refundability depends on the written deposit conditions and applicable law. Obtain the university's specific refusal and withdrawal policy before paying." },
        { s: "3. Applications & Agent Traps", q: "Conditional Offer vs. Unconditional Offer vs. I-20 / CAS / CoE / LOA?", a: "An admission offer may have academic or language conditions. Visa-support documents vary by destination and do not guarantee immigration approval. Follow official university and immigration instructions." },
        { s: "3. Applications & Agent Traps", q: "Why can copy-pasted or agent-written SOPs cause visa refusals?", a: "Write an accurate account of your own academic history, course choice and funding. Never submit invented achievements, documents or explanations." },
        { s: "3. Applications & Agent Traps", q: "What are the biggest study-abroad consultant red flags?", a: "Avoid claims of guaranteed results, payments to personal accounts and fabricated documents. Keep direct access to your university application and verify the institution and payment instructions." },
        { s: "3. Applications & Agent Traps", q: "Fall (Sep/Oct) vs. Spring (Jan/Feb) intake: which is better?", a: "Intake availability, deadlines and funding vary by institution and programme. Compare the specific cohort dates with your readiness and budget." },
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
        { s: "6. PSW, PR & Returning to India", q: "What are the latest 2026–2027 Post-Study Work (PSW) rules?", a: "Post-study options depend on eligibility, course and application date. The UK Graduate route is normally two years for eligible applications before 1 Jan 2027 and 18 months thereafter; doctorates have a separate duration. For every other destination check current government guidance." },
        { s: "6. PSW, PR & Returning to India", q: "Does studying in a country guarantee Permanent Residency (PR)?", a: "No. Study and post-study permissions are distinct from permanent residence. Consult the immigration authority for current routes and eligibility." },
        { s: "6. PSW, PR & Returning to India", q: "Will my foreign degree be valid in India if I return?", a: "UGC's 2025 equivalence regulations cover eligible foreign academic qualifications. They exclude regulated professional qualifications such as medicine, law, pharmacy, nursing and architecture; confirm licensing and recognition with the relevant Indian council before paying." }
      ];

      const state = (() => {
        const def = {
          view: "home",
          stage: "ug",
          showAllCountries: false,
          finderField: "Computer Science",
          finderBudget: "15-30",
          shortlist: [],
          compareCountries: [],
          compareUnis: [],
          docChecks: [false, false, false, false, false, false],
          preDepChecks: [false, false, false, false, false, false, false, false],
          visaRisk: { gap: false, backlogs: false, suddenDeposit: false, courseMismatch: false, sponsorMismatch: false, priorRefusal: false },
          costCountry: "germany",
          costDur: 1.5,
          costFunds: 3000000,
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
        };
        try {
          const s = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
          if (!s || typeof s !== "object" || Array.isArray(s)) return def;
          const clean = {...def};
          for (const k of Object.keys(def)) {
            if (Array.isArray(def[k])) { if (Array.isArray(s[k])) clean[k]=s[k]; }
            else if (typeof s[k] === typeof def[k]) clean[k]=s[k];
          }
          clean.shortlist = clean.shortlist.filter(i=>i && typeof i.id==="string" && typeof i.title==="string" && ["country","university","scholarship"].includes(i.type)).slice(0,300);
          clean.compareCountries=clean.compareCountries.filter(id=>DATA.countries.some(c=>c.id===id)).slice(0,3);
          clean.compareUnis=clean.compareUnis.filter(id=>DATA.universities.some(u=>u.id===id)).slice(0,3);
          clean.visaRisk=Object.fromEntries(Object.keys(def.visaRisk).map(k=>[k, s.visaRisk?.[k]===true]));
          clean.docChecks=def.docChecks.map((_,i)=>clean.docChecks[i]===true);
          clean.preDepChecks=def.preDepChecks.map((_,i)=>clean.preDepChecks[i]===true);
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
        const activeList = state.view === "universities" && state.compareUnis.length
          ? state.compareUnis.map(id => ({ kind: "uni", id, name: DATA.universities.find(u => u.id === id)?.name || id }))
          : state.compareCountries.length
            ? state.compareCountries.map(id => ({ kind: "country", id, name: DATA.countries.find(c => c.id === id)?.name || id }))
            : state.compareUnis.map(id => ({ kind: "uni", id, name: DATA.universities.find(u => u.id === id)?.name || id }));

        if (!activeList.length) {
          tray.classList.add("hidden");
        } else {
          tray.classList.remove("hidden");
          document.getElementById("compareTrayChips").innerHTML = activeList.map(item => `
            <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 text-white text-[11px] font-semibold">
              ${esc(item.name)}
              <button type="button" data-cmp-kind="${item.kind}" data-cmp-id="${esc(item.id)}" data-cmp-label="${esc(item.name)}" class="text-slate-300 hover:text-white ml-0.5">&times;</button>
            </span>
          `).join("");
        }
      }

      function openCompareModal() {
        const useUnis = (state.view === "universities" && state.compareUnis.length) || (!state.compareCountries.length && state.compareUnis.length);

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
            ["Typical Annual Baseline", items.map(c => fmtLakhs(c.annualTuitionInr + 12 * c.monthlyLivingInr))],
            ["3-Yr Indian Degree", items.map(c => (V4_COUNTRY_INTEL[c.id] || {}).deg3yr || c.threeYr)],
            ["Credential Eval", items.map(c => (V4_COUNTRY_INTEL[c.id] || {}).evalReq || "—")],
            ["Mandatory Proof of Funds", items.map(c => (V4_COUNTRY_INTEL[c.id] || {}).proofFunds || "—")],
            ["Post-Study Work (PSW)", items.map(c => c.psw)],
            ["Part-Time Work", items.map(c => c.partTime)],
            ["Housing Pressure", items.map(c => (V4_COUNTRY_INTEL[c.id] || {}).housing || "—")],
            ["Health Insurance", items.map(c => (V4_COUNTRY_INTEL[c.id] || {}).insurance || "—")],
            ["Top Refusal Trigger", items.map(c => (V4_COUNTRY_INTEL[c.id] || {}).refusalTrigger || "—")],
            ["Deadline Window", items.map(c => c.deadlines)]
          ];
          body.innerHTML = `<table class="w-full text-xs text-left border-collapse">
            <thead><tr class="border-b border-[#d7e3f2]"><th class="py-2 pr-3 text-[#526581]">Dimension</th>${items.map(c => `<th class="py-2 px-3 font-bold text-[#10244a]">${esc(c.name)} (${esc(c.currency)})</th>`).join("")}</tr></thead>
            <tbody>${rows.map(([k, vals]) => `<tr class="border-b border-[#eef3fa]"><td class="py-2.5 pr-3 font-semibold text-[#526581]">${k}</td>${vals.map(v => `<td class="py-2.5 px-3">${esc(v)}</td>`).join("")}</tr>`).join("")}</tbody>
          </table>`;
        }
        showDialog("compareModal");
      }

      function renderHome(root) {
        const isUg = state.stage === "ug";
        const countries = state.showAllCountries ? DATA.countries : DATA.countries.slice(0, 6);


        const finderMatches = [...DATA.countries].map(c => {
          let score = 0;
          const annual = c.annualTuitionInr + 12 * c.monthlyLivingInr;
          if (c.fields.some(f => f.toLowerCase().includes(state.finderField.toLowerCase().split(" ")[0]))) score += 3;
          if (state.finderBudget === "under-15" && (annual <= 1500000)) score += 4;
          else if (state.finderBudget === "15-30" && annual >= 1500000 && annual <= 3000000) score += 3;
          else if (state.finderBudget === "30-plus" && annual >= 3000000) score += 2;

          return { c, score, annual };
        }).sort((a, b) => b.score - a.score).slice(0, 3);

        root.innerHTML = `
          <section class="hero-bg border-b border-[#d7e3f2]">
            <div class="max-w-6xl mx-auto px-4 sm:px-6 py-9 space-y-6">
              <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div class="space-y-3 max-w-2xl">
                  <span class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#d7e3f2] text-xs font-semibold text-[#184398]">
                    <span class="w-2 h-2 rounded-full bg-[#059669]"></span> 12 destinations &middot; Source-aware planning
                  </span>
                  <h1 class="text-3xl sm:text-4xl font-bold text-[#10244a] leading-tight">
                    Plan your degree abroad — <span class="font-editorial italic font-medium text-[#2154bf]">with real numbers.</span>
                  </h1>
                  <div class="inline-flex p-1.5 rounded-2xl bg-white border border-[#d7e3f2]">
                    <button type="button" data-stage="ug" aria-pressed="${isUg}" class="pill px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold">After Class 12 (UG)</button>
                    <button type="button" data-stage="pg" aria-pressed="${!isUg}" class="pill px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold">After Graduation (PG)</button>
                  </div>
                </div>
                <div class="grid grid-cols-2 gap-2 shrink-0 w-full sm:w-auto">
                  <button type="button" data-view="cost" class="px-3.5 py-2.5 rounded-xl bg-[#2154bf] hover:bg-[#184398] text-white text-xs font-semibold text-center">Cost, TCS &amp; EMI</button>
                  <button type="button" data-view="scholarships" class="px-3.5 py-2.5 rounded-xl bg-white border border-[#d7e3f2] text-[#10244a] text-xs font-semibold hover:bg-[#f3f7fc] text-center">Scholarships (12)</button>
                  <button type="button" data-view="readiness" class="px-3.5 py-2.5 rounded-xl bg-white border border-[#d7e3f2] text-[#10244a] text-xs font-semibold hover:bg-[#f3f7fc] text-center">Visa &amp; Converters</button>
                  <button type="button" data-view="faq" class="px-3.5 py-2.5 rounded-xl bg-white border border-[#d7e3f2] text-[#10244a] text-xs font-semibold hover:bg-[#f3f7fc] text-center">29 Student FAQs</button>
                </div>
              </div>

              <div class="card p-5 bg-white">
                <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h2 class="text-sm font-bold text-[#10244a]">30-Second Country Finder <span class="font-normal text-[#526581]">(no login or phone number needed)</span></h2>
                  <button id="compareTop3Btn" type="button" class="text-xs font-bold text-[#2154bf] hover:underline">Compare these 3 side by side &rarr;</button>
                </div>
                <div class="grid sm:grid-cols-2 gap-3">
                  <label class="text-xs font-semibold text-[#526581] grid gap-1 min-w-0">Field of Interest
                    <select id="fField" class="w-full rounded-xl border border-[#d7e3f2] px-3 py-2 text-xs text-[#10244a] bg-white">
                      ${["Computer Science","Business","Engineering","Design","Finance","Health"].map(f => `<option value="${f}" ${state.finderField === f ? "selected" : ""}>${f}</option>`).join("")}
                    </select>
                  </label>
                  <label class="text-xs font-semibold text-[#526581] grid gap-1 min-w-0">Annual Budget Comfort
                    <select id="fBud" class="w-full rounded-xl border border-[#d7e3f2] px-3 py-2 text-xs text-[#10244a] bg-white">
                      <option value="under-15" ${state.finderBudget === "under-15" ? "selected" : ""}>Under ₹15L/yr (Public / Low Tuition)</option>
                      <option value="15-30" ${state.finderBudget === "15-30" ? "selected" : ""}>₹15–30L/yr (Balanced)</option>
                      <option value="30-plus" ${state.finderBudget === "30-plus" ? "selected" : ""}>₹30L+/yr (Flexible / Loan)</option>
                    </select>
                  </label>
                </div>
                ${!isUg ? `<label class="inline-flex items-center gap-2 mt-2.5 text-xs font-semibold text-[#184398] cursor-pointer"><input id="f3yr" type="checkbox" ${state.finder3yr ? "checked" : ""} class="accent-[#2154bf]"> I have a 3-year Indian Bachelor's (B.Com / B.Sc / BBA / BA) — check programme-specific recognition</label>` : ""}
                <p class="text-xs text-[#526581] mt-3">Planning suggestions based on field and estimated budget, not an eligibility decision. Confirm official programme costs.</p><div class="grid sm:grid-cols-3 gap-3 mt-3">
                  ${finderMatches.map(m => `
                    <div class="p-3 rounded-xl bg-[#f3f7fc] border border-[#d7e3f2] min-w-0">
                      <div class="flex justify-between items-center gap-2"><strong class="text-xs text-[#10244a] truncate">${esc(m.c.name)}</strong><span class="shrink-0 text-[11px] font-bold text-[#2154bf]">${fmtLakhs(m.annual)}/yr</span></div>
                      <p class="text-[11px] text-[#526581] mt-1">${esc(m.c.psw)}</p>
                    </div>
                  `).join("")}
                </div>
              </div>
            </div>
          </section>

          <section class="max-w-6xl mx-auto px-4 sm:px-6 py-8">
            <div class="flex flex-wrap items-end justify-between gap-3 mb-5">
              <div>
                <h2 class="text-2xl font-bold text-[#10244a]">Compare Study Destinations</h2>
                <p class="text-xs text-[#526581]">Enriched with <strong>3-Year Indian Degree policy</strong>, <strong>Post-Study Work (PSW)</strong>, <strong>Part-Time Work</strong>, and <strong>Deadline Windows</strong>. Tap <strong>+ Compare</strong> on up to 3.</p>
              </div>
              <button id="toggleCountriesBtn" type="button" class="px-3.5 py-2 rounded-xl border border-[#d7e3f2] bg-white text-xs font-semibold">${state.showAllCountries ? "Show top 6" : "Show all 12 countries"}</button>
            </div>
            <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              ${countries.map(c => {
                const saved = isSaved("country", c.id);
                const cmp = state.compareCountries.includes(c.id);
                return `
                  <article class="card p-5 flex flex-col justify-between">
                    <div>
                      <div class="flex justify-between items-start gap-2">
                        <div>
                          <span class="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${c.publicLow ? "bg-[#ecfdf5] text-[#047857]" : "bg-[#e5efff] text-[#184398]"}">${esc(c.tuitionTag)}</span>
                          <h3 class="font-bold text-lg text-[#10244a] mt-1">${esc(c.name)}</h3>
                        </div>
                        <span class="px-2 py-0.5 rounded-md bg-[#f3f7fc] border border-[#d7e3f2] text-xs font-bold">${esc(c.currency)}</span>
                      </div>
                      <dl class="mt-3 space-y-2 text-xs bg-[#f8fafc] p-3 rounded-xl border border-[#eef3fa]">
                        <div><dt class="text-[#526581]">3-Yr Indian Degree:</dt><dd class="font-semibold text-[#10244a]">${esc((V4_COUNTRY_INTEL[c.id] || {}).deg3yr || c.threeYr)}</dd></div>
                        <div><dt class="text-[#526581]">Eval / Housing:</dt><dd class="font-semibold text-[#10244a]">${esc((V4_COUNTRY_INTEL[c.id] || {}).housing || "Moderate")}</dd></div>
                        <div><dt class="text-[#526581]">Post-Study Work (PSW):</dt><dd class="font-semibold text-[#10244a]">${esc(c.psw)}</dd></div>
                        <div class="grid grid-cols-2 gap-2 pt-1 border-t border-[#eef3fa]">
                          <div><dt class="text-[#526581]">Part-Time Work</dt><dd class="font-semibold">${esc(c.partTime)}</dd></div>
                          <div><dt class="text-[#526581]">Deadlines</dt><dd class="font-semibold">${esc(c.deadlines.split("·")[0])}</dd></div>
                        </div>
                      </dl>
                    </div>
                    <div class="mt-4 space-y-2">
                      <div class="flex gap-2">
                        <button type="button" data-save-type="country" data-save-id="${esc(c.id)}" data-save-title="${esc(c.name)}" data-save-detail="${esc(c.currency)}" aria-pressed="${saved}" class="save-btn flex-1 py-2 rounded-xl border border-[#d7e3f2] text-xs font-semibold">${saved ? "&#10003; Saved" : "+ Shortlist"}</button>
                        <button type="button" data-cmp-kind="country" data-cmp-id="${esc(c.id)}" data-cmp-label="${esc(c.name)}" aria-pressed="${cmp}" class="cmp-btn flex-1 py-2 rounded-xl border border-[#d7e3f2] text-xs font-semibold">${cmp ? "&#10003; In Compare" : "+ Compare"}</button>
                      </div>
                      <a href="${countryLink(c.id)}" class="block w-full text-right text-xs text-[#2154bf]">Official-source country guide &rarr;</a>
                    </div>
                  </article>
                `;
              }).join("")}
            </div>
          </section>
        `;

        root.querySelector("#fField").addEventListener("change", e => { state.finderField = e.target.value; save(); renderHome(root); });
        root.querySelector("#fBud").addEventListener("change", e => { state.finderBudget = e.target.value; save(); renderHome(root); });
        const f3 = root.querySelector("#f3yr");
        if (f3) f3.addEventListener("change", e => { state.finder3yr = e.target.checked; save(); renderHome(root); });
        root.querySelector("#compareTop3Btn").addEventListener("click", () => {
          state.compareCountries = finderMatches.map(m => m.c.id);
          save();
          renderShellUI();
          openCompareModal();
        });
        root.querySelector("#toggleCountriesBtn").addEventListener("click", () => { state.showAllCountries = !state.showAllCountries; save(); renderHome(root); });
      }

      function renderTools(root) {
        const DOCS = [
          "Valid Passport (6+ months beyond course start) & exact name match",
          "Class 10, 12 & Semester-wise College Transcripts / Provisional Degree",
          "Statement of Purpose (SOP) tailored to each university & course",
          "2–3 Letters of Recommendation (Academic / Employer on letterhead)",
          "Updated 1-Page Academic / Professional CV (Europass for EU)",
          "Financial Proof (Education Loan Sanction / Bank Statement / GIC / Blocked Account)"
        ];

        root.innerHTML = `
          <section class="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
            <div>
              <span class="text-xs font-bold uppercase tracking-wider text-[#2154bf]">New Indian-Student Utilities</span>
              <div class="inline-flex p-1 rounded-2xl bg-white border border-[#d7e3f2] mb-3">
              <button type="button" data-view="readiness" aria-pressed="false" class="pill px-3.5 py-1.5 rounded-xl text-xs font-semibold">Visa Checklist &amp; Readiness</button>
              <button type="button" data-view="tools" aria-pressed="true" class="pill px-3.5 py-1.5 rounded-xl text-xs font-semibold">Converters, UGC &amp; Pre-Departure</button>
            </div>
            <h1 class="text-2xl sm:text-3xl font-bold text-[#10244a] mt-1">Grade Converters, Exam Equivalence &amp; 12-Month Timeline</h1>
            </div>

            <div class="grid lg:grid-cols-2 gap-6">
              <div class="card p-6 space-y-4">
                <h2 class="text-lg font-bold text-[#10244a]">Indian % / CGPA &rarr; US 4.0 GPA &amp; German Grade</h2>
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
                <div id="gradeOut" class="grid grid-cols-2 gap-3"></div>
                <p class="text-[11px] text-[#526581]">Illustrative only: the CGPA × 9.5 and linear US conversions are assumptions, not official equivalence. German grade uses the Modified Bavarian Formula (1.0 = highest, 4.0 = passing; assumes 40% min pass). Always confirm WES/uni-assist rules.</p>
              </div>

              <div class="card p-6 space-y-4">
                <h2 class="text-lg font-bold text-[#10244a]">English test planning (illustrative score comparisons)</h2>
                <label class="block text-xs font-semibold text-[#344663]">Target IELTS Band: <strong id="ieltsVal" class="text-[#2154bf]">6.5</strong>
                  <input id="ieltsSlider" type="range" min="5.5" max="8.5" step="0.5" value="6.5" class="w-full mt-1.5 accent-[#2154bf]">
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
                  ["Month -12 to -10","Sep–Nov","Research countries, take IELTS/GRE/SAT, start Germany APS early."],
                  ["Month -9 to -7","Dec–Feb","Finalise 6–8 universities, draft SOP & collect 2–3 LORs."],
                  ["Month -6 to -5","Mar–Apr","Submit applications & scholarship forms before deadlines."],
                  ["Month -4 to -3","May–Jun","Compare offers, pay deposit, sanction Education Loan / GIC / Blocked Account."],
                  ["Month -2 to -1","Jul–Aug","File student visa (I-20/CAS/DLI), book flights & housing."]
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
          const scale = root.querySelector("#gScale").value;
          const raw = Number(root.querySelector("#gVal").value || 0);
          const pct = scale === "cgpa" ? Math.min(100, Math.max(0, raw * 9.5)) : Math.min(100, Math.max(0, raw));
          const usGpa = Math.min(4.0, Math.max(0, (pct / 100) * 4.0)).toFixed(2);
          const german = pct < 40 ? "Below 4.0" : Math.max(1.0, Math.min(4.0, 1 + 3 * ((100 - pct) / 60))).toFixed(2);
          root.querySelector("#gradeOut").innerHTML = `
            <div class="p-3.5 rounded-2xl bg-[#f3f7fc] border border-[#d7e3f2]"><span class="text-xs text-[#526581]">Indicative US 4.0 GPA</span><strong class="block text-2xl text-[#10244a] mt-0.5">${usGpa} / 4.0</strong></div>
            <div class="p-3.5 rounded-2xl bg-[#e5efff] border border-[#b7cef0]"><span class="text-xs text-[#184398]">German Grade (Bavarian)</span><strong class="block text-2xl text-[#10244a] mt-0.5">${german}</strong></div>
          `;
        };
        root.querySelector("#gScale").addEventListener("change", () => {
          const input = root.querySelector("#gVal");
          input.value = root.querySelector("#gScale").value === "cgpa" ? "8.2" : "78";
          calcGrade();
        });
        root.querySelector("#gVal").addEventListener("input", calcGrade);
        calcGrade();

        const EQ_MAP = {
          "5.5": { toefl: "46–59", pte: "42–49", det: "90–95" },
          "6.0": { toefl: "60–78", pte: "50–57", det: "100–105" },
          "6.5": { toefl: "79–93", pte: "58–64", det: "110–115" },
          "7.0": { toefl: "94–101", pte: "65–72", det: "120–125" },
          "7.5": { toefl: "102–109", pte: "73–78", det: "130–135" },
          "8.0": { toefl: "110–114", pte: "79–83", det: "140–145" },
          "8.5": { toefl: "115–117", pte: "84–88", det: "150+" }
        };
        const calcExam = () => {
          const band = Number(root.querySelector("#ieltsSlider").value).toFixed(1);
          root.querySelector("#ieltsVal").textContent = band;
          const eq = EQ_MAP[band] || EQ_MAP["6.5"];
          root.querySelector("#examEqOut").innerHTML = `
            <table class="w-full text-xs text-left border-collapse">
              <thead><tr class="border-b border-[#d7e3f2] text-[#526581]"><th class="py-1.5">Exam</th><th class="py-1.5">Illustrative score</th><th class="py-1.5">Current fee</th><th class="py-1.5">Visa Note</th></tr></thead>
              <tbody>
                <tr class="border-b border-[#eef3fa]"><td class="py-2 font-bold">IELTS Academic</td><td>${band}</td><td>Check provider</td><td class="text-[#047857]">Check acceptance</td></tr>
                <tr class="border-b border-[#eef3fa]"><td class="py-2 font-bold">TOEFL iBT</td><td>${eq.toefl}</td><td>Check provider</td><td class="text-[#047857]">Check acceptance</td></tr>
                <tr class="border-b border-[#eef3fa]"><td class="py-2 font-bold">PTE Academic</td><td>${eq.pte}</td><td>Check provider</td><td class="text-[#047857]">Check acceptance</td></tr>
                <tr><td class="py-2 font-bold">Duolingo (DET)</td><td>${eq.det}</td><td>Check provider</td><td class="text-amber-700 font-semibold">Check visa acceptance</td></tr>
              </tbody>
            </table>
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
                <h2 class="text-lg font-bold text-[#10244a]">Credential Evaluation, 3-Yr Degree &amp; Backlog Matrix (12 Countries)</h2>
                <p class="text-xs text-[#526581]">Official pre-application checks Indian students often miss before paying fees.</p>
              </div>
              <span class="px-2.5 py-1 rounded-full bg-[#e5efff] text-[#184398] text-[11px] font-bold">Check official admissions</span>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-left border-collapse text-xs">
                <thead>
                  <tr class="border-b border-[#d7e3f2] text-[#526581]">
                    <th class="py-2 pr-3 font-semibold">Country</th>
                    <th class="py-2 px-3 font-semibold">Credential Eval</th>
                    <th class="py-2 px-3 font-semibold">3-Yr Indian Degree</th>
                    <th class="py-2 px-3 font-semibold">Backlog Reality</th>
                    <th class="py-2 pl-3 font-semibold">Housing Pressure</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-[#eef3fa]">
                  ${DATA.countries.map(c => {
                    const info = V4_COUNTRY_INTEL[c.id] || {};
                    return `<tr>
                      <td class="py-2.5 pr-3 font-bold text-[#10244a] whitespace-nowrap">${esc(c.name)}</td>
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
              <span class="text-xs font-bold uppercase tracking-wider text-[#2154bf]">118 Official Routes &middot; DAAD-Inspired Filters</span>
              <h1 class="text-2xl sm:text-3xl font-bold text-[#10244a] mt-1">Universities Abroad</h1>
            </div>
            <div class="card p-4 flex flex-wrap items-center gap-2.5 text-xs">
              <input id="uSearch" aria-label="Search universities" type="search" placeholder="Search university or city..." class="flex-1 min-w-[180px] rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm">
              <select id="uCountry" aria-label="Country filter" class="rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm">
                <option value="">Check acceptance</option>
                ${DATA.countries.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("")}
              </select>
              <select id="uTrack" aria-label="Study field filter" class="rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm">
                <option value="all" ${state.uniTrack === "all" ? "selected" : ""}>All Study Fields</option>
                ${["Computer", "Business", "Engineering", "Data", "Finance", "Design", "Health"].map(t => `<option value="${t}" ${state.uniTrack === t ? "selected" : ""}>${t}</option>`).join("")}
              </select>
              <select id="uIntake" aria-label="Intake filter" class="rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm">
                <option value="all" ${state.uniIntake === "all" ? "selected" : ""}>All Intakes</option>
                <option value="fall" ${state.uniIntake === "fall" ? "selected" : ""}>Fall / Sep–Oct</option>
                <option value="spring" ${state.uniIntake === "spring" ? "selected" : ""}>Spring / Jan–Apr</option>
              </select>
              <label class="inline-flex items-center gap-1.5 font-semibold px-3 py-2 rounded-xl bg-[#f3f7fc] border border-[#d7e3f2] cursor-pointer"><input id="uFeesOnly" type="checkbox"> Programme fee evidence</label>
              <label class="inline-flex items-center gap-1.5 font-semibold px-3 py-2 rounded-xl bg-[#ecfdf5] border border-[#a7f3d0] text-[#047857] cursor-pointer"><input id="uPublicLow" type="checkbox"> Public institutions</label>
              <span id="uCount" class="font-bold text-[#526581]"></span>
            </div>
            <div id="uGrid" class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4"></div>
          </section>
        `;

        const draw = () => {
          const q = root.querySelector("#uSearch").value.trim().toLowerCase();
          const cid = root.querySelector("#uCountry").value;
          const trk = root.querySelector("#uTrack").value;
          const ink = root.querySelector("#uIntake").value;
          state.uniTrack = trk; state.uniIntake = ink; save();
          const fOnly = root.querySelector("#uFeesOnly").checked;
          const pLow = root.querySelector("#uPublicLow").checked;
          const list = DATA.universities.filter(u => {
            const countryObj = DATA.countries.find(c => c.id === u.countryId);
            const cName = countryObj?.name || "";
            const cIntakes = ((V4_COUNTRY_INTEL[u.countryId] || {}).intakes || []).join(" ").toLowerCase();
            const okTrack = trk === "all" || u.degrees.some(d => d.toLowerCase().includes(trk.toLowerCase()));
            const okIntake = ink === "all" || (ink === "fall" ? /(fall|sep|oct|winter|aug|jul)/.test(cIntakes) : /(spring|jan|feb|summer|apr|may)/.test(cIntakes));
            return `${u.name} ${u.city} ${cName} ${u.degrees.join(" ")}`.toLowerCase().includes(q)
              && (!cid || u.countryId === cid)
              && okTrack && okIntake
              && (!fOnly || u.hasFees)
              && (!pLow || /public/i.test(u.type));
          });
          root.querySelector("#uCount").textContent = `${list.length} universities`;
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
                    <a href="./universities/?country=${encodeURIComponent(u.countryId)}&amp;search=${encodeURIComponent(u.name)}" class="text-[#2154bf]">Evidence &rarr;</a>
                  </div>
                </div>
              </article>
            `;
          }).join("") || '<p class="card p-5">No universities match these filters.</p>';
        };
        ["#uSearch","#uCountry","#uTrack","#uIntake","#uFeesOnly","#uPublicLow"].forEach(s => {
          root.querySelector(s).addEventListener("input", draw);
          root.querySelector(s).addEventListener("change", draw);
        });
        draw();
      }

      function renderReadiness(root) {
        root.innerHTML = `
          <section class="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-5">
            <div class="inline-flex p-1 rounded-2xl bg-white border border-[#d7e3f2] mb-2">
              <button type="button" data-view="readiness" aria-pressed="true" class="pill px-3.5 py-1.5 rounded-xl text-xs font-semibold">Visa Checklist &amp; Readiness</button>
              <button type="button" data-view="tools" aria-pressed="false" class="pill px-3.5 py-1.5 rounded-xl text-xs font-semibold">Converters, UGC &amp; Pre-Departure</button>
            </div>
            <h1 class="text-2xl sm:text-3xl font-bold text-[#10244a]">Study Abroad Readiness — budget screening</h1>
            <div class="card p-5 space-y-4">
              <div class="grid sm:grid-cols-3 gap-4 text-xs font-semibold text-[#344663]">
                <label class="grid gap-1">Marks %<input id="rM" type="number" min="0" max="100" value="80" class="rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm"></label>
                <label class="grid gap-1">Annual Budget (INR) <span id="rBH" class="text-[#2154bf]"></span><input id="rB" type="number" step="50000" value="2500000" class="rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm"></label>
                <label class="grid gap-1">English Test<select id="rE" class="rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm"><option value="done">Done / Waiver</option><option value="plan">Planned</option><option value="no">Not started</option></select></label>
              </div>
              <p id="readinessSummary" class="text-xs text-[#526581]"></p><div id="rOut" class="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-3 border-t border-[#eef3fa]"></div>
            </div>
          </section>
        `;
        const run = () => {
          const b = Math.max(0,Number(root.querySelector("#rB").value || 0));
          root.querySelector("#rBH").textContent = `(${fmtLakhs(b)}/yr)`;
          const marks = Math.min(100,Math.max(0,Number(root.querySelector("#rM").value)||0));
          const test = {"done":"Test completed or waiver reported","plan":"Test planned","no":"Test not started"}[root.querySelector("#rE").value];
          root.querySelector("#readinessSummary").textContent = `Your profile: ${marks}% · ${test}. Check each programme's actual requirements; the cards compare budget only.`;
          const rows = DATA.countries.map(c => {
            const ann = c.annualTuitionInr + 12 * c.monthlyLivingInr;
            const sc = b >= ann ? 1 : 0;
            return { c, ann, sc };
          }).sort((a,b) => b.sc - a.sc);
          root.querySelector("#rOut").innerHTML = rows.map(r => `
            <article class="p-4 rounded-2xl border border-[#d7e3f2] bg-[#f8fafc]">
              <div class="flex justify-between"><strong class="text-sm">${esc(r.c.name)}</strong><span class="px-2 py-0.5 rounded-full text-xs font-bold ${r.sc >= 6 ? "bg-[#ecfdf5] text-[#047857]" : "bg-[#e5efff] text-[#184398]"}">${r.sc ? "Within estimate" : "Funding gap"}</span></div>
              <p class="text-xs text-[#526581] mt-1">Baseline: <strong>${fmtLakhs(r.ann)}/yr</strong></p>
              <p class="text-[11px] text-[#526581] mt-1">PSW: ${esc(r.c.psw)}</p>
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
          ["suddenDeposit", "Sudden large bank deposit within the last 30–60 days before visa filing"],
          ["courseMismatch", "Target programme does not clearly connect to prior degree or work experience"],
          ["sponsorMismatch", "Sponsor's ITR / annual income does not realistically support claimed funds"],
          ["priorRefusal", "Any prior student/visitor visa refusal or overstay in any country"]
        ];
        riskWrap.innerHTML = `
          <div class="card p-5 sm:p-6 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 class="text-xl font-bold text-[#10244a]">6-Question Visa Checklist &amp; Proof-of-Funds Checker</h2>
                <p class="text-xs text-[#526581]">Identify documents to review. This does not predict a visa result.</p>
              </div>
              <span id="visaRiskBadge" class="px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">No items selected</span>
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
              <button id="toggleAllVisaBtn" type="button" class="px-3 py-1.5 rounded-xl border border-[#d7e3f2] text-xs font-bold text-[#184398] hover:bg-[#f3f7fc]">${state.showAllVisa ? "Show Top 6" : "Show All 12 Countries"}</button>
            </div>
            <div id="visaCountryGrid" class="grid md:grid-cols-2 gap-3">
              ${(state.showAllVisa ? DATA.countries : DATA.countries.slice(0, 6)).map(c => {
                const info = V4_COUNTRY_INTEL[c.id] || {};
                return `<div class="p-4 rounded-xl border border-[#d7e3f2] bg-white space-y-1.5 text-xs">
                  <p class="font-bold text-sm text-[#10244a]">${esc(c.name)}</p>
                  <p class="text-[#344663]"><strong>Proof of Funds:</strong> ${esc(info.proofFunds || "—")}</p>
                  <p class="text-[#344663]"><strong>Fees &amp; Health:</strong> ${esc(info.visaFeeNote || "—")}</p>
                  <p class="text-red-800"><strong>Top Refusal Trigger:</strong> ${esc(info.refusalTrigger || "—")}</p>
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
            badge.className = "px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200";
            badge.textContent = "No items selected";
            adv.innerHTML = "<strong>No items selected. This is not a visa decision or approval prediction.</strong> Still ensure every bank statement, I-20/CAS/CoE figure, and DS-160/SOP entry matches word-for-word, and check the current official application requirements.";
          } else if (flags <= 2) {
            badge.className = "px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-900 border border-amber-200";
            badge.textContent = `${flags} items to review`;
            adv.innerHTML = "<strong>Address before filing.</strong> Document flagged items transparently with official proofs (ITR, work/medical letters, bridge courses, or cleared-backlog transcripts). Avoid applying via commission-driven agents promising 'guaranteed visas'.";
          } else {
            badge.className = "px-3 py-1 rounded-full text-xs font-bold bg-red-50 text-red-900 border border-red-200";
            badge.textContent = `${flags} items to review`;
            adv.innerHTML = "<strong>Pause before paying visa fees.</strong> Fix financial trails (28-day / stable funds or sanctioned education loan), clear active backlogs, and align course choice before booking an interview. Consult the official immigration authority or a qualified adviser.";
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

      function calcCostMetrics(countryId, dur, funds, tcsSource, tcsPans = 1) {
        const c = DATA.countries.find(x => x.id === countryId) || DATA.countries[0];
        const info = V4_COUNTRY_INTEL[c.id] || { upfrontProofInr: 1200000, visaAndAncillaryInr: 50000, proofFunds: "Check official portal" };
        dur = Math.min(8,Math.max(0.5,Number(dur)||1));
        funds = Math.min(1e9,Math.max(0,Number(funds)||0));
        let tot = c.ancillaryInr;
        for (let y = 0; y < Math.ceil(dur); y++) {
          const w = Math.min(1, dur - y);
          tot += (c.annualTuitionInr + 12 * c.monthlyLivingInr) * Math.pow(1.05, y) * w;
        }
        tot *= 1.1;
        const gap = Math.max(0, tot - funds);
        const year1Outflow = (c.annualTuitionInr + 12*c.monthlyLivingInr)*Math.min(dur,1);
        const exemptLimit = Number(tcsPans) === 2 ? 2000000 : 1000000;
        const tcsTaxable = Math.max(0, year1Outflow - exemptLimit);
        const tcs2026 = tcsSource === "loan" ? 0 : Math.round(tcsTaxable * 0.02);

        const r = (Math.min(14,Math.max(8.5,Number(state.emiRate)||10.5))/100)/12;
        const n = Math.min(180,Math.max(60,Math.round(Number(state.emiYears || 10)*12)));
        const emi = gap > 0 ? Math.round((gap * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1)) : 0;
        return { c, info, tot, gap, year1Outflow, exemptLimit, tcs2026, emi, upfrontTotal: year1Outflow + c.ancillaryInr + tcs2026 };
      }

      function renderCost(root) {
        root.innerHTML = `
          <section class="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
            <div>
              <div class="inline-flex p-1 rounded-2xl bg-white border border-[#d7e3f2] mb-3">
                <button type="button" data-view="cost" aria-pressed="true" class="pill px-3.5 py-1.5 rounded-xl text-xs font-semibold">Cost, TCS &amp; Loan EMI</button>
                <button type="button" data-view="scholarships" aria-pressed="false" class="pill px-3.5 py-1.5 rounded-xl text-xs font-semibold">Scholarships Library (12)</button>
              </div>
              <h1 class="text-2xl sm:text-3xl font-bold text-[#10244a]">Cost, Upfront Cash-Flow, 2026 TCS &amp; EMI Calculator</h1>
              <p class="text-sm text-[#526581] mt-1">Models full degree cost, first-year spending and illustrative TCS scenarios, and monthly loan EMI.</p>
            </div>
            <div class="card p-5 space-y-4">
              <div class="flex flex-wrap gap-2 text-xs font-semibold">
                ${[[1,"1-Yr Master's"],[1.5,"1.5-Yr Master's"],[2,"2-Yr Master's"],[3,"3-Yr UG"],[4,"4-Yr UG"]].map(([v,l]) => `<button type="button" data-dur="${v}" class="px-3 py-1.5 rounded-xl border border-[#d7e3f2] hover:bg-[#e5efff] text-[#184398]">${l}</button>`).join("")}
              </div>
              <div class="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs font-semibold text-[#344663]">
                <label class="grid gap-1">Country<select id="ccC" class="rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm">${DATA.countries.map(c => `<option value="${esc(c.id)}" ${state.costCountry === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label>
                <label class="grid gap-1">Duration (yrs)<input id="ccD" type="number" min="0.5" max="8" step="0.5" value="${esc(state.costDur)}" class="rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm"></label>
                <label class="grid gap-1">Family Funds (INR)<input id="ccF" type="number" min="0" max="1000000000" step="100000" value="${esc(state.costFunds)}" class="rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm"></label>
                <label class="grid gap-1">Year-1 Source<select id="ccTcs" class="rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm">
                  <option value="personal" ${state.tcsSource === "personal" ? "selected" : ""}>Personal (2% TCS)</option>
                  <option value="loan" ${state.tcsSource === "loan" ? "selected" : ""}>Qualifying loan (assumed exempt)</option>
                </select></label>
                <label class="grid gap-1">Remitter scenario<select id="ccPans" class="rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm">
                  <option value="1" ${Number(state.tcsPans) === 1 ? "selected" : ""}>1 eligible remitter</option>
                  <option value="2" ${Number(state.tcsPans) === 2 ? "selected" : ""}>2 eligible remitters (equal split)</option>
                </select></label>
              </div>
              <div id="ccOut" class="grid sm:grid-cols-3 gap-3 pt-3 border-t border-[#eef3fa]"></div>
              <div id="ccUpfront" class="p-4 rounded-2xl bg-[#f3f7fc] border border-[#d7e3f2] text-xs space-y-2"></div>
              <div class="p-4 rounded-2xl bg-white border border-[#d7e3f2] space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <strong class="text-sm text-[#10244a]">Education Loan EMI Estimator (Auto-filled from Loan Gap)</strong>
                  <span id="emiBadge" class="px-3 py-1 rounded-full bg-[#e5efff] text-[#184398] text-xs font-bold"></span>
                </div>
                <div class="grid sm:grid-cols-2 gap-4 text-xs font-semibold text-[#344663]">
                  <label class="grid gap-1">Interest Rate: <span id="emiRateVal">${esc(state.emiRate)}%</span> p.a.<input id="ccRate" type="range" min="8.5" max="14" step="0.25" value="${esc(state.emiRate)}" class="accent-[#2154bf]"></label>
                  <label class="grid gap-1">Repayment Tenure: <span id="emiYrsVal">${esc(state.emiYears)} yrs</span><input id="ccYrs" type="range" min="5" max="15" step="1" value="${esc(state.emiYears)}" class="accent-[#2154bf]"></label>
                </div>
              </div>
            </div>

            <div class="card p-5 space-y-3">
              <h2 class="text-lg font-bold text-[#10244a]">Education Loan Comparison Matrix (Indian Students)</h2>
              <div class="overflow-x-auto">
                <table class="w-full text-left border-collapse text-xs">
                  <thead><tr class="border-b border-[#d7e3f2] text-[#526581]">
                    <th class="py-2 pr-3 font-semibold">Lender Type</th>
                    <th class="py-2 px-3 font-semibold">Examples</th>
                    <th class="py-2 px-3 font-semibold">Collateral</th>
                    <th class="py-2 px-3 font-semibold">2026 TCS</th>
                    <th class="py-2 pl-3 font-semibold">Key Watchout</th>
                  </tr></thead>
                  <tbody class="divide-y divide-[#eef3fa]">
                    <tr><td class="py-2.5 pr-3 font-bold">Public Sector Bank</td><td class="py-2.5 px-3">SBI, BoB, Union Bank</td><td class="py-2.5 px-3">Usually above &#8377;7.5L</td><td class="py-2.5 px-3 text-emerald-700 font-bold">Check qualifying loan exemption</td><td class="py-2.5 pl-3">Lower rates; longer processing (3–6 wks)</td></tr>
                    <tr><td class="py-2.5 pr-3 font-bold">Private Bank / NBFC</td><td class="py-2.5 px-3">ICICI, Axis, Credila, Avanse</td><td class="py-2.5 px-3">Unsecured options available</td><td class="py-2.5 px-3 text-emerald-700 font-bold">Check qualifying loan exemption</td><td class="py-2.5 pl-3">Faster sanction; check processing fee &amp; floating rate</td></tr>
                    <tr><td class="py-2.5 pr-3 font-bold">Intl No-Cosigner</td><td class="py-2.5 px-3">MPOWER, Prodigy (select unis)</td><td class="py-2.5 px-3">None / no Indian cosigner</td><td class="py-2.5 px-3">USD/EUR disbursed</td><td class="py-2.5 pl-3">Higher APR &amp; FX risk; only approved universities</td></tr>
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        `;
        const run = () => {
          state.costCountry = root.querySelector("#ccC").value;
          state.costDur = Math.min(8,Math.max(0.5, Number(root.querySelector("#ccD").value || 1)));
          state.costFunds = Math.min(1e9,Math.max(0,Number(root.querySelector("#ccF").value || 0)));
          state.tcsSource = root.querySelector("#ccTcs").value;
          state.tcsPans = Number(root.querySelector("#ccPans").value || 1);
          state.emiRate = Number(root.querySelector("#ccRate").value || 10.5);
          state.emiYears = Number(root.querySelector("#ccYrs").value || 10);
          root.querySelector("#emiRateVal").textContent = `${state.emiRate}%`;
          root.querySelector("#emiYrsVal").textContent = `${state.emiYears} yrs`;
          save();
          const m = calcCostMetrics(state.costCountry, state.costDur, state.costFunds, state.tcsSource, state.tcsPans);
          root.querySelector("#emiBadge").textContent = m.gap > 0 ? `Est. EMI: ${fmtInr(m.emi)}/mo on ${fmtLakhs(m.gap)}` : "Estimated funding gap ₹0";
          root.querySelector("#ccOut").innerHTML = `
            <div class="p-4 rounded-2xl bg-[#e5efff] border border-[#b7cef0]"><span class="text-xs text-[#184398]">Full Degree (${Math.min(8,Math.max(0.5,state.costDur))} yr incl. 10% buffer)</span><strong class="block text-xl mt-1">${fmtLakhs(m.tot)}</strong></div>
            <div class="p-4 rounded-2xl bg-[#f3f7fc] border border-[#d7e3f2]"><span class="text-xs text-[#526581]">Estimated first-year cash</span><strong class="block text-xl mt-1">${fmtLakhs(m.upfrontTotal)}</strong></div>
            <div class="p-4 rounded-2xl bg-amber-50 border border-amber-200"><span class="text-xs text-amber-900">Loan / Scholarship Gap</span><strong class="block text-xl mt-1">${fmtLakhs(m.gap)}</strong></div>
          `;
          root.querySelector("#ccUpfront").innerHTML = `
            <div class="flex flex-wrap items-center justify-between gap-2">
              <strong class="text-sm text-[#10244a]">First-year estimate &amp; illustrative TCS (${esc(m.c.name)})</strong>
              <span class="px-2 py-0.5 rounded-full bg-white border border-[#d7e3f2] font-bold text-[#184398]">Illustration, not tax advice</span>
            </div>
            <div class="grid sm:grid-cols-3 gap-2 text-[#344663]">
              <div class="p-2.5 rounded-xl bg-white border border-[#eef3fa]"><strong>Official funds requirement:</strong><br>${esc(m.info.proofFunds)}</div>
              <div class="p-2.5 rounded-xl bg-white border border-[#eef3fa]"><strong>Budget allowance for visa, insurance &amp; travel:</strong><br>${fmtLakhs(m.info.visaAndAncillaryInr)}</div>
              <div class="p-2.5 rounded-xl bg-white border border-[#eef3fa]"><strong>Est. Year-1 TCS (2026):</strong><br><span class="font-bold ${m.tcs2026 === 0 ? "text-emerald-700" : "text-[#10244a]"}">${fmtInr(m.tcs2026)}</span></div>
            </div>
            <p class="text-[11px] text-[#526581]"><strong>Bank warning:</strong> Assumes education remittances only, no earlier LRS transfers this financial year, and equal split between two independently eligible remitters. Not advice to split transfers; confirm with your bank and tax adviser. <a href="${officialTax}" target="_blank" rel="noopener noreferrer">Income Tax Department rates</a> · <a href="${officialRbi}" target="_blank" rel="noopener noreferrer">RBI LRS guidance</a>.</p>
          `;
        };
        root.querySelectorAll("input,select").forEach(x => { x.addEventListener("input", run); x.addEventListener("change", run); });
        root.querySelectorAll("[data-dur]").forEach(b => b.addEventListener("click", () => { root.querySelector("#ccD").value = b.dataset.dur; run(); }));
        run();
      }

      function renderScholarships(root) {
        root.innerHTML = `
          <section class="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-5">
            <div class="flex flex-wrap items-end justify-between gap-3">
              <div>
                <div class="inline-flex p-1 rounded-2xl bg-white border border-[#d7e3f2] mb-3">
                  <button type="button" data-view="cost" aria-pressed="false" class="pill px-3.5 py-1.5 rounded-xl text-xs font-semibold">Cost, TCS &amp; Loan EMI</button>
                  <button type="button" data-view="scholarships" aria-pressed="true" class="pill px-3.5 py-1.5 rounded-xl text-xs font-semibold">Scholarships Library (12)</button>
                </div>
                <h1 class="text-2xl sm:text-3xl font-bold text-[#10244a]">Official Scholarship &amp; Funding Library</h1>
                <p class="text-sm text-[#526581] mt-1">Explore provider links and confirm current eligibility and funding terms before applying.</p>
              </div>
              <span class="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">Official provider links</span>
            </div>
            <div class="card p-4 grid sm:grid-cols-4 gap-3 text-xs font-semibold text-[#344663]">
              <input id="schSearch" aria-label="Search scholarships" type="search" value="${esc(state.scholSearch)}" placeholder="Search Chevening, DAAD, Pearson..." class="rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm font-normal">
              <select id="schLevel" aria-label="Study level" class="rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm"><option value="all" ${state.scholLevel === "all" ? "selected" : ""}>All Levels (UG/PG)</option><option value="pg" ${state.scholLevel === "pg" ? "selected" : ""}>Master's / PG</option><option value="ug" ${state.scholLevel === "ug" ? "selected" : ""}>Undergraduate / UG</option></select>
              <select id="schCountry" aria-label="Destination" class="rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm"><option value="all" ${state.scholCountry === "all" ? "selected" : ""}>All Destinations</option>${DATA.countries.map(c => `<option value="${esc(c.id)}" ${state.scholCountry === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select>
              <select id="schType" aria-label="Funding type" class="rounded-xl border border-[#d7e3f2] px-3 py-2 text-sm"><option value="all" ${state.scholType === "all" ? "selected" : ""}>All Funding Types</option><option value="Full-Ride" ${state.scholType === "Full-Ride" ? "selected" : ""}>Full-Ride</option><option value="Tuition Waiver" ${state.scholType === "Tuition Waiver" ? "selected" : ""}>Tuition Waiver</option><option value="Stipend" ${state.scholType === "Stipend" ? "selected" : ""}>Stipend</option><option value="Loan / Partial" ${state.scholType === "Loan / Partial" ? "selected" : ""}>Loan / Partial</option></select>
            </div>
            <div id="schGrid" class="grid md:grid-cols-2 gap-4"></div>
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
          root.querySelector("#schGrid").innerHTML = list.map(s => `
            <article class="card p-5 flex flex-col justify-between gap-3">
              <div class="space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="px-2.5 py-0.5 rounded-full bg-[#e5efff] text-[#184398] text-[11px] font-bold">${esc(s.type)}</span>
                  <span class="text-[11px] font-semibold text-[#526581]">${esc(s.countryLabel)}</span>
                </div>
                <h2 class="text-base font-bold text-[#10244a]">${esc(s.name)}</h2>
                <p class="text-xs text-[#344663]"><strong>Covers:</strong> ${esc(s.coverage)}</p>
                <p class="text-xs text-[#344663]"><strong>Eligibility:</strong> ${esc(s.elig)}</p>
                <p class="text-[11px] text-amber-800 font-semibold">Typical window: ${esc(s.deadline)}</p>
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
        drawSch();
      }

      function renderFAQ(root) {
        const stages = ["all", ...Array.from(new Set(V4_FAQS.map(f => f.s)))];
        root.innerHTML = `
          <section class="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-5">
            <div>
              <h1 class="text-2xl sm:text-3xl font-bold text-[#10244a]">Student &amp; Parent Pre-Departure FAQ (29 Core Queries)</h1>
              <p class="text-sm text-[#526581] mt-1">Straight answers to every question Indian families ask before choosing a country, taking a loan, or flying out.</p>
            </div>
            <div class="card p-4 space-y-3">
              <input id="faqSearch" aria-label="Search FAQs" type="search" value="${esc(state.faqSearch)}" placeholder="Search backlogs, TCS, 214(b), rental scam, NMC, 3-year degree..." class="w-full rounded-xl border border-[#d7e3f2] px-3.5 py-2.5 text-sm">
              <div id="faqPills" class="flex flex-wrap gap-1.5">
                ${stages.map(st => `<button type="button" data-faq-stage="${esc(st)}" class="pill px-3 py-1.5 rounded-full border border-[#d7e3f2] text-xs font-semibold" aria-pressed="${state.faqStage === st}">${st === "all" ? `All (${V4_FAQS.length})` : esc(st)}</button>`).join("")}
              </div>
            </div>
            <div id="faqList" class="space-y-2.5"></div>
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
          root.querySelector("#faqList").innerHTML = filtered.map((f, i) => `
            <details class="faq-item card overflow-hidden" ${i < 2 ? "open" : ""}>
              <summary class="px-5 py-4 cursor-pointer list-none flex items-center justify-between gap-3">
                <div>
                  <span class="block text-[10px] uppercase tracking-wider font-bold text-[#2154bf]">${esc(f.s)}</span>
                  <span class="text-sm font-bold text-[#10244a]">${esc(f.q)}</span>
                </div>
                <span class="faq-chevron text-[#526581] text-xs shrink-0">&#9660;</span>
              </summary>
              <div class="px-5 pb-4 text-xs sm:text-sm text-[#344663] leading-relaxed border-t border-[#eef3fa] pt-3">${esc(f.a)}</div>
            </details>
          `).join("") || `<div class="card p-8 text-center text-sm text-[#526581]">No FAQ matches that search. Try clearing filters.</div>`;
        };
        root.querySelector("#faqSearch").addEventListener("input", e => { state.faqSearch = e.target.value; save(); drawFaq(); });
        root.querySelectorAll("[data-faq-stage]").forEach(b => b.addEventListener("click", () => { state.faqStage = b.dataset.faqStage; save(); drawFaq(); }));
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
          navigator.clipboard.writeText(txt).then(() => toast("Family summary copied! Ready to paste in WhatsApp.")).catch(() => fallbackCopy(txt));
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
        const m = calcCostMetrics(state.costCountry, state.costDur, state.costFunds, state.tcsSource, state.tcsPans);
        latestParentBriefText = [
          `SCHOLYN STUDY ABROAD — FAMILY SUMMARY (${state.stage === "pg" ? "PG / Master's" : "UG / After Class 12"})`,
          `Primary Estimate: ${m.c.name} (${Math.min(8,Math.max(0.5,state.costDur))} yr) | Est. Full Degree: ${fmtLakhs(m.tot)}`,
          `Estimated first-year cash: ${fmtLakhs(m.upfrontTotal)} (${m.info.proofFunds})`,
          `2026 Est. Year-1 TCS: ${fmtInr(m.tcs2026)} (${state.tcsSource === "loan" ? "Qualifying loan scenario" : `${state.tcsPans} eligible remitter(s), 2% above ${fmtLakhs(m.exemptLimit)}`})`,
          m.gap > 0 ? `Est. Loan Gap: ${fmtLakhs(m.gap)} (~${fmtInr(m.emi)}/mo @ ${state.emiRate}% for ${state.emiYears} yrs)` : `Loan Gap: ₹0`,
          `Illustrative TCS only: confirm applicable rules and prior transfers with your bank.`,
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
              <p><strong>Visa Checklist Check:</strong> ${riskCount === 0 ? "No items selected (not an approval prediction)" : `${riskCount} item(s) to review`}</p>
            </div>
          </div>

          <div class="grid sm:grid-cols-3 gap-3">
            <div class="p-4 rounded-xl bg-[#e5efff] border border-[#b7cef0]"><span class="text-xs text-[#184398]">Est. Full Degree Cost</span><strong class="block text-xl mt-1">${fmtLakhs(m.tot)}</strong></div>
            <div class="p-4 rounded-xl bg-[#f3f7fc] border border-[#d7e3f2]"><span class="text-xs text-[#526581]">Estimated first-year cash</span><strong class="block text-xl mt-1">${fmtLakhs(m.upfrontTotal)}</strong></div>
            <div class="p-4 rounded-xl bg-emerald-50 border border-emerald-200"><span class="text-xs text-emerald-900">2026 Est. Year-1 TCS</span><strong class="block text-xl mt-1">${fmtInr(m.tcs2026)}</strong><span class="text-[10px] text-emerald-800">${state.tcsSource === "loan" ? "Qualifying loan (assumed exempt)" : "2% above assumed unused threshold"}</span></div>
          </div>

          <div class="grid sm:grid-cols-2 gap-4 text-xs">
            <div class="p-4 rounded-xl border border-[#d7e3f2] space-y-1.5">
              <p class="font-bold text-[#10244a]">Shortlisted Choices</p>
              <p><strong>Countries:</strong> ${cs.length ? esc(cs.join(", ")) : `Exploring (${esc(m.c.name)} modeled above)`}</p>
              <p><strong>Universities:</strong> ${us.length ? esc(us.join(", ")) : "None saved yet"}</p>
            </div>
            <div class="p-4 rounded-xl border border-[#d7e3f2] space-y-1.5">
              <p class="font-bold text-[#10244a]">Safety, Health &amp; Bank Rule</p>
              <p><strong>Insurance:</strong> ${esc(m.info.insurance)}</p>
              <p><strong>Bank Code:</strong> Confirm remittance classification and eligibility with your bank.</p>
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
        const v = e.target.closest("[data-view]");
        if (v) {
          state.view = v.dataset.view;
          save();
          document.getElementById("mobileMenu").classList.add("hidden"); document.getElementById("mobileMenuBtn").setAttribute("aria-expanded","false");
          renderShellUI();
          renderCurrentView();
          window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
          return;
        }
        const st = e.target.closest("[data-stage]");
        if (st) { state.stage = st.dataset.stage; state.scholLevel = st.dataset.stage; save(); renderShellUI(); renderCurrentView(); return; }
        const sv = e.target.closest("[data-save-id]");
        if (sv) { toggleSave(sv.dataset.saveType, sv.dataset.saveId, sv.dataset.saveTitle, sv.dataset.saveDetail); return; }
        const cm = e.target.closest("[data-cmp-id]");
        if (cm) { toggleCompare(cm.dataset.cmpKind, cm.dataset.cmpId, cm.dataset.cmpLabel); return; }

      });

      document.getElementById("openDrawerBtn").addEventListener("click", () => showDialog("drawerBackdrop"));
      document.getElementById("closeDrawerBtn").addEventListener("click", () => closeAllModals());
      document.getElementById("drawerBackdrop").addEventListener("click", e => { if (e.target.id === "drawerBackdrop") closeAllModals(); });
      document.getElementById("clearShortlistBtn").addEventListener("click", () => { state.shortlist = []; save(); renderShellUI(); renderCurrentView(); });

      document.getElementById("openCompareModalBtn").addEventListener("click", openCompareModal);
      document.getElementById("closeCompareModalBtn").addEventListener("click", () => closeAllModals());
      document.getElementById("compareModal").addEventListener("click", e => { if (e.target.id === "compareModal") closeAllModals(); });
      document.getElementById("clearCompareBtn").addEventListener("click", () => { state.compareCountries = []; state.compareUnis = []; save(); renderShellUI(); renderCurrentView(); });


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

      renderShellUI();
      renderCurrentView();
    })();

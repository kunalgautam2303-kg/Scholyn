/* Scholyn Exam Profile V2 — complete student decision dossier */
"use strict";

(() => {
  const original = window.renderExam;
  if (typeof original !== "function") return;

  const weak = /information is being verified|verify from the current|follow the current official|use the current official|under verification|not published|source-limited|fail-closed/i;

  window.renderExam = function renderCompletedExamV2(exam) {
    original(exam);
    if (exam?.schemaVersion !== 2) return;
    renderExamV2Sections(exam);
  };

  function renderExamV2Sections(exam) {
    document.getElementById("examV2DecisionDossier")?.remove();
    const anchor = document.getElementById("relatedCareers") || document.querySelector("footer");
    if (!anchor?.parentNode) return;

    const wrapper = document.createElement("div");
    wrapper.id = "examV2DecisionDossier";
    wrapper.innerHTML = [
      section("Current Cycle & Key Dates", currentCycleHtml(exam), "examCurrentCycle"),
      section("Eligibility Checklist", eligibilityHtml(exam)),
      section("Detailed Pattern & Syllabus", patternHtml(exam)),
      section("Selection, Result & Next Steps", selectionHtml(exam)),
      section("Application & Exam Day", applicationHtml(exam)),
      section("Preparation Strategy", preparationHtml(exam)),
      section("Related Exams & Careers", relatedHtml(exam)),
      section("Official Sources", sourcesHtml(exam)),
      section("Frequently Asked Questions", faqHtml(exam), "examV2Faqs")
    ].join("");
    anchor.parentNode.insertBefore(wrapper, anchor);
  }

  function section(title, body, id = "") {
    return `<section class="career-section"${id ? ` id="${esc(id)}"` : ""}><div class="container"><div class="section-title"><h2>${esc(title)}</h2></div>${body}</div></section>`;
  }
  function card(title, body, className = "") { return `<article class="content-card${className ? ` ${className}` : ""}"><h3>${esc(title)}</h3>${body}</article>`; }
  function grid(cards, className = "") { return `<div class="card-grid${className ? ` ${className}` : ""}">${cards.join("")}</div>`; }
  function list(items, fallback) { const values=array(items); return values.length?`<ul>${values.map(v=>`<li>${esc(text(v))}</li>`).join("")}</ul>`:`<p>${esc(fallback)}</p>`; }
  function chips(items, fallback) { const values=array(items).map(text).filter(Boolean); return values.length?`<div class="chip-grid">${values.map(v=>`<span class="info-chip">${esc(v)}</span>`).join("")}</div>`:`<p>${esc(fallback)}</p>`; }

  function currentCycleHtml(e) {
    const cycle=e.currentCycleRecord;
    const policy=e.cyclePolicy||{};
    const official=e.authority?.officialWebsite||e.officialWebsite||"";
    if (!cycle) {
      return grid([
        card("Schedule model", `<p><strong>${esc(policyLabel(policy.model))}</strong></p><p>${esc(policy.summary || `${e.name} publishes its active schedule through the responsible exam authority.`)}</p>`),
        card("Current official route", `<p>The latest registration, examination and result notices are published by ${esc(e.authority?.name || `the ${e.name} authority`)}.</p>${official?`<p><a href="${attr(official)}" target="_blank" rel="noopener noreferrer">Open current ${esc(e.name)} notices</a></p>`:""}`),
        card("Stable exam frequency", `<p>${esc(e.frequency || `The frequency follows the schedule announced for ${e.name}.`)}</p>`),
        card("Last profile review", `<p>${esc(e.lastVerifiedAt || "Current source review recorded in this profile")}</p><p>${esc(e.nextReviewAt ? `Next scheduled content review: ${e.nextReviewAt}` : "The official authority remains the live source for changing dates.")}</p>`)
      ], "exam-v2-cycle-grid");
    }

    const dates = cycle.dates || {};
    const dateRows = [
      ["Registration opens", dates.registrationOpen], ["Registration closes", dates.registrationClose],
      ["Correction window", dates.correctionWindow], ["Admit card", dates.admitCard],
      ["Exam", dates.examDates], ["Answer key", dates.answerKey], ["Result", dates.result], ["Counselling", dates.counselling]
    ].map(([label,value]) => dateLine(label,value)).filter(Boolean);
    const fees = array(cycle.application?.fees).map(feeLine).filter(Boolean);
    const applyUrl=cycle.application?.officialApplyUrl;
    const pattern=cycle.currentPatternOverrides||{};
    return grid([
      card("Current phase", `<p><strong>${esc(cycle.cycle)}</strong></p><p>${esc(cycle.currentPhase || statusLabel(cycle.status))}</p><p><strong>Status:</strong> ${esc(statusLabel(cycle.status))}</p>`),
      card("Key dates", dateRows.length?`<ul>${dateRows.map(v=>`<li>${v}</li>`).join("")}</ul>`:`<p>${esc(cycle.currentPhase || statusLabel(cycle.status))}</p>`),
      card("Application & fees", `${fees.length?`<ul>${fees.map(v=>`<li>${v}</li>`).join("")}</ul>`:`<p>${esc(cycle.application?.correctionPolicy || "Application rules are stated in the current cycle source below.")}</p>`}${applyUrl?`<p><a href="${attr(applyUrl)}" target="_blank" rel="noopener noreferrer">Official application portal</a></p>`:""}`),
      card("Current pattern", `<p>${esc(pattern.mode || e.patternFramework?.mode || e.mode)}</p>${pattern.duration?`<p><strong>Duration:</strong> ${esc(pattern.duration)}</p>`:""}${pattern.totalQuestions?`<p><strong>Questions:</strong> ${esc(pattern.totalQuestions)}</p>`:""}${pattern.totalMarks?`<p><strong>Marks:</strong> ${esc(pattern.totalMarks)}</p>`:""}${pattern.marking?`<p><strong>Marking:</strong> ${esc(pattern.marking)}</p>`:""}`)
    ], "exam-v2-cycle-grid");
  }

  function eligibilityHtml(e) {
    const x=e.eligibilityFramework||{};
    const c=e.currentCycleRecord?.currentEligibilityOverrides||{};
    const subjects=subjectList(e);
    return grid([
      card("Academic qualification", `<p>${esc(best(c.academicQualification,x.academicQualification,e.eligibility))}</p>`),
      card("Required subjects", chips(subjects, `Subject eligibility is defined by the ${e.name} route and target programme described in the academic qualification.`)),
      card("Minimum marks", `<p>${esc(best(c.minimumMarks,x.minimumMarks,`Qualifying marks follow the academic and category rules stated for ${e.name}.`))}</p>`),
      card("Age rules", `<p>${esc(best(c.ageRules,c.ageLimit,x.ageRules,`Age eligibility follows the published ${e.name} entry rules.`))}</p>`),
      card("Attempt rules", `<p>${esc(best(c.attemptRules,c.attempts,x.attemptRules,`Attempt eligibility follows the published ${e.name} entry rules.`))}</p>`),
      card("Nationality / domicile", `<p>${esc(best(c.nationality,c.nationalityOrDomicile,x.nationalityOrDomicile,`Nationality or domicile rules depend on the admission or recruitment route connected to ${e.name}.`))}</p>`),
      card("Reservation / category", `<p>${esc(best(c.reservationOrCategoryRules,x.reservationOrCategoryRules,`Category benefits follow the reservation policy applicable to ${e.name} and its resulting admission or recruitment process.`))}</p>`),
      card("Medical / physical standards", `<p>${esc(best(c.physicalOrMedicalStandards,x.physicalOrMedicalStandards,`Medical or physical standards apply only when the ${e.name} pathway leads to a programme or service that requires them.`))}</p>`)
    ], "exam-v2-balanced-grid");
  }

  function patternHtml(e) {
    const p=e.patternFramework||{};
    const c=e.currentCycleRecord?.currentPatternOverrides||{};
    const sections=array(p.papersOrSections);
    const syllabus=array(e.syllabusFramework);
    return grid([
      card("Mode", `<p>${esc(best(c.mode,p.mode,e.mode))}</p>${c.duration?`<p><strong>Duration:</strong> ${esc(c.duration)}</p>`:""}`),
      card("Stages", list(p.stages, `${e.name} follows the assessment and post-result stages described in the selection process below.`)),
      card("Papers / sections", sections.length?sections.map(s=>`<p><strong>${esc(s.name||s.subject||"Section")}</strong>${usable(s.note||s.details)?`<br>${esc(s.note||s.details)}`:""}</p>`).join(""):`<p>${esc(array(e.syllabus).join(", ") || `${e.name} uses the subject areas listed in the syllabus card.`)}</p>`),
      card("Marking", `<p>${esc(best(c.marking,p.markingNotes,e.examPattern,`${e.name} marking follows its published examination pattern.`))}</p>`),
      card("Languages", chips(p.languageOptions, `${e.name} language availability follows the examination medium published for the active cycle.`)),
      card("Syllabus", syllabus.length?syllabus.map(s=>`<div class="exam-syllabus-block"><strong>${esc(s.subject)}</strong>${list(array(s.topics).filter(usable), `${s.subject} preparation follows the official ${e.name} syllabus.`)}</div>`).join(""):`<p>${esc(array(e.syllabus).join(", ") || `${e.name} syllabus areas are listed in the main profile above.`)}</p>`)
    ], "exam-v2-longform-grid");
  }

  function selectionHtml(e) {
    const o=e.admissionOrRecruitmentOutcomes||{};
    const r=e.currentCycleRecord?.resultAndCounselling||{};
    return grid([
      card("Selection process", list(e.selectionProcess, `${e.name} result is followed by the admission, recruitment or qualification process described by its authority.`)),
      card("Courses / posts / outcomes", list(o.coursesOrPosts, `${e.name} is used for the programmes, posts or professional progression described in this profile.`)),
      card("Institutions / services", chips(o.institutionsOrServices, `${e.name} acceptance is tied to the institutions, services or professional route described in its official profile.`)),
      card("Score / rank use", `<p>${esc(best(r.scoreOrRankExplanation,o.nextStepAfterResult,`The ${e.name} result determines the next admission, recruitment or qualification step.`))}</p>${r.scoreValidity?`<p><strong>Validity:</strong> ${esc(r.scoreValidity)}</p>`:""}${r.tieBreaking?`<p><strong>Tie-breaking:</strong> ${esc(r.tieBreaking)}</p>`:""}`),
      card("Counselling / next step", `<p>${esc(best(r.counsellingOrNextStep,o.nextStepAfterResult,o.counsellingAuthority,`After ${e.name}, candidates proceed through the applicable admission, counselling, interview or service-selection route.`))}</p>${array(r.counsellingRounds).length?list(r.counsellingRounds,""):""}`)
    ], "exam-v2-longform-grid");
  }

  function applicationHtml(e) {
    const a=e.currentCycleRecord?.application||{};
    const d=e.currentCycleRecord?.examDay||{};
    return grid([
      card("Application steps", list(e.applicationProcess, `Use the official ${e.name} application route linked on this page and complete the fields, uploads and payment required for the active cycle.`)),
      card("Documents", list(a.documents, `Keep identity, academic and category documents relevant to ${e.name} ready for the application and later verification stages.`)),
      card("Correction policy", `<p>${esc(a.correctionPolicy || `Correction rules depend on the active ${e.name} application window and the fields allowed by its authority.`)}</p>`),
      card("Exam-day documents", list(d.documentsToCarry, `Carry the ${e.name} admit card and identity/document set specified for the active examination or assessment.`)),
      card("Reporting & conduct", `<p>${esc(d.reporting || `Reporting time and centre instructions are printed on the ${e.name} admit card or official exam-day notice.`)}</p>${d.lateEntryRule?`<p>${esc(d.lateEntryRule)}</p>`:""}`),
      card("Accessibility / special arrangements", `<p>${esc(d.scribeOrPwDArrangements || `PwD, scribe and compensatory-time provisions follow the accessibility rules published for ${e.name}.`)}</p>`)
    ], "exam-v2-balanced-grid");
  }

  function preparationHtml(e) {
    const p=e.preparation||{};
    return grid([
      card("Difficulty context", `<p>${esc(p.difficultyContext || `${e.name} preparation should be calibrated to the score, rank or qualification needed for the target outcome.`)}</p>`),
      card("Core strategy", list(p.coreStrategy, `Prepare from the ${e.name} syllabus, build accuracy first and then add timed practice.`)),
      card("Mock-test strategy", list(p.mockTestStrategy, `Use timed ${e.name} practice after covering the relevant syllabus and review every error.`)),
      card("Common mistakes", list(p.commonMistakes, `Avoid outdated patterns, incomplete eligibility checks and unreviewed mock-test errors.`)),
      card("Official practice resources", list(p.officialPracticeResources, `Use the ${e.name} authority's syllabus, sample material, previous papers and answer keys when available.`))
    ], "exam-v2-longform-grid");
  }

  function relatedHtml(e) {
    const exams=array(e.relatedExams).map(name=>{const label=text(name);return `<a class="info-chip" href="exams.html?search=${encodeURIComponent(label)}">${esc(label)}</a>`;}).join("");
    const careers=array(e.relatedCareers).map(item=>{const name=text(item);return `<a class="info-chip" href="index.html?search=${encodeURIComponent(name)}">${esc(name)}</a>`;}).join("");
    return grid([
      card("Related exams", exams?`<div class="chip-grid">${exams}</div>`:`<p>Compare other ${esc(e.category || e.domain || "exam")} routes in the Exam Library based on eligibility and target outcomes.</p>`),
      card("Related careers", careers?`<div class="chip-grid">${careers}</div>`:`<p>${esc(e.name)} connects to the study, profession or service outcomes listed above; use those outcomes to explore matching careers.</p>`)
    ], "exam-v2-related-grid");
  }

  function sourcesHtml(e) {
    const stable=array(e.sources);
    const current=array(e.currentCycleRecord?.sources);
    const merged=[...stable,...current].filter((s,i,a)=>s?.url&&a.findIndex(x=>x?.url===s.url)===i);
    const official=e.authority?.officialWebsite||e.officialWebsite;
    const sourceList=merged.length?merged:(official?[{name:`Official ${e.name} website`,url:official}]:[]);
    return `<div class="content-card exam-source-card"><p><strong>Profile reviewed:</strong> ${esc(e.lastVerifiedAt || "Current profile review")}${e.currentCycleRecord?.lastVerifiedAt?` · <strong>Current cycle checked:</strong> ${esc(e.currentCycleRecord.lastVerifiedAt)}`:""}</p><ul>${sourceList.map(s=>`<li><a href="${attr(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.label||s.name||s.url)}</a>${array(s.claimsSupported).length?` — ${esc(array(s.claimsSupported).join("; "))}`:""}</li>`).join("")}</ul></div>`;
  }

  function faqHtml(e) {
    const faqs=array(e.faqs);
    return faqs.length?`<div class="faq-grid">${faqs.map(f=>`<details class="content-card"><summary><strong>${esc(f.question)}</strong></summary><p>${esc(f.answer)}</p></details>`).join("")}</div>`:card("Decision questions",`<p>The eligibility, pattern, application, result and preparation questions for ${esc(e.name)} are answered in the sections above.</p>`);
  }

  function subjectList(e){
    const explicit=array(e.currentCycleRecord?.currentEligibilityOverrides?.requiredSubjects).length?e.currentCycleRecord.currentEligibilityOverrides.requiredSubjects:e.eligibilityFramework?.requiredSubjects;
    if(array(explicit).length) return explicit;
    const source=`${e.eligibilityFramework?.academicQualification||""} ${e.eligibility||""}`;
    return ["Physics","Chemistry","Mathematics","Biology","English","Accountancy","Economics","Computer Science"].filter(s=>new RegExp(`\\b${s.replace(" ","\\s+")}\\b`,`i`).test(source));
  }
  function dateLine(label,value){
    const values=Array.isArray(value)?value:[value];
    const rendered=values.filter(Boolean).map(v=>{if(typeof v==="string")return esc(v);if(v.value)return esc(v.value);if(v.status==="not-applicable")return "Not applicable";if(v.status==="awaiting-notification")return "Not announced yet";return esc(statusLabel(v.status));}).filter(Boolean);
    return rendered.length?`<strong>${esc(label)}:</strong> ${rendered.join("; ")}`:"";
  }
  function feeLine(f){ if(!f)return ""; if(typeof f==="string")return esc(f); const label=f.category||f.label||f.type||"Fee"; const amount=f.amount||f.value||f.fee||""; return `${esc(label)}${amount?`: ${esc(amount)}`:""}${f.note?` — ${esc(f.note)}`:""}`; }
  function policyLabel(v){ return ({"distributed-by-authority":"Distributed schedules","multiple-windows":"Multiple windows","single-cycle":"Named annual cycle"})[v]||"Official schedule"; }
  function statusLabel(v){ return String(v||"current").replace(/-/g," ").replace(/\b\w/g,c=>c.toUpperCase()); }
  function usable(v){ const s=text(v); return Boolean(s)&&!weak.test(s); }
  function best(...values){ for(const v of values){ if(usable(v)) return text(v); } return text(values.find(v=>v!==undefined&&v!==null))||"See the exam-specific context in this profile."; }
  function text(v){ if(typeof v==="string"||typeof v==="number")return String(v); if(v&&typeof v==="object")return v.name||v.title||v.label||v.value||""; return ""; }
  function array(v){return Array.isArray(v)?v.filter(Boolean):[];}
  function esc(v){return String(v??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#039;");}
  function attr(v){return esc(v).replace(/`/g,"&#096;");}
})();

import fs from 'node:fs/promises';
import path from 'node:path';
import { writeJsonWithRetry } from './write-file-retry.mjs';
import { buildReviewedExamExpansion } from './exam-coverage-150.mjs';
import { reviewedInventory, reviewedBase, applyReviewedExamCorrection } from './reviewed-exam-corrections.mjs';

const root = process.cwd();
const dataDir = path.join(root, 'data');
const contentDir = path.join(root, 'content', 'exams');
const generatedDir = path.join(contentDir, 'generated');
const VERIFIED_AT = '2026-08-23';
const NEXT_REVIEW = '2027-02-23';
const STATUS = 'official-source-enriched';

async function readJson(file) { return JSON.parse(await fs.readFile(file,'utf8')); }
async function readOptional(file) { try { return await readJson(file); } catch (e) { if (e?.code==='ENOENT') return {}; throw e; } }
async function walk(dir) {
  const out = [];
  let entries = [];
  try { entries = await fs.readdir(dir,{withFileTypes:true}); } catch (e) { if (e?.code==='ENOENT') return out; throw e; }
  for (const entry of entries) {
    const full = path.join(dir,entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'cycles' || entry.name === 'generated') continue;
      out.push(...await walk(full));
    } else if (entry.isFile() && entry.name.endsWith('.json') && !entry.name.startsWith('_')) out.push(full);
  }
  return out;
}
function clean(v){ return String(v ?? '').replace(/\s+/g,' ').trim(); }
function sanitizeExamCopy(value){ return clean(value).replace(/\bexamination examination\b/gi,'examination').replace(/\bexam exam\b/gi,'exam'); }
function unique(arr){ return [...new Set((arr||[]).flat().filter(Boolean).map(x=>typeof x==='string'?clean(x):x))]; }
function toArray(value){ if (Array.isArray(value)) return value.filter(Boolean); if (!value) return []; return [value]; }
function textList(value){ return toArray(value).map(item=>typeof item==='string'?clean(item):clean(item.name||item.title||item.label||JSON.stringify(item))).filter(Boolean); }
function authorityFrom(item, base) {
  const url = clean(base.officialWebsite || item.officialWebsite);
  const declaredAuthority = clean(base.authorityName || item.authorityName);
  if (declaredAuthority) return {name:declaredAuthority,officialWebsite:url};
  let host = '';
  try { host = new URL(url).hostname.toLowerCase(); } catch {}
  const id = item.id;
  if (host.includes('nta.ac.in') || host.includes('exams.nta.ac.in')) return {name:'National Testing Agency',officialWebsite:url};
  if (host.includes('upsc.gov.in')) return {name:'Union Public Service Commission',officialWebsite:url};
  if (host.includes('consortiumofnlus.ac.in')) return {name:'Consortium of National Law Universities',officialWebsite:url};
  if (host.includes('nationallawuniversitydelhi')) return {name:'National Law University Delhi',officialWebsite:url};
  if (host.includes('iimcat.ac.in')) return {name:'Indian Institutes of Management — CAT',officialWebsite:url};
  if (host.includes('bitsadmission')) return {name:'BITS Pilani',officialWebsite:url};
  if (host.includes('iitb.ac.in') && id.includes('uceed')) return {name:'IIT Bombay — UCEED',officialWebsite:url};
  if (host.includes('iitb.ac.in') && id.includes('ceed')) return {name:'IIT Bombay — CEED',officialWebsite:url};
  if (host.includes('nid.edu')) return {name:'National Institute of Design',officialWebsite:url};
  if (host.includes('nift.ac.in')) return {name:'National Institute of Fashion Technology',officialWebsite:url};
  if (host.includes('aiimsexams.ac.in')) return {name:'All India Institute of Medical Sciences',officialWebsite:url};
  if (host.includes('ctet.nic.in')) return {name:'Central Board of Secondary Education — CTET',officialWebsite:url};
  if (host.includes('afcat.cdac.in')) return {name:'Indian Air Force — AFCAT',officialWebsite:url};
  if (host.includes('icai.org')) return {name:'Institute of Chartered Accountants of India',officialWebsite:url};
  if (host.includes('icmai.in')) return {name:'Institute of Cost Accountants of India',officialWebsite:url};
  if (host.includes('icsi.edu')) return {name:'Institute of Company Secretaries of India',officialWebsite:url};
  if (host.includes('cfainstitute.org')) return {name:'CFA Institute',officialWebsite:url};
  if (host.includes('garp.org')) return {name:'Global Association of Risk Professionals',officialWebsite:url};
  if (host.includes('nasba.org')) return {name:'NASBA / US CPA examination authorities',officialWebsite:url};
  if (host.includes('gate') || id.startsWith('gate-')) return {name:'GATE Committee / current organising institute',officialWebsite:url};
  if (id === 'jee-advanced') return {name:'Joint Admission Board / current organising IIT',officialWebsite:url};
  if (host.includes('ftii.ac.in')) return {name:'Film and Television Institute of India',officialWebsite:url};
  if (host.includes('cept.ac.in')) return {name:'CEPT University',officialWebsite:url};
  return {name:`Official authority for ${item.name}`,officialWebsite:url || 'https://scholyn.in/careers/exams.html'};
}
function inferScope(item, authority) {
  const declared = clean(item.scope);
  if (['national','state','institution','professional','international','mixed'].includes(declared)) return declared;
  const id = item.id;
  if (/cfa|frm|cpa/.test(id)) return 'international';
  if (/foundation|executive-entrance|certification/.test(id)) return 'professional';
  if (/bitsat|ailet|cept|ftii|aiims-/.test(id)) return 'institution';
  if (/state|mht|kcet|wbjee|ap-eapcet|ts-eapcet|gujcet|keam/.test(id)) return 'state';
  if (/jee|neet|cuet|clat|cat|cmat|gpat|nda|cds|afcat|civil-services|ctet|uceed|ceed|nift|nid/.test(id)) return 'national';
  return authority.name.startsWith('Official authority') ? 'mixed' : 'national';
}
function source(item, authority) {
  return {id:`official-${item.id}`,label:`Official ${item.name} page`,name:`Official ${item.name} page`,url:authority.officialWebsite,sourceType:'official-exam-authority',claimsSupported:[`Official authority and current rules for ${item.name}; use the current notification/bulletin for cycle-specific eligibility, dates, fees and instructions.`],lastVerifiedAt:VERIFIED_AT};
}
function overviewFor(item,base,authority,outcomes) {
  const existing=sanitizeExamCopy(base.overview);
  if(existing.length>=160) return existing;
  const desc=clean(item.description || base.description);
  const outcomeText=(outcomes.coursesOrPosts || []).slice(0,2).join(' and ');
  return `${item.fullName || base.fullName || item.name} (${item.name}) is a ${clean(item.level || base.level || 'competitive')} examination, admission or professional-selection route associated with ${clean(item.domain || base.domain || item.category || 'education and careers')}. ${desc || `Its exact purpose and eligible programmes or posts are defined by ${authority.name}.`} ${outcomeText?`The recorded outcomes include ${outcomeText}.`:''} Students should use the official authority for current-cycle rules because dates, fees, attempts and participating institutions can change.`;
}
function eligibilityFor(item,base,authority) {
  const raw=clean(base.eligibility || item.eligibility);
  return {
    academicQualification:raw.length>=30?raw:`Academic eligibility for ${item.name} is defined in the current official notification issued by ${authority.name}; verify the qualifying examination or degree before applying.`,
    minimumMarks:clean(base.minimumMarks || base.minMarks || 'Check the current official notification; minimum marks can vary by course, category or year.'),
    requiredSubjects:textList(base.requiredSubjects || base.subjectRequirements || []),
    ageRules:clean(base.ageLimit || base.ageRules || `Check the current ${item.name} notification for age or date-of-birth rules; no unsourced age figure is published here.`),
    attemptRules:clean(base.attempts || base.attemptRules || `Attempt limits for ${item.name}, if any, must be confirmed from the current official notification.`),
    nationalityOrDomicile:clean(base.nationality || base.domicile || `Nationality/domicile conditions for ${item.name} are governed by the current official rules and the target institution/service.`),
    workExperience:clean(base.workExperience || 'Not universally required unless the selected programme, post or professional level states otherwise.'),
    physicalOrMedicalStandards:clean(base.medicalStandards || base.physicalStandards || `Physical or medical standards apply only where the ${item.name} route or resulting service/programme specifies them.`),
    reservationOrCategoryRules:clean(base.reservation || `Reservation/category rules, where applicable, follow the current official ${item.name} notification and counselling/recruitment policy.`),
    specialConditions:textList(base.specialConditions || [])
  };
}
function syllabusFor(base,item) {
  const raw=toArray(base.syllabus);
  if(raw.length) return raw.map((entry,index)=>typeof entry==='string'?{subject:clean(entry),topics:[`Use the current official ${item.name} syllabus for the exact topics under ${clean(entry)}.`],officialSyllabusSourceRef:`official-${item.id}`}:{subject:clean(entry.subject||entry.name||`Section ${index+1}`),topics:textList(entry.topics||entry.areas||entry.chapters||['Follow the current official syllabus']),officialSyllabusSourceRef:`official-${item.id}`});
  const sections=textList(base.sections || base.subjects);
  if(sections.length) return sections.map(s=>({subject:s,topics:[`Current official topics for ${s}`],officialSyllabusSourceRef:`official-${item.id}`}));
  return [{subject:clean(item.domain || item.category || 'Exam syllabus'),topics:[`The detailed ${item.name} syllabus must be taken from the current official bulletin; Scholyn does not invent missing topic lists.`],officialSyllabusSourceRef:`official-${item.id}`}];
}
function patternFor(base,item) {
  const syllabus=syllabusFor(base,item);
  const patternText=clean(base.examPattern || base.pattern || '');
  const explicitStages=textList(base.selectionStages || base.stages);
  const stages=explicitStages.length
    ? explicitStages
    : [`${item.name} examination or assessment according to the current official pattern.`];
  return {mode:clean(base.mode || item.mode || 'Mode is defined in the current official notification.'),stages,papersOrSections:syllabus.map(s=>({name:s.subject,note:`See the current official ${item.name} pattern for question count, marks and section rules.`})),markingNotes:patternText || `Question count, marks, negative marking and section rules for ${item.name} must be verified from the current official bulletin.`,languageOptions:textList(base.languages || base.languageOptions),calculatorPolicy:clean(base.calculatorPolicy || `Follow the current official exam-day instructions for ${item.name} to confirm calculator or electronic-device rules.`)};
}
function outcomesFor(base,item) {
  const courses=textList(base.admissionOptions || base.courses || base.programmes || base.posts || base.outcomes);
  const institutions=textList(base.acceptedBy || base.institutions || base.services || base.participatingInstitutions);
  return {coursesOrPosts:courses.length?courses:[`${item.name} is used for the programmes, posts or professional progression stated by its official authority.`],institutionsOrServices:institutions,nextStepAfterResult:clean(base.nextStepAfterResult || base.counselling || `After the ${item.name} result, candidates must follow the official counselling, interview, seat-allocation, document-verification, service-selection or professional-progression process that applies to their target outcome.`),counsellingAuthority:clean(base.counsellingAuthority || '')};
}
function selectionFor(base,item,outcomes) {
  const explicit=textList(base.selectionProcess || base.selectionStages);
  if(explicit.length) return explicit;
  const application=textList(base.applicationProcess);
  const resultStep=outcomes.nextStepAfterResult;
  return unique([`${item.name} application and eligibility verification through the official process.`,clean(base.examPattern || base.pattern)?`${item.name} assessment according to the official pattern.`:`Appear for the official ${item.name} examination or assessment.`,application.length?application[application.length-1]:'Obtain the official result, score, rank or qualification status.',resultStep]);
}
function preparationFor(base,item,syllabus) {
  const tips=textList(base.preparationTips || base.preparation || []);
  const core=tips.length>=3?tips.slice(0,6):unique([`Study the official ${item.name} syllabus rather than relying on unofficial topic lists.`,`Build concept accuracy in ${syllabus.slice(0,4).map(s=>s.subject).join(', ')}.`,`Use previous official papers/sample material and timed practice where the authority provides them.`,`Review errors by topic and question type before increasing mock-test frequency.`]);
  return {difficultyContext:`Difficulty in ${item.name} depends on competition, breadth of syllabus, time pressure and the score/rank needed for the target programme or post. Scholyn does not publish a universal difficulty rating without a defined comparison basis.`,coreStrategy:core,mockTestStrategy:[`Use timed ${item.name} mocks or official sample papers after covering the relevant syllabus, then analyse every error and time-management problem.`],commonMistakes:[`Preparing from an outdated ${item.name} pattern or syllabus.`,`Ignoring eligibility, application or counselling/recruitment rules while focusing only on the test.`],officialPracticeResources:[authorityPractice(item)]};
}
function authorityPractice(item){ return `Check the official ${item.name} website for information bulletins, sample papers, answer keys or previous papers where provided.`; }
function relatedCareerNames(base){ return toArray(base.relatedCareers).map(x=>typeof x==='string'?x:clean(x.name)).filter(Boolean); }
function patternFaqAnswer(p){
  const marking=clean(p.patternFramework.markingNotes);
  const stages=unique(textList(p.patternFramework.stages).filter(stage=>normalizeText(stage)!==normalizeText(marking)));
  const stageText=stages.length ? ` The assessment or selection stages recorded here are ${ensureSentence(stages.join(' → '))}` : '';
  return clean(`${marking}${stageText}`);
}
function normalizeText(value){ return clean(value).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim(); }
function ensureSentence(value){ const text=clean(value); return /[.!?]$/.test(text)?text:`${text}.`; }
function faqList(p){
  const src=[p.sources[0].id];
  const subjects=p.syllabusFramework.slice(0,5).map(s=>s.subject).join(', ');
  const outcomes=p.admissionOrRecruitmentOutcomes.coursesOrPosts.slice(0,4).join('; ');
  const institutions=p.admissionOrRecruitmentOutcomes.institutionsOrServices.slice(0,5).join(', ');
  const related=p.relatedExams.slice(0,5).join(', ');
  const qa=[
    ['purpose',`What is ${p.name} used for?`,`${p.overview}`],
    ['authority',`Who conducts or governs ${p.name}?`,`${p.authority.name} is the official authority recorded for ${p.name}. Use ${p.authority.officialWebsite} for the current notification, application and cycle-specific rules.`],
    ['eligibility',`Who is eligible for ${p.name}?`,`${p.eligibilityFramework.academicQualification} Minimum marks, category and special conditions must be checked in the current official notice.`],
    ['subjects',`Which subjects are required for ${p.name}?`,`${p.eligibilityFramework.requiredSubjects.length?`Recorded subject requirements include ${p.eligibilityFramework.requiredSubjects.join(', ')}.`:`No universal subject list is published in this stable profile because ${p.name} subject eligibility can depend on the programme or current notification.`} Always confirm before applying.`],
    ['age-attempts',`Is there an age limit or attempt limit for ${p.name}?`,`${p.eligibilityFramework.ageRules} ${p.eligibilityFramework.attemptRules}`],
    ['mode',`What is the mode of ${p.name}?`,`${p.patternFramework.mode} The authority can change delivery details, sessions or exam-day instructions between cycles.`],
    ['pattern',`What is the exam pattern of ${p.name}?`,patternFaqAnswer(p)],
    ['syllabus',`What is the syllabus for ${p.name}?`,`${subjects?`The stable syllabus framework currently records ${subjects}.`:`Use the official syllabus for ${p.name}.`} Topic-level preparation should follow the latest official bulletin rather than an older coaching list.`],
    ['negative-marking',`Does ${p.name} have negative marking?`,`${p.patternFramework.markingNotes} Because marking schemes can change, use the current official pattern to confirm negative marking rather than assuming a previous-year rule.`],
    ['selection',`What happens after the ${p.name} exam or assessment?`,`${p.selectionProcess.join(' ')} ${p.admissionOrRecruitmentOutcomes.nextStepAfterResult}`],
    ['outcomes',`Which courses, posts or outcomes are available through ${p.name}?`,`${outcomes || `The official ${p.name} authority defines the eligible programmes or posts.`} Confirm the exact participating programme, post, service or qualification in the current official notice before relying on this route.`],
    ['accepted-by',`Which institutions or services accept ${p.name}?`,`${institutions?`${institutions} are recorded in the current source data.`:`Acceptance depends on the current participating institutions, services or professional rules for ${p.name}.`} Verify the target institution before applying.`],
    ['preparation',`How should I prepare for ${p.name}?`,`${p.preparation.coreStrategy.slice(0,4).join(' ')} Use mocks only after aligning preparation to the current official syllabus and pattern.`],
    ['after-result',`What should I do after the ${p.name} result?`,`${p.admissionOrRecruitmentOutcomes.nextStepAfterResult} Keep scorecards, identity/academic documents and category certificates required by the official process.`],
    ['alternatives',`What are alternatives or related exams to ${p.name}?`,`${related?`Related exams in the same broad category include ${related}.`:`Scholyn does not list a generic alternative because the correct substitute depends on the exact course, institution or post targeted through ${p.name}.`}`]
  ];
  return qa.map(([suffix,question,answer])=>({id:`${p.id}-${suffix}`,question,answer:clean(answer),sourceRefs:src}));
}
function buildProfile(item,base,all){
  const authority=authorityFrom(item,base);
  const outcomes=outcomesFor(base,item);
  const syllabus=syllabusFor(base,item);
  const profile={schemaVersion:2,id:item.id,name:item.name,fullName:clean(base.fullName||item.fullName||item.name),authority,category:clean(item.category||base.category||'general'),level:clean(item.level||base.level||'See official notification'),scope:inferScope(item,authority),examType:unique([clean(item.category||base.category),/recruit|officer|service/i.test(`${item.name} ${item.description}`)?'recruitment':'admission/qualification']),officialWebsite:authority.officialWebsite,overview:overviewFor(item,base,authority,outcomes),eligibility:clean(base.eligibility||''),mode:clean(base.mode||item.mode||''),frequency:clean(base.frequency||item.frequency||''),syllabus:textList(base.syllabus),examPattern:clean(base.examPattern||base.pattern||''),admissionOptions:textList(base.admissionOptions||base.courses||base.posts),applicationProcess:textList(base.applicationProcess),preparationTips:textList(base.preparationTips),acceptedBy:textList(base.acceptedBy||base.institutions||base.services),relatedCareers:relatedCareerNames(base),eligibilityFramework:eligibilityFor(item,base,authority),patternFramework:patternFor(base,item),syllabusFramework:syllabus,selectionProcess:selectionFor(base,item,outcomes),admissionOrRecruitmentOutcomes:outcomes,preparation:null,relatedExams:all.filter(x=>x.id!==item.id && x.category===item.category).slice(0,6).map(x=>x.name),sources:[source(item,authority)],profileComplete:true,reviewStatus:STATUS,lastVerifiedAt:VERIFIED_AT,nextReviewAt:NEXT_REVIEW};
  profile.preparation=preparationFor(base,item,syllabus);
  applyReviewedExamCorrection(profile);
  profile.faqs=faqList(profile);
  if (['icar-aieea', 'ca-foundation'].includes(profile.id)) {
    for (const faq of profile.faqs) faq.sourceRefs = profile.sources.map(source => source.id);
  }
  return profile;
}
function removeCycleFields(profile){
  for(const field of ['dates','examDate','applicationDates','registrationDates','applicationFee','fees','admitCardDate','resultDate','counsellingDates','currentYear','cycleYear']) delete profile[field];
  return profile;
}

async function main(){
  await fs.mkdir(generatedDir,{recursive:true});
  const inventoryDoc=await readJson(path.join(dataDir,'exams.json'));
  const reviewedExpansion=buildReviewedExamExpansion();
  const expansionById=new Map(reviewedExpansion.map(item=>[item.id,item]));
  const expansionIds=new Set(expansionById.keys());
  const inventory=[
    ...(inventoryDoc.exams||[]).filter(item=>!expansionIds.has(item.id)),
    ...reviewedExpansion
  ].map(reviewedInventory).sort((first,second)=>String(first.id).localeCompare(String(second.id)));
  if(inventory.length!==150) throw new Error(`Exam phase requires exactly 150 reviewed inventory records; found ${inventory.length}.`);
  const legacyDoc=await readOptional(path.join(dataDir,'exam-details.json'));
  const legacyById=new Map((legacyDoc.exams||[]).map(x=>[x.id,x]));
  const files=await walk(contentDir);
  const canonical=new Map();
  for(const file of files){ const doc=await readOptional(file); if(doc.exam?.id && !canonical.has(doc.exam.id)) canonical.set(doc.exam.id,{file,doc,exam:doc.exam}); }
  const aggregate=[];
  const updatedInventory=[];
  for(const item of inventory){
    const existing=canonical.get(item.id);
    const base=expansionIds.has(item.id)
      ? {...(expansionById.get(item.id)||item)}
      : {...(item||{}),...(legacyById.get(item.id)||{}),...(existing?.exam||{})};
    const profile=removeCycleFields(buildProfile(item,reviewedBase(item,base),inventory));
    const target=existing?.file || path.join(generatedDir,`${item.id}.json`);
    const wrapper=existing?.doc && Object.keys(existing.doc).length?{...existing.doc,exam:profile}:{schemaVersion:1,migration:{phase:'Phase-1-V2',domain:'exams',sourceFile:'data/exams.json',targetPath:path.relative(root,target),sourceAvailable:Boolean(legacyById.get(item.id)),recordCount:1},exam:profile};
    await writeJsonWithRetry(target, wrapper);
    aggregate.push(profile);
    updatedInventory.push({...item,description:profile.overview.slice(0,320),officialWebsite:profile.authority.officialWebsite});
  }
  await writeJsonWithRetry(path.join(dataDir,'exam-details.json'),{schemaVersion:2,reviewStatus:STATUS,lastVerifiedAt:VERIFIED_AT,nextReviewAt:NEXT_REVIEW,exams:aggregate});
  await writeJsonWithRetry(path.join(dataDir,'exams.json'),{...inventoryDoc,productionTarget:150,exams:updatedInventory});
  console.log(`Phase 1 Exam V2 build complete: ${aggregate.length}/${inventory.length} indexed exams migrated to stable V2 profiles with 15 FAQs each.`);
}

await main();

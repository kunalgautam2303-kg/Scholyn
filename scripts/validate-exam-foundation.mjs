import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const root = path.resolve(process.cwd());
const requireAllV2 = process.argv.includes('--require-all-v2');
const EXPECTED_PRODUCTION_TARGET = 150;
const cycleOnlyKeys = new Set(['dates','examDate','applicationDates','registrationDates','applicationFee','fees','admitCardDate','resultDate','counsellingDates','currentYear','cycleYear']);

function fail(message) { throw new Error(`[exam-foundation] ${message}`); }
async function readJson(file) { return JSON.parse(await fs.readFile(file, 'utf8')); }
async function walkJson(dir) {
  const output=[];
  for(const entry of await fs.readdir(dir,{withFileTypes:true})){
    if(entry.name==='cycles') continue;
    const full=path.join(dir,entry.name);
    if(entry.isDirectory()) output.push(...await walkJson(full));
    else if(entry.isFile()&&entry.name.endsWith('.json')&&!entry.name.startsWith('_')) output.push(full);
  }
  return output;
}
function clean(value){return String(value||'').replace(/\s+/g,' ').trim();}
function normalize(value){return clean(value).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();}
function requireText(value,min,context,label){if(clean(value).length<min)fail(`${context}: ${label} is missing/too short.`);}
function requireArray(value,min,context,label){if(!Array.isArray(value)||value.length<min)fail(`${context}: ${label} requires at least ${min} item(s).`);}
function validateSource(source,context){requireText(source?.url,10,context,'source URL');requireText(source?.label||source?.name,3,context,'source label');const claims=Array.isArray(source?.claimsSupported)?source.claimsSupported.join(' '):String(source?.claimsSupported||'');requireText(claims,25,context,'source claimsSupported');}
function validateV2(exam,context){
  if(exam.schemaVersion!==2)return;
  for(const field of ['authority','eligibilityFramework','patternFramework','syllabusFramework','selectionProcess','admissionOrRecruitmentOutcomes','preparation','relatedCareers','relatedExams','faqs','sources'])if(exam[field]==null)fail(`${context}: Exam Profile V2 missing ${field}.`);
  requireText(exam.overview,160,context,'overview');
  requireText(exam.authority?.name,3,context,'authority.name');
  requireText(exam.authority?.officialWebsite,10,context,'authority.officialWebsite');
  requireText(exam.eligibilityFramework?.academicQualification,30,context,'eligibilityFramework.academicQualification');
  requireText(exam.eligibilityFramework?.attemptRules,15,context,'eligibilityFramework.attemptRules');
  requireText(exam.eligibilityFramework?.nationalityOrDomicile,15,context,'eligibilityFramework.nationalityOrDomicile');
  requireArray(exam.patternFramework?.stages,1,context,'patternFramework.stages');
  requireArray(exam.patternFramework?.papersOrSections,1,context,'patternFramework.papersOrSections');
  requireText(exam.patternFramework?.markingNotes,25,context,'patternFramework.markingNotes');
  requireArray(exam.syllabusFramework,1,context,'syllabusFramework');
  for(const section of exam.syllabusFramework){requireText(section?.subject,2,context,'syllabus subject');requireArray(section?.topics,1,context,`syllabus topics for ${section?.subject||'section'}`);}
  requireArray(exam.selectionProcess,1,context,'selectionProcess');
  requireArray(exam.admissionOrRecruitmentOutcomes?.coursesOrPosts,1,context,'admissionOrRecruitmentOutcomes.coursesOrPosts');
  requireText(exam.admissionOrRecruitmentOutcomes?.nextStepAfterResult,30,context,'admissionOrRecruitmentOutcomes.nextStepAfterResult');
  requireText(exam.preparation?.difficultyContext,50,context,'preparation.difficultyContext');
  requireArray(exam.preparation?.coreStrategy,3,context,'preparation.coreStrategy');
  requireArray(exam.preparation?.mockTestStrategy,1,context,'preparation.mockTestStrategy');
  requireArray(exam.preparation?.commonMistakes,2,context,'preparation.commonMistakes');
  requireArray(exam.faqs,15,context,'exam-specific FAQs');
  const questions=new Set(); const answers=new Set();
  for(const faq of exam.faqs){requireText(faq?.question,12,context,'FAQ question');requireText(faq?.answer,50,context,`FAQ answer ${faq?.id||''}`);const q=normalize(faq.question),a=normalize(faq.answer);if(questions.has(q))fail(`${context}: duplicate FAQ question.`);if(answers.has(a))fail(`${context}: duplicate FAQ answer.`);questions.add(q);answers.add(a);}
  requireArray(exam.sources,1,context,'sources');
  exam.sources.forEach(source=>validateSource(source,context));
  if(!exam.lastVerifiedAt||!exam.nextReviewAt)fail(`${context}: Exam Profile V2 requires review dates.`);
  for(const key of cycleOnlyKeys)if(Object.prototype.hasOwnProperty.call(exam,key))fail(`${context}: cycle-specific field ${key} must live in an Exam Cycle record, not the stable profile.`);
}

const inventoryData=await readJson(path.join(root,'data','exams.json'));
const inventory=inventoryData.exams||[];
if(requireAllV2){
  if(Number(inventoryData.productionTarget||0)!==EXPECTED_PRODUCTION_TARGET) fail(`Exam production target must be ${EXPECTED_PRODUCTION_TARGET}; found ${inventoryData.productionTarget||0}.`);
  if(inventory.length!==EXPECTED_PRODUCTION_TARGET) fail(`Exam Library must contain exactly ${EXPECTED_PRODUCTION_TARGET} reviewed profiles; found ${inventory.length}.`);
}
const files=await walkJson(path.join(root,'content','exams'));
const canonical=new Map(),duplicates=new Set();
for(const file of files){const data=await readJson(file);const exam=data.exam;if(!exam?.id)continue;if(canonical.has(exam.id))duplicates.add(exam.id);else canonical.set(exam.id,{exam,file:path.relative(root,file)});}
if(duplicates.size)fail(`duplicate canonical exam IDs: ${[...duplicates].sort().join(', ')}`);
const inventoryIds=new Set(inventory.map(item=>item.id));
const extraCanonical=[...canonical.keys()].filter(id=>!inventoryIds.has(id));
if(requireAllV2&&extraCanonical.length)fail(`canonical exam records exist outside the current inventory: ${extraCanonical.slice(0,20).join(', ')}`);

const v2=[],missing=[];
for(const item of inventory){const record=canonical.get(item.id);if(!record){missing.push(item.id);continue;}validateV2(record.exam,`${record.file}/${item.id}`);if(record.exam.schemaVersion===2)v2.push(item.id);}
const genericPatterns=[/entrance pathway used for admission into/i,/commerce, finance or professional certification pathway used for/i,/general entrance pathway used by universities or institutes/i,/education entrance or eligibility pathway used for/i,/media and communication entrance pathway used for/i];
const genericInventoryDescriptions=inventory.filter(item=>genericPatterns.some(pattern=>pattern.test(String(item.description||''))));
const duplicateDescriptions=[];const seenDescriptions=new Map();
for(const item of inventory){const fp=normalize(item.description);if(fp.length<60)continue;const prev=seenDescriptions.get(fp);if(prev&&prev!==item.id)duplicateDescriptions.push([prev,item.id]);else seenDescriptions.set(fp,item.id);}
if(requireAllV2){
  const remaining=inventory.filter(item=>!v2.includes(item.id)).map(item=>item.id);
  if(missing.length||v2.length!==inventory.length)fail(`full Exam Profile V2 gate is not satisfied: ${remaining.length} exam(s) remain. Sample: ${remaining.slice(0,20).join(', ')}`);
  if(genericInventoryDescriptions.length)fail(`legacy generic browse descriptions remain for ${genericInventoryDescriptions.length} exam(s): ${genericInventoryDescriptions.slice(0,20).map(x=>x.id).join(', ')}`);
  if(duplicateDescriptions.length)fail(`duplicate exam browse descriptions remain: ${duplicateDescriptions.slice(0,10).map(x=>x.join(' vs ')).join(', ')}`);
}
console.log(`Exam foundation audit: ${inventory.length} indexed exams; ${canonical.size} canonical content records discovered.`);
console.log(`Exam Profile V2 records: ${v2.length}/${inventory.length}. Missing canonical records: ${missing.length}.`);
console.log(`Legacy generic browse descriptions still requiring enrichment: ${genericInventoryDescriptions.length}.`);
console.log(`Duplicate browse descriptions: ${duplicateDescriptions.length}.`);
console.log('Exam foundation validation passed. Stable and annual-cycle contracts are enforced.');
if(!requireAllV2)console.log('Full Exam Profile V2 completion is intentionally not asserted yet; use --require-all-v2 for the final Phase 1 publication gate.');

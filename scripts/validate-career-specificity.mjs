import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const root = path.resolve(process.cwd());
const dataDir = path.join(root, 'data');
const requireAllV2 = process.argv.includes('--require-all-v2');

const trustedStatuses = new Set(['approved', 'verified', 'published', 'final', 'official-source-enriched']);
const authoritativeTypes = new Set([
  'official', 'government', 'regulator', 'professional-body', 'official-institute',
  'official-university', 'occupational-authority', 'official-exam-authority',
  'official-counselling-authority', 'official-notification', 'official-information-bulletin'
]);

const expectedDomainIds = new Set([
  'actuarial-sciences',
  'allied-medicine',
  'animation-graphics',
  'applied-arts',
  'architecture',
  'aviation',
  'cabin-crew',
  'civil-services',
  'commerce-accounts',
  'computer-application-it',
  'culinary-arts',
  'data-science-artificial-intelligence',
  'defense',
  'design',
  'distribution-logistics',
  'economics',
  'education-training',
  'engineering',
  'entrepreneurship',
  'ethical-hacking',
  'film-making',
  'finance-banking',
  'food-agriculture',
  'geography',
  'hotel-management',
  'international-relations',
  'language',
  'law',
  'life-science-environment',
  'management',
  'marketing-advertising',
  'maths-statistics',
  'media',
  'medicine',
  'performing-arts',
  'psychology',
  'pure-sciences-research',
  'sports',
  'vocational-skills'
]);

const retiredGenericPhrases = [
  'is a professional pathway in',
  'focused on practical skills problem solving and career growth',
  'a structured career path multiple job options',
  'private companies startups consulting firms government bodies',
  'leading central universities',
  'scope for specialization',
  'offers many opportunities in the future',
  'students can build a successful career in this field'
];

const narrativeRules = {
  overview: { min: 120, nearDuplicate: 0.72, hardDuplicate: 0.84, distinctTokens: 3 },
  whyChoose: { min: 55, nearDuplicate: 0.82, hardDuplicate: 0.94, distinctTokens: 3 },
  educationPath: { min: 30, nearDuplicate: 0.88, hardDuplicate: 0.98, distinctTokens: 2 },
  workEnvironment: { min: 45, nearDuplicate: 0.88, hardDuplicate: 0.98, distinctTokens: 2 },
  futureScope: { min: 55, nearDuplicate: 0.84, hardDuplicate: 0.96, distinctTokens: 3 },
  aiImpact: { min: 55, nearDuplicate: 0.84, hardDuplicate: 0.96, distinctTokens: 3 }
};

const arrayRules = {
  dailyWork: { min: 3, nearDuplicate: 0.80, hardDuplicate: 0.92, distinctTokens: 3 },
  skills: { min: 4, nearDuplicate: 0.84, hardDuplicate: 0.96, distinctTokens: 2 },
  employerTypes: { min: 2, nearDuplicate: 0.90, hardDuplicate: 0.99, distinctTokens: 1 },
  careerOpportunities: { min: 2, nearDuplicate: 0.90, hardDuplicate: 0.99, distinctTokens: 1 }
};

function fail(message) { throw new Error(`[career-specificity] ${message}`); }
async function readJson(file) { return JSON.parse(await fs.readFile(file, 'utf8')); }
async function readOptionalJson(file) { try { return await readJson(file); } catch (error) { if(error?.code==='ENOENT')return null; throw error; } }
function normalize(value){return String(value||'').toLowerCase().replace(/https?:\/\/\S+/g,' ').replace(/[^a-z0-9]+/g,' ').replace(/\s+/g,' ').trim();}
function tokenSet(value){
  const stop=new Set(['career','students','student','work','working','role','roles','skills','field','including','through','with','from','into','their','they','that','this','these','those','where','while','which','such','other','more','also','specific','professional']);
  return new Set(normalize(value).split(' ').filter(token=>token.length>3&&!stop.has(token)));
}
function jaccard(a,b){const first=tokenSet(a),second=tokenSet(b);if(!first.size||!second.size)return 0;let intersection=0;for(const token of first)if(second.has(token))intersection++;const union=first.size+second.size-intersection;return union?intersection/union:0;}
function differenceCount(a,b){const first=tokenSet(a),second=tokenSet(b);let count=0;for(const token of first)if(!second.has(token))count++;return count;}
function focusText(career){return String(career?.focus||career?.summary?.oneLine||career?.summary?.overview||career?.overview||'');}
function hasDistinctSemanticFocus(firstCareer,secondCareer){
  const first=focusText(firstCareer),second=focusText(secondCareer);
  if(!first||!second)return false;
  const score=jaccard(first,second);
  return score<0.68&&differenceCount(first,second)>=2&&differenceCount(second,first)>=2;
}
function borderlineSimilarityIsSupported(firstProfile,secondProfile,field,rule,firstValue,secondValue,score){
  if(score>=rule.hardDuplicate)return false;
  if(!hasDistinctSemanticFocus(firstProfile.career,secondProfile.career))return false;
  const required=rule.distinctTokens||2;
  return differenceCount(firstValue,secondValue)>=required&&differenceCount(secondValue,firstValue)>=required;
}
function sourceIsAuthoritative(source){
  if(!source?.url)return false;
  if(authoritativeTypes.has(String(source.sourceType||'').toLowerCase()))return true;
  try{const host=new URL(source.url).hostname.toLowerCase();return host.endsWith('.gov.in')||host.endsWith('.nic.in')||host.endsWith('.gov')||host.endsWith('.edu')||host.endsWith('.ac.in');}catch{return false;}
}
function getArray(career,field){if(field==='employerTypes')return career.employerTypes||career.recruiters||[];if(field==='careerOpportunities')return career.careerOpportunities||career.progressionRoles||[];return career[field]||[];}
function combinedCareerText(career){return[career.overview,career.whyChoose,career.eligibility,career.educationPath,career.workEnvironment,career.futureScope,career.aiImpact,...(career.dailyWork||[]),...(career.skills||[]),...(career.employerTypes||career.recruiters||[]),...(career.careerOpportunities||career.progressionRoles||[])].filter(Boolean).join(' ');}
function validateSources(career,context){
  if(!Array.isArray(career.sources)||!career.sources.length)fail(`${context}: a completed profile must contain sources.`);
  if(!career.sources.some(sourceIsAuthoritative))fail(`${context}: a completed profile needs at least one authoritative source.`);
  for(const source of career.sources){
    if(!source?.url||!(source?.label||source?.name))fail(`${context}: every source needs label/name and URL.`);
    const claims=Array.isArray(source.claimsSupported)?source.claimsSupported.join(' '):String(source.claimsSupported||source.scope||'');
    if(claims.trim().length<20)fail(`${context}: source ${source.label||source.name} does not explain which career-specific claims it supports.`);
  }
}
function validateCurrentCompleteProfile(career,context){
  if(career.profileComplete!==true)return;
  if(!trustedStatuses.has(String(career.reviewStatus||'').toLowerCase()))fail(`${context}: profileComplete=true requires a trusted reviewStatus.`);
  if(!career.lastVerifiedAt||!career.nextReviewAt)fail(`${context}: completed profiles require lastVerifiedAt and nextReviewAt.`);
  for(const [field,rule] of Object.entries(narrativeRules)){const value=String(career[field]||'').trim();if(value.length<rule.min)fail(`${context}: ${field} is too short to demonstrate career-specific detail.`);}
  for(const [field,rule] of Object.entries(arrayRules)){const values=getArray(career,field);if(!Array.isArray(values)||values.length<rule.min)fail(`${context}: ${field} needs at least ${rule.min} career-specific entries.`);}
  validateSources(career,context);
  const text=normalize(combinedCareerText(career));for(const phrase of retiredGenericPhrases)if(text.includes(normalize(phrase)))fail(`${context}: contains retired generic language: "${phrase}".`);
  if(career.salary&&!career.salary.sourceUrl&&!Array.isArray(career.salary.sourceRefs))fail(`${context}: salary data must carry explicit evidence; otherwise salary must be omitted.`);
}
function requireArray(value,min,context,label){if(!Array.isArray(value)||value.length<min)fail(`${context}: ${label} requires at least ${min} item(s).`);}
function requireText(value,min,context,label){if(String(value||'').trim().length<min)fail(`${context}: ${label} is too short/missing.`);}
function validateV2Profile(career,context){
  if(career.schemaVersion!==2)return;
  const requiredObjects=['domain','identity','summary','fit','schoolPathway','education','work','skillProfile','progression','employment','future','reality','comparisons'];
  for(const field of requiredObjects)if(!career[field]||typeof career[field]!=='object'||Array.isArray(career[field]))fail(`${context}: V2 profile missing structured ${field}.`);
  requireArray(career.skills,4,context,'legacy-compatible skills');
  requireArray(career.summary?.distinctFromSimilarCareers,1,context,'distinctFromSimilarCareers');
  requireText(career.summary?.overview,160,context,'summary.overview');
  requireArray(career.fit?.suitedFor,3,context,'fit.suitedFor');
  requireArray(career.fit?.mayNotSuitIf,2,context,'fit.mayNotSuitIf');
  requireArray(career.schoolPathway?.afterClass10,2,context,'schoolPathway.afterClass10');
  requireArray(career.schoolPathway?.afterClass12Routes,1,context,'schoolPathway.afterClass12Routes');
  requireText(career.education?.minimumQualification,20,context,'education.minimumQualification');
  requireArray(career.education?.recommendedRoutes,1,context,'education.recommendedRoutes');
  requireText(career.education?.trainingAndLicensing,20,context,'education.trainingAndLicensing');
  requireArray(career.work?.responsibilities,5,context,'work.responsibilities');
  requireArray(career.work?.commonProjects,2,context,'work.commonProjects');
  requireArray(career.work?.deliverables,2,context,'work.deliverables');
  requireArray(career.work?.collaborators,2,context,'work.collaborators');
  requireText(career.work?.workEnvironment,80,context,'work.workEnvironment');
  requireArray(career.skillProfile?.technical,3,context,'skillProfile.technical');
  requireArray(career.skillProfile?.coreKnowledge,3,context,'skillProfile.coreKnowledge');
  requireArray(career.skillProfile?.softSkills,2,context,'skillProfile.softSkills');
  requireArray(career.skillProfile?.digitalTools,1,context,'skillProfile.digitalTools');
  requireArray(career.skillProfile?.emergingSkills,1,context,'skillProfile.emergingSkills');
  requireArray(career.progression?.entryRoles,1,context,'progression.entryRoles');
  requireArray(career.progression?.midCareerRoles,1,context,'progression.midCareerRoles');
  requireArray(career.progression?.seniorRoles,1,context,'progression.seniorRoles');
  requireArray(career.progression?.specialistTracks,1,context,'progression.specialistTracks');
  requireArray(career.employment?.industries,2,context,'employment.industries');
  requireArray(career.employment?.employerTypes,2,context,'employment.employerTypes');
  requireText(career.future?.demand,80,context,'future.demand');
  requireText(career.future?.aiImpact,80,context,'future.aiImpact');
  requireArray(career.future?.skillsToBuildForAI,1,context,'future.skillsToBuildForAI');
  requireArray(career.reality?.advantages,2,context,'reality.advantages');
  requireArray(career.reality?.challenges,2,context,'reality.challenges');
  requireArray(career.reality?.entryBarriers,1,context,'reality.entryBarriers');
  requireArray(career.reality?.commonMisconceptions,1,context,'reality.commonMisconceptions');
  requireArray(career.comparisons?.similarCareers,1,context,'comparisons.similarCareers');
  requireArray(career.comparisons?.comparisonNotes,1,context,'comparisons.comparisonNotes');
  requireArray(career.faqs,12,context,'career-specific FAQs');
  const questions=new Set();
  for(const faq of career.faqs){requireText(faq.question,12,context,'FAQ question');requireText(faq.answer,50,context,`FAQ answer ${faq.id||''}`);const q=normalize(faq.question);if(questions.has(q))fail(`${context}: duplicate FAQ question ${faq.question}`);questions.add(q);}
}
function sectionValue(career,field){if(field in narrativeRules)return String(career[field]||'');return getArray(career,field).join(' ');}
function validateExactReuse(profiles){
  const fields=[...Object.keys(narrativeRules),...Object.keys(arrayRules)];
  for(const field of fields){const seen=new Map();for(const profile of profiles){const fingerprint=normalize(sectionValue(profile.career,field));if(fingerprint.length<35)continue;const previous=seen.get(fingerprint);if(previous&&previous.career.id!==profile.career.id)fail(`${field} is reused verbatim across ${previous.domain.name}/${previous.career.id} and ${profile.domain.name}/${profile.career.id}.`);seen.set(fingerprint,profile);}}
}
function validateNearDuplicatesWithinDomain(profiles){
  const byDomain=new Map();for(const profile of profiles){if(!byDomain.has(profile.domain.id))byDomain.set(profile.domain.id,[]);byDomain.get(profile.domain.id).push(profile);}
  const fields=[...Object.entries(narrativeRules),...Object.entries(arrayRules)];
  for(const [domainId,items] of byDomain.entries())for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++)for(const [field,rule] of fields){
    const first=sectionValue(items[i].career,field),second=sectionValue(items[j].career,field);if(!first||!second)continue;
    const score=jaccard(first,second);if(score<rule.nearDuplicate)continue;
    if(borderlineSimilarityIsSupported(items[i],items[j],field,rule,first,second,score))continue;
    fail(`${domainId}: ${field} is too similar for ${items[i].career.id} vs ${items[j].career.id} (${score.toFixed(2)}). Career detail must be role-specific.`);
  }
}
async function loadCurrentInventory(){
  const index=await readJson(path.join(dataDir,'careers.json'));const domains=index.domains||[],inventory=[],profiles=[];
  for(const domain of domains){const listData=await readOptionalJson(path.join(dataDir,domain.file));const careers=listData?.careers||[];const detailFile=domain.file.replace(/\.json$/i,'-details.json');const details=await readOptionalJson(path.join(dataDir,detailFile));const detailById=new Map((details?.careers||[]).map(career=>[career.id,career]));for(const item of careers){const detail=detailById.get(item.id)||null;inventory.push({domain,item,detail,detailFile});if(detail?.profileComplete===true)profiles.push({domain,career:detail,detailFile});}}
  return{domains,inventory,profiles};
}
const{domains,inventory,profiles}=await loadCurrentInventory();
const actualDomainIds=new Set(domains.map(domain=>domain.id));
const missingDomainIds=[...expectedDomainIds].filter(id=>!actualDomainIds.has(id));
const unexpectedDomainIds=[...actualDomainIds].filter(id=>!expectedDomainIds.has(id));
if(domains.length!==expectedDomainIds.size||missingDomainIds.length||unexpectedDomainIds.length){
  fail(`Career Library domain contract must remain exactly ${expectedDomainIds.size} approved categories. Missing: ${missingDomainIds.join(', ')||'none'}. Unexpected: ${unexpectedDomainIds.join(', ')||'none'}.`);
}
for(const profile of profiles){const context=`${profile.domain.name}/${profile.career.id}`;validateCurrentCompleteProfile(profile.career,context);validateV2Profile(profile.career,context);}
validateExactReuse(profiles);validateNearDuplicatesWithinDomain(profiles);
const v2Profiles=profiles.filter(item=>item.career.schemaVersion===2),missingDetail=inventory.filter(item=>!item.detail),notComplete=inventory.filter(item=>item.detail&&item.detail.profileComplete!==true),notV2=inventory.filter(item=>!item.detail||item.detail.schemaVersion!==2);
if(requireAllV2&&(notV2.length>0||notComplete.length>0||missingDetail.length>0)){const sample=notV2.slice(0,20).map(item=>`${item.domain.id}/${item.item.id}`).join(', ');fail(`full V2 publication gate is not satisfied: ${notV2.length} career(s) are not Career Profile V2. Sample: ${sample}`);}
console.log(`Career specificity audit: ${domains.length} domains, ${inventory.length} indexed career placements.`);
console.log(`Trusted completed profiles checked for duplicated/generic content: ${profiles.length}.`);
console.log(`Career Profile V2 records: ${v2Profiles.length}/${inventory.length}.`);
console.log(`Missing primary detail records: ${missingDetail.length}; existing but not complete: ${notComplete.length}.`);
console.log('Career specificity validation passed for every profile currently marked complete.');
if(!requireAllV2)console.log('Full-library V2 completion is intentionally not asserted yet; use --require-all-v2 for the final Phase 1 publication gate.');

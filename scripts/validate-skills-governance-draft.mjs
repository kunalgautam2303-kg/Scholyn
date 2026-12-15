// Draft-only validation; no network or writes.
export function validateDraft(r,s){
 const errors=[],check=(ok,msg)=>{if(!ok)errors.push(msg)},ids=new Set(),skillIds=new Set();
 check(r.schemaVersion===1&&r.status==="draft","registry draft required");
 for(const x of r.sources){check(/^[a-z0-9-]+$/.test(x.id)&&!ids.has(x.id),"source id "+x.id);ids.add(x.id);check(/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(?:\/[^\s\\]*)?$/i.test(x.url),"source URL "+x.id);check(["manual","link_only","api_candidate","download_candidate"].includes(x.proposedAccess),"access "+x.id);check(x.automationStatus==="blocked"&&x.publicationStatus==="pending_review"&&x.verifiedAt===null&&x.termsEvidenceUrl===null&&x.robotsCheckedAt===null,"unapproved source "+x.id);check(Number.isInteger(x.reviewIntervalDays)&&x.reviewIntervalDays>0&&["P0","P1","P2"].includes(x.priority)&&!!x.restriction,"policy "+x.id)}
 check(s.schemaVersion===1&&s.status==="draft","taxonomy draft required");
 const catIds=new Set(s.categories.map(x=>x.id));check(catIds.size===6&&s.categories.length===6,"six categories required");
 for(const x of s.skills){check(/^[a-z0-9-]+$/.test(x.id)&&!skillIds.has(x.id),"skill id "+x.id);skillIds.add(x.id);check(catIds.has(x.categoryId)&&!!x.name&&!!x.subcategory&&!!x.practiceIdea,"incomplete skill "+x.id);check(x.candidateSourceIds.length>=2&&new Set(x.candidateSourceIds).size===x.candidateSourceIds.length&&x.candidateSourceIds.every(id=>ids.has(id)),"source references "+x.id);check(x.publicationStatus==="pending_review"&&x.indiaValidation==="not_confirmed"&&Array.isArray(x.evidence)&&x.evidence.length===0,"unverified skill "+x.id)}
 for(const id of catIds)check(s.skills.filter(x=>x.categoryId===id).length>=4,"coverage "+id);
 check(s.skills.length>=24&&s.skills.filter(x=>x.vocational).length>=6,"starter coverage");
 return errors;
}

// Offline review queue. This script never contacts a provider or changes publication status.
import fs from "node:fs";
import { pathToFileURL } from "node:url";
export function pendingReviews(library, registry, today) {
  const queue = [];
  const policy = new Map(registry.sources.map(source => [source.id,source]));
  for (const resource of library.resources) {
    const source = policy.get(resource.source);
    if (!source || source.automationStatus !== "blocked") throw Error("Unexpected source policy");
    const {hostname,protocol} = new URL(resource.url);
    const domain = new URL(source.url).hostname.replace(/^www\./,"");
    const allowed = hostname === domain || hostname.endsWith("." + domain) ||
      (source.id === "nta" && hostname === "neet.nta.nic.in");
    if (protocol !== "https:" || !allowed) throw Error("Source mismatch for " + resource.title);
    const unknown = resource.kind === "course"
      ? ["duration","level","learning","credential","terms","certificate","exam","subscription","availability","eligibility"].filter(field=>resource[field]==null)
      : [];
    if (resource.terms && (new URL(resource.terms).origin !== new URL(resource.url).origin))
      throw Error("Credential source mismatch for " + resource.title);
    if(resource.upgradePrice && !/^https:\/\/www\.edx\.org\/learn\//.test(resource.priceSource))
      throw Error("Missing price evidence for "+resource.title);
    if (resource.kind==="course" && resource.source==="cs50" && !resource.upgradePrice)
      queue.push({source:resource.source,url:resource.url,unknown:["upgradePrice"],reason:"optional_price"});
    const interval = resource.kind === "course" ? Math.min(7,source.reviewIntervalDays) : source.reviewIntervalDays;
    const due = resource.checked ? new Date(Date.parse(resource.checked)+interval*86400000).toISOString().slice(0,10) : null;
    if (resource.closesOn && resource.closesOn < today && !["closed","archived"].includes(resource.status)) {
      queue.push({source:resource.source,url:resource.url,due:resource.closesOn,unknown,reason:"enrolment_ended"});
    } else if (!due || due <= today || unknown.length) {
      queue.push({source:resource.source,url:resource.url,due,unknown,
        reason:!due ? "unverified_link" : due <= today ? "review_due" : "missing_fields"});
    }
  }
  const profileHosts = new Set(["cg.rajasthan.gov.in", "istart.rajasthan.gov.in",
    "www.niti.gov.in", "design.iith.ac.in", "www.idc.iitb.ac.in"]);
  const current = date => date <= today && Date.parse(today) - Date.parse(date) < 365 * 86400000;
  for (const role of Object.values(library.occupations || {})) {
    const occupation=role.kind==="occupation" && /^\d{4}\.\d{4}$/.test(role.code);
    const family=role.kind==="family" && /^\d{4}$/.test(role.code) && role.scope?.trim();
    if (!(occupation || family) || !role.name || !Number.isFinite(Date.parse(role.checked)) ||
        !/^https:\/\/(www\.)?dge\.gov\.in\/.+\.pdf#page=\d+$/.test(role.url))
      throw Error("Invalid NCO reference for "+role.name);
    if (role.profile) {
      const {url, label, checked} = role.profile;
      const link = new URL(url);
      if (!family || !label?.trim() || !Number.isFinite(Date.parse(checked)) ||
          link.protocol !== "https:" || link.username || link.password || link.port ||
          !profileHosts.has(link.hostname)) throw Error("Invalid role source for " + role.name);
    }
  }
  for (const s of library.skills) {
    const ref=s.qualification;
    if(ref && (!/^https:\/\/(www\.)?nqr\.gov\.in\/qualifications\/\d+$/.test(ref.url) ||
        !ref.code || !ref.topic || !Number.isFinite(ref.nsqf) || ref.nsqf<1 || ref.nsqf>8 ||
        !Number.isFinite(Date.parse(ref.validUntil)) || !(ref.checked <= ref.validUntil) ||
        (ref.career && !s.careers.includes(ref.career)))) throw Error("Invalid qualification for "+s.id);
    if(!ref || ref.validUntil<today)
      queue.push({skill:s.id,reason:"qualification_review",due:ref?.validUntil});
    // A related module is not a licence or an occupational classification.
    for (const career of s.careers) {
      const role=library.occupations?.[career];
      if(role && current(role.checked)) {
        // A role profile can document the work without assigning a specific NCO code.
        if (role.kind === "family" && !current(role.profile?.checked)) {
          queue.push({skill:s.id, career, reason:"family_reference", status:"related_family",
            family:role.code, nco:null, sourceUrl:role.profile?.url || role.url,
            checked:role.profile?.checked || role.checked});
        }
        continue;
      }
      const related=ref && ref.validUntil>=today && ref.career===career;
      queue.push({skill:s.id,career,reason:"india_mapping_review",status:related?"related_training":"suggestion",
        nco:null,training:related?ref:null});
    }
  }
  return queue;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const read = path => JSON.parse(fs.readFileSync(path,"utf8"));
  console.log(JSON.stringify(pendingReviews(read("assets/skills.json"),
    read("data/staging/skills-source-registry-draft.json"),new Date().toISOString().slice(0,10)),null,2));
}

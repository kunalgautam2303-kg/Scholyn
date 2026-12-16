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
      ? ["duration","level","certificate","exam","subscription","availability","eligibility"].filter(field=>resource[field]==null)
      : [];
    const interval = resource.kind === "course" ? Math.min(7,source.reviewIntervalDays) : source.reviewIntervalDays;
    const due = resource.checked ? new Date(Date.parse(resource.checked)+interval*86400000).toISOString().slice(0,10) : null;
    if (resource.closesOn && resource.closesOn < today && !["closed","archived"].includes(resource.status)) {
      queue.push({source:resource.source,url:resource.url,due:resource.closesOn,unknown,reason:"enrolment_ended"});
    } else if (!due || due <= today || unknown.length) {
      queue.push({source:resource.source,url:resource.url,due,unknown,
        reason:!due ? "unverified_link" : due <= today ? "review_due" : "missing_fields"});
    }
  }
  for (const s of library.skills) for (const career of s.careers)
    queue.push({skill:s.id,career,reason:"india_mapping_review",status:"suggestion",nco:null,nos:null,nsqf:null});
  return queue;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const read = path => JSON.parse(fs.readFileSync(path,"utf8"));
  console.log(JSON.stringify(pendingReviews(read("assets/skills.json"),
    read("data/staging/skills-source-registry-draft.json"),new Date().toISOString().slice(0,10)),null,2));
}

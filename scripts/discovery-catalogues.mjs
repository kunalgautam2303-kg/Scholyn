// The directory only gets records that passed the same publication gates as search.
// Extra campus links are directory entries and never become indexed course guides.
import {studentCourses,studentExams} from "./student-routes.mjs";
import fs from "node:fs";
import { courseStudyLevel, courseCollectionGroup } from "./scholyn-seo/renderers.mjs";

function degree(name) {
  const key = name.replace(/[.\s]/g, "").toLowerCase();
  for (const [pattern, label] of [
    [/^btech/,"B.Tech"], [/^bsc/,"B.Sc."], [/^msc/,"M.Sc."], [/^bdes|^bachelorofdesign/,"B.Des"],
    [/^ba\(|^bachelorofarts/,"B.A."], [/^bachelorofcommerce/,"B.Com."], [/^masterofcommerce/,"M.Com."],
    [/^mpharm/,"M.Pharm."], [/^mds/,"MDS"], [/^md/,"MD"], [/^ms/,"MS"], [/^mvsc/,"MVSc"],
    [/^phd/,"PhD"], [/^diploma/,"Diploma"], [/^doctorofpharmacy/,"Pharm.D"],
  ]) if (pattern.test(key)) return label;
  return name.match(/\(([^)]+)\)$/)?.[1] || name;
}
const subjects = {
  engineering:"Engineering", medical:"Medicine & Health", commerce:"Commerce",
  management:"Management", humanities:"Humanities", design:"Design", law:"Law"
};
function courseFields(row) {
  const name = row.name;
  const primary = subjects[courseCollectionGroup(row)];
  const fields = new Set(primary ? [primary] : []);
  if (/design|fashion/i.test(name)) fields.add("Design");
  if (/^B\.?Tech/i.test(name)) fields.add("Engineering");
  if (/agricultur|horticultur|fisheries|forestry|sericulture|dairy/i.test(name)) fields.add("Agriculture");
  if (/hospitality|bakery|food production|food & beverage/i.test(name)) fields.add("Hospitality");
  if (/education/i.test(name)) fields.add("Education");
  if (/^B\.Sc|^M\.Sc/i.test(name)) fields.add("Science");
  if (/veterinary|mvsc|^phd animal/i.test(name)) fields.add("Veterinary Science");
  return fields.size ? [...fields] : ["Other programmes"];
}

// Match degree names and disciplines, never loose mentions in marketing text.
function examStages(level) {
  if (/recruitment|officer entry/i.test(level)) return ["Recruitment"];
  const result = [];
  if (/undergraduate/i.test(level)) result.push("Undergraduate");
  if (/postgraduate|post-diploma|super-specialty/i.test(level)) result.push("Postgraduate");
  if (/research/i.test(level)) result.push("Research");
  if (/diploma|certificate|certification/i.test(level) && !/post-diploma/i.test(level)) result.push("Diploma & certificate");
  if (/professional examination|foundation|teacher eligibility|medical screening/i.test(level)) result.push("Professional qualifications");
  return result.length ? result : ["Other admissions"];
}

export function writeCatalogues(approved) {
  const published = (r) => ({id:r.slug, title:r.name || r.title, due:r.nextReviewAt});
  const domains = new Map(), skills = new Map();
  const read = file=>JSON.parse(fs.readFileSync("data/"+file,"utf8"));
  for(const domain of read("careers.json").domains){
    for(const item of read(domain.file).careers){
      if(!domains.has(item.id)) domains.set(item.id,new Set());
      domains.get(item.id).add(domain.name);
      skills.set(item.id,[...(skills.get(item.id)||[]),...(item.skills||[]).slice(0,4)]);
    }
  }
  const careers = approved.careers.map(r => ({
    ...published(r), fields:[...new Set([r.domain.name,...(domains.get(r.slug)||[]),
      ...(/\bdesigner\b|\bdesign\b/i.test(r.name) ? ["Design"] : []),
      ...(/\bengineer(?:ing)?\b/i.test(r.name) ? ["Engineering"] : [])])], note:r.focus,
    keywords:[...(r.aliases||[]),r.name,r.domain.name,...(skills.get(r.slug)||[]),
      r.name.split(/\s+/).map(s=>s[0]).join("")].join(" ")
  }));
  const courses = new Map();
  for (const r of approved.courses) {
    const key = r.name.toLowerCase().replace(/[^a-z0-9]/g,"").replace(/^btechin/,"btech");
    const previous = courses.get(key);
    const course = {...published(r), fields:courseFields(r), degree:degree(r.name),
      level:courseStudyLevel(r), keywords:[...(r.aliases||[]),r.name,degree(r.name),...courseFields(r)].join(" ")};
    if (!previous) courses.set(key, course);
    else {
      const [chosen, alias] = /is a source-backed Indian course guide anchored to/.test(r.overview || "")
        ? [previous,course] : [course,previous];
      chosen.aliases = [alias.id, ...(alias.aliases || [])];
      chosen.keywords += " " + alias.title;
      courses.set(key,chosen);
    }
  }
  const examMeta = JSON.parse(fs.readFileSync("data/exams.json","utf8"));
  const meta = new Map((examMeta.exams || examMeta).map(r=>[r.id,r]));
  const portals = {
    afcat:"https://afcat.edcil.co.in/",
    "cuet-pg":"https://exams.nta.nic.in/cuet-pg/",
    "nchm-jee":"https://exams.nta.nic.in/nchm-jee/",
    "gate-for-pg":"https://gate2027.iitm.ac.in/",
    "gate-psychology-selected-programs":"https://gate2027.iitm.ac.in/",
    "state-psc":"https://www.upsc.gov.in/external-links/state-public-service-commissions",
    "state-law-entrance-tests":"https://cetcell.mahacet.org/"
  };
  const aliases = {"neet-ug":["neet"],"state-psc":["state-public-service-exams"],
    "university-entrance-exams":["university-entrance-tests"]};
  const skip = new Set(["ssc-exams",...Object.values(aliases).flat()]);
  const exams = approved.exams.filter(r=>!skip.has(r.slug)).map(r => {
    const extra = meta.get(r.id);
    // Use the published profile level. Legacy levelGroup and examType mislabel
    // several multi-level admissions as recruitment or Class 10 exams.
    const field = extra?.domain || r.category.replaceAll("-"," ");
    const fields = new Set([field === "Engineering & Professional Admissions" ? "Engineering" : field]);
    if (r.slug === "icar-aieea") {
      fields.delete("Engineering");
      fields.add("Agriculture & Environment");
    }
    if (/engineering|junior engineer/i.test(r.fullName)) fields.add("Engineering");
    if (/agriculture/i.test(r.fullName)) fields.add("Agriculture & Environment");
    if (/architecture/i.test(r.fullName)) fields.add("Architecture");
    return {...published(r), fields:[...fields], note:r.fullName,
      level:examStages(r.level).join(" / "), levelDetail:r.level, stages:examStages(r.level),
      aliases:aliases[r.slug]||[], keywords:r.slug.startsWith("ssc-")?"SSC exams Staff Selection Commission":r.fullName,
      url:portals[r.slug] || (/^https:\/\//i.test(r.officialWebsite) ? r.officialWebsite : "")};
  });
  const catalogues={careers,courses:[...courses.values(),...studentCourses],exams:[...exams,...studentExams]};
  for (const [key,entries] of Object.entries(catalogues)) {
    entries.sort((a,b)=>a.title.localeCompare(b.title,"en"));
    if (new Set(entries.map(r=>r.id)).size !== entries.length) throw Error("Duplicate id in "+key);
    fs.writeFileSync("assets/directory-"+key+".json",JSON.stringify(entries)+"\n");
  }
  return catalogues;
}

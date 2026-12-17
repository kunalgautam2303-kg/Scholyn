// The directory only gets records that passed the same publication gates as search.
// Extra campus links are directory entries and never become indexed course guides.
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
const fields = [
  ["Engineering", /\b(engineering|engineer|polytechnic|institute of technology|technological university|[bm]\s*\.?\s*tech|[bm]\.e\.)\b/i],
  ["Design", /\b(?:[bm]\s*\.?\s*des|bachelor of design|master of design|fashion|academy for design|design institute|school of design|institute of (?:crafts and )?design|art architecture and design|(?:textile|product|interior|communication|graphic|industrial|interaction|furniture|visual|apparel|accessory|animation|user experience|game) design)\b/i],
  ["Medicine & Health", /\b(mbbs|medical|medicine|nursing|health|ayurved\w*|pharmac\w*|dental|physiotherapy|bds|surgery)\b/i],
  ["Management", /\b(m\.?b\.?a|b\.?b\.?a|management|business administration|pgdm)\b/i],
  ["Science", /\b(science|sciences|[bm]\.?\s*sc|physics|chemistry|mathematics|biology)\b/i],
  ["Architecture", /\b(architecture|[bm]\.?\s*arch|town planning)\b/i],
  ["Law", /\b(law|legal studies|ll\.?\s*[bm])\b/i],
  ["Commerce", /\b(commerce|[bm]\.?\s*com|accounting|finance)\b/i],
  ["Humanities", /\b(arts|humanities|sociology|history|languages|english|psychology|literature|social sciences)\b/i],
  ["Agriculture", /\b(agricultur\w*|forestry|horticulture|fisheries|dairy)\b/i],
  ["Film & Media", /\b(film|television|media studies|journalism|cinema)\b/i],
  ["Sports", /\b(sports|physical education)\b/i],
  ["Education", /\b(teacher training|teacher education|[bm]\.?\s*ed|bachelor of education|master of education)\b/i],
  ["Hospitality", /\b(hotel|hospitality|tourism|culinary)\b/i]
];
// Public institution homepages identified from official sources in December 2026 where the
// directory omits a homepage or the earlier college hostname was retired.
// Never replace a verified canonical link or publish these as degree evidence.
const homepages = new Map(Object.entries({
  "aishe-u-1466": "https://www.ukssu.ac.in/",
  "aishe-u-1451": "https://ruvasjaipur.rajasthan.gov.in/",
  "government-medical-college-nagarkurnool": "https://gmcnagarkurnool.org/",
  "mentor-academy-design-entrepreneurship-innovation-technology": "https://www.mentorcolleges.com/",
  "aishe-u-1311": "https://bidaruniversity.karnataka.gov.in/en",
  "aishe-u-1401": "https://bsur.bihar.gov.in/",
  "aishe-u-1463": "https://www.bongaigaonuniversity.ac.in/",
  "aishe-u-1408": "https://cwssu.ac.in/home/index.html",
  "aishe-u-1447": "https://ftii.ac.in/",
  "aishe-u-1449": "https://gurucharanuniversity.ac.in/",
  "aishe-u-1468": "https://www.iimg.ac.in/",
  "aishe-u-1444": "https://kokrajharuniversity.ac.in/",
  "aishe-u-1407": "https://mpublp.ac.in/",
  "aishe-u-1398": "https://sportsuniup.com/",
  "aishe-u-1419": "https://nagaonuniversity.ac.in/",
  "aishe-u-1333": "https://nitttrbpl.ac.in/",
  "aishe-u-1198": "https://rlbcau.ac.in/",
  "aishe-u-0361": "https://www.ravenshawuniversity.ac.in/",
  "aishe-u-1460": "https://srfti.ac.in/",
  "aishe-u-1420": "https://www.sikkimnlu.ac.in/",
  "aishe-u-1445": "https://sirjjsaad.edu.in/",
  "aishe-u-1441": "https://www.tsu.ac.in/",
  "aishe-u-1433": "https://uasmandya.edu.in/",
  "mandya-institute-of-medical-sciences": "https://mims.karnataka.gov.in/",
  "government-medical-college-kallakurichi": "https://www.gmckallakurichi.ac.in/",
  "government-medical-college-mahasamund": "https://gmcmahasamund.ac.in/",
  "government-medical-college-namakkal": "https://gmchnkl.ac.in/",
  "government-medical-college-pudukkottai": "https://www.gpmch.ac.in/",
  "government-medical-college-ratlam": "https://gmcratlam.org/",
  "government-medical-college-tiruppur": "https://gmchtiruppur.ac.in/",
  "government-medical-college-virudhunagar": "https://gmcvnr.ac.in/"
}));

function official(record) {
  const status = record.officialWebsiteVerificationStatus || "";
  if (!record.officialWebsite || /unreachable|unresolved|placeholder|stale domain|hijacked|unavailable/i.test(status)) return "";
  const url = new URL(record.officialWebsite);
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password ||
      /^(www\.)?(aicte\.gov\.in|ugc\.gov\.in|aishe\.gov\.in|nmc\.org\.in)$/.test(url.hostname)) return "";
  if (!status.startsWith("verified") && !/\.(ac\.in|edu\.in|nic\.in|sau\.int)$/.test(url.hostname)) return "";
  return url.href;
}

function campusEntries() {
  // The official campus directories identify the campuses, not the current intake.
  const groups = [
    ["National Institute of Design","NID","https://www.nid.edu/about/campuses.html",
      "Ahmedabad|Gujarat;Gandhinagar|Gujarat;Bengaluru|Karnataka"],
    ["National Institute of Fashion Technology","NIFT","https://nift.ac.in/campus",
      "Bengaluru|Karnataka;Bhopal|Madhya Pradesh;Bhubaneswar|Odisha;Chennai|Tamil Nadu;Daman|Dadra and Nagar Haveli and Daman and Diu;Gandhinagar|Gujarat;Hyderabad|Telangana;Jodhpur|Rajasthan;Kangra|Himachal Pradesh;Kannur|Kerala;Kolkata|West Bengal;Mumbai|Maharashtra;New Delhi|Delhi;Panchkula|Haryana;Patna|Bihar;Raebareli|Uttar Pradesh;Raipur|Chhattisgarh;Shillong|Meghalaya;Srinagar|Jammu and Kashmir;Varanasi|Uttar Pradesh"]
  ];
  const institutes = [
    ["Andhra Pradesh","Amaravati","https://www.nid.ac.in/","Guntur Sakhamuru"],
    ["Madhya Pradesh","Bhopal","https://nidmp.ac.in/","MP"],
    ["Assam","Jorhat","https://nidj.ac.in/",""],
    ["Haryana","Kurukshetra","https://www.nidh.ac.in/",""]
  ].map(([state,city,url,alias])=>({id:"nid-"+city.toLowerCase(),city,state,url,
    title:"National Institute of Design, "+state, keywords:"NID "+alias, kind:"Institute",
    fields:["Design"], campus:true, direct:true}));
  return institutes.concat(groups.flatMap(([name, prefix, url, campuses]) => campuses.split(";").map(pair => {
    const [city, state] = pair.split("|");
    return {id:(prefix+"-"+city).toLowerCase().replaceAll(" ","-"),title:name+", "+city,
      keywords:prefix, kind:"Institute", fields:["Design"], city, state, url, campus:true};
  })));
}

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

function programmeTerms(programmes) {
  const terms = new Set();
  for (const name of programmes) {
    for (const match of name.matchAll(/\b([bm])\s*\.?\s*(des|sc|tech|arch|com|ba|ed|pharm)\b/gi))
      terms.add((match[1]+match[2]).toLowerCase());
    for (const match of name.matchAll(/\b(bachelor|master) of (design|science|technology|architecture|commerce|business administration|education|pharmacy)\b/gi))
      terms.add(match[1][0].toLowerCase()+({design:"des",science:"sc",technology:"tech",architecture:"arch",commerce:"com","business administration":"ba",education:"ed",pharmacy:"pharm"})[match[2].toLowerCase()]);
  }
  return [...terms];
}

export function writeCatalogues(approved) {
  const published = (r) => ({id:r.slug, title:r.name || r.title, due:r.nextReviewAt});
  const careers = approved.careers.map(r => ({
    ...published(r), fields:[...new Set([r.domain.name,
      ...(/\bdesigner\b|\bdesign\b/i.test(r.name) ? ["Design"] : []),
      ...(/\bengineer(?:ing)?\b/i.test(r.name) ? ["Engineering"] : [])])], note:r.focus, keywords:(r.aliases || []).join(" ")
  }));
  const courses = new Map();
  for (const r of approved.courses) {
    const key = r.name.toLowerCase().replace(/[^a-z0-9]/g,"").replace(/^btechin/,"btech");
    const previous = courses.get(key);
    const course = {...published(r), fields:courseFields(r), degree:degree(r.name),
      level:courseStudyLevel(r), keywords:(r.aliases || []).join(" ")};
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
  const exams = approved.exams.map(r => {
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
      level:r.level, stages:examStages(r.level),
      url:/^https:\/\//i.test(r.officialWebsite) ? r.officialWebsite : ""};
  });
  const institutions = approved.universities.map(r => {
    let title = (r.name || r.title).replaceAll("\u0092","’");
    if (title === title.toUpperCase()) title = title.replace(/\b[A-Z]{2,}\b/g,
      (word,i) => /^(IIT|IIIT|NIT|IIM|NID|NIFT|AIIMS|APJ|SRM|BITS|BHU|IGNOU|NLSIU|NLU|PG|ICAR|TNAU|JNU|AICTE|UGC|IIITDM)$/.test(word)
        ? word : i && /^(OF|FOR|AND|THE|IN)$/.test(word) ? word.toLowerCase() : word[0]+word.slice(1).toLowerCase());
    const programmes = [title, ...(r.programs || []).map(p=>p.name), ...(r.streams || [])].filter(Boolean);
    const codes = [...title.matchAll(/\b(Indian Institute of Technology|Indian Institute of Management|National Institute of Technology|All India Institute of Medical Sciences|Indian Institute of Information Technology|National Law University|Indian Institute of Crafts and Design)\b/gi)]
      .map(m=>m[1].split(" ").filter(w=>!/^(of|and)$/i.test(w)).map(w=>w[0]).join(""));
    const kind = /college/i.test(r.type) ? "College" : /university/i.test(r.type) ? "University" : "Institute";
    return {...published(r),title,kind,city:r.city,state:r.state, url:official(r) || homepages.get(r.slug) || "",
      fields:fields.filter(([,pattern])=>programmes.some(s=>pattern.test(s))).map(([field])=>field),
      keywords:[...codes,...programmeTerms(programmes.slice(1)),...(r.aliases || [])].join(" ")};
  });
  institutions.push(...campusEntries());
  for (const [key,entries] of Object.entries({careers,courses:[...courses.values()],exams,institutions})) {
    entries.sort((a,b)=>a.title.localeCompare(b.title,"en"));
    if (new Set(entries.map(r=>r.id)).size !== entries.length) throw Error("Duplicate id in "+key);
    fs.writeFileSync("assets/directory-"+key+".json",JSON.stringify(entries)+"\n");
  }
}

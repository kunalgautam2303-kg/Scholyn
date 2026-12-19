// Build a small, non-indexable list from the existing public discovery index.
// Do not import candidate records or present observed names as approved guides.
import fs from "node:fs";
const read = file => JSON.parse(fs.readFileSync(file,"utf8"));
const families = [
  ["M.Sc.","master of sciences?|m sc|msc"], ["B.Sc.","bachelor of sciences?|b sc|bsc"],
  ["M.Tech","master of technology|mtech|m tech"], ["B.Tech","bachelor of technology|btech|b tech"],
  ["B.E.","bachelor of engineering|b e"], ["M.E.","master of engineering|m e"],
  ["M.Des","master of design|mdes"], ["B.Des","bachelor of design|bdes"],
  ["M.A.","master of arts?|ma"], ["B.A.","bachelor of arts?|ba"],
  ["MBA","master of business administration|mba"], ["BBA","bachelor of business administration|bba"],
  ["MCA","master of computer applications?|mca"], ["BCA","bachelor of computer applications?|bca"],
  ["B.Com.","bachelor of commerce|bcom"], ["M.Com.","master of commerce|mcom"],
  ["B.Arch","bachelor of architecture|barch"], ["M.Arch","master of architecture|march"],
  ["BFA","bachelor of fine arts|bfa"], ["MFA","master of fine arts|mfa"],
  ["LL.B.","bachelor of laws?|llb|ll b"], ["LL.M.","master of laws?|llm|ll m"],
  ["M.Pharm.","master of pharmacy|mpharm"], ["MPT","master of physiotherapy|mpt"],
  ["MSW","master of social work|msw"], ["B.Ed.","bachelor of education|b ed"],
  ["M.Ed.","master of education|m ed"], ["PhD","doctor of philosophy|phd|ph d"],
  ["PG Diploma","post ?graduate diploma|pg diploma"],["Diploma","diploma"],["Certificate","certificate"],
  ["MDS","master of dental surgery|mds"],["MD","doctor of medicine|md"],["MS","master of surgery|ms"]
].map(([label,pattern])=>[label,new RegExp("^(?:"+pattern+")(?=$|[^a-z])","i")]);
const fields = [
  ["Languages",/linguistics|^spanish$|^french$|^german$|marathi|sanskrit|arabic|chinese|gujarati|japanese|italian|punjabi|russian|urdu|bengali|tamil|telugu|translation/],
  ["Arts & Media",/music|dance|performing|journalism|acting|theatre|media|communication|photograph|painting|cinema|animation|film/],
  ["Sports",/sports|physical education|coaching|athletic|yoga/],
  ["Engineering",/engineer|polytechnic|mechatronics|robotic|mechanical|electronics|aerospace/],
  ["Design",/\bdesign(?:ing)?\b|fashion|apparel|textile|animation|multimedia/],
  ["Computer Science & IT",/computer|informatics|software|cyber|information technology|data sci|artificial intelligence|machine learning/],
  ["Management",/management|business|marketing|logistics|administration|entrepreneur/],
  ["Agriculture",/agri|horticultur|fisheries|forestry|dairy|sericulture|agronomy/],
  ["Medicine & Health",/health|medic|clinical|pharm|dentist|nursing|physiother|radiolog|nutrition|dialysis|anaesthe|cardiac|hospital |therapy|optometry|surgery|anatomy/],
  ["Law",/\blaw\b|legal|jurisprudence/],["Architecture",/architecture|urban planning|town planning/],
  ["Education",/education|teaching|pedagogy/],["Commerce",/account|finance|commerce|banking|taxation/],
  ["Hospitality",/hotel|hospitality|tourism|catering|culinary/],
  ["Science",/physics|chemistry|biotechnology|biolog|mathematics|statistics|botany|zoology|geology/],
  ["Humanities",/literature|history|philosophy|political science|languages|psychology|sociology|journalism|social work|english|hindi/]
];
const subjects = {
  Engineering:["B.Tech","M.Tech","B.E.","M.E."], Science:["B.Sc.","M.Sc."], Management:["MBA","BBA"],
  "Computer Science & IT":["MCA","BCA"], Commerce:["B.Com.","M.Com."], Design:["B.Des","M.Des"],
  Architecture:["B.Arch","M.Arch"], Humanities:["B.A.","M.A.","BFA","MFA","MSW"],Law:["LL.B.","LL.M."],
  Education:["B.Ed.","M.Ed."],"Medicine & Health":["B.Pharm","M.Pharm.","MBBS","MD","MS","MDS","MPT","BDS","BOT","BPT","BHMS","B.Optom."]
};
function classify(subject, degree) {
  const set=new Set(Object.entries(subjects).filter(([,labels])=>labels.includes(degree)).map(([field])=>field));
  for(const [field,re] of fields) if(re.test(subject.toLowerCase())) set.add(field);
  return set.size ? [...set] : ["Other programmes"];
}
function label(title) {
  return title.replaceAll(".","").replace(/bio technology/ig,"Biotechnology").replace(/micro-biology/ig,"Microbiology")
    .replace(/electronics and communications engineering/ig,"Electronics and Communication Engineering")
    .replace(/data science and artificial intelligence$/ig,"Artificial Intelligence and Data Science").replace(/\b(honours|honors|hons)\b/ig,"Hons")
    .replace(/[()]/g," ").replace(/&/g," and ").replace(/\s+/g," ").trim();
}
function key(degree, subject) {
  return degree.toLowerCase()+":"+label(subject).toLowerCase().replace(/\b(in|of|and|the)\b/g,"")
    .replace(/\bsciences\b/g,"science").replace(/\btechnologies\b/g,"technology").replace(/[^a-z0-9]/g,"");
}
function split(title) {
  let subject=label(title);
  const match=families.find(([,re])=>re.test(subject));
  if(!match) return [];
  const [degree,re]=match;
  subject=subject.replace(re,"").trim().replace(re,"").replace(/^[-: ,]+|[-: ,]+$/g,"").replace(/^(in|of) /i,"").trim();
  return [degree,subject];
}
const reject=/\b(?:syllabus|admission|entrance|exam|examination|semester|sem|details|applicants?|elective|level|year[s]?|yrs?|duration|new|old|revised|programme[s]?|courses?|scheme|prospectus|batch|institute|university|college|candidates?|fees?|regular|distance|department|school|general|speciali[sz]ation|integrated|dual|full time|part time|mode|shift|minimum|faculty|campus|degree|other|etc|lateral|entry|honours only|session|sponsored|affiliated|admissions|students?|stream|subjects?|discipline|branch|optional|only|online|special|core|test|college|nit|iit|all|pdf|non sponsored|UG|PG|India|foreign|curriculum|college|offered|through|pattern|under|updated)\b|\d|[<>@=;|\\/]|(?:^| )(?:in|and|with|or|of|for|to|the|a|on|and allied|from|by|applied and|sc|tech|hons|hon|or equivalent)$/i;
const pretty = s => s.replace(/\b[a-z]+\b/gi,w=>/^(ai|iot|ml|gis|it|hr|hrm|vlsi|cad|ca|cs|cse|ict|mba|id|tv|dna|ev|ib|ip|gis|rs|ui|ux|bpo|erp|counsellingtech)$/.test(w.toLowerCase()) ? w.toUpperCase() :
  /^(in|of|and|the|for|with|to|on|as)$/i.test(w) ? w.toLowerCase() : w[0].toUpperCase()+w.slice(1).toLowerCase());
export function writeProgrammes(guides) {
  const seen=new Set();
  const remember=title=>{const [d,s]=split(title);if(d)seen.add(key(d,s));};
  for(const r of guides)remember(r.title);
  const sourceCards=[];
  for(const r of read("assets/course-sources.json").reviews) {
    if(r.evidence.access!=="checked")continue;
    const d=({"bachelor-of-optometry":"B.Optom.","bachelor-of-occupational-therapy-bot":"BOT","bachelor-of-homoeopathic-medicine-and-surgery-bhms":"BHMS",
      "bachelor-of-physiotherapy-bpt":"BPT",bds:"BDS",bpharm:"B.Pharm",engineering:"Field overview","integrated-law-5-year":"Integrated law",
      "llb-3-year":"LL.B."})[r.courseId] || split(r.title)[0] || "Certificate";
    const level=d==="Field overview" ? "Overview" : /Diploma|Certificate/.test(d) ? d : d.startsWith("M")?"Postgraduate":"Undergraduate";
    const fieldList=classify(r.title,d);
    if (r.courseId==="integrated-law-5-year" || r.courseId==="llb-3-year") fieldList.splice(0,fieldList.length,"Law");
    if (d==="Certificate") fieldList.splice(0,fieldList.length,"Hospitality");
    sourceCards.push([r.courseId,d,level,fieldList]);
    remember(r.title);
  }
  for(const [subject] of read("assets/msc-subjects.json").subjects)seen.add(key("M.Sc.",subject));
  for (const [d,,,options] of read("assets/subject-options.json")) {
    for (const subject of Object.keys(options)) seen.add(key(d,subject));
  }
  const listings=[];
  for(const r of read("data/generated/courses/discovery-index.json").courses) {
    if(!r.verifiedWebsiteCount || !r.institutionCount || !(r.specificity==="named-course" || /^(?:msc|bsc) *\((?:psychology|audiology|biophysics|neuroscience|paramedical|aviation|forestry)\)$/i.test(r.name)))continue;
    const [d,s]=split(r.name);
    if(!d || s.length<3 || s.length>70 || reject.test(s) || !/^[a-z]/i.test(s) || /\b(?:bachelor|master|doctor of|btech|mba|diploma|mtech|bsc|msc|bcom|phd|bba|bca|mca)\b/i.test(s))continue;
    if (s.length<6 && !/^(?:art|music|yoga|dance|urdu|hindi|tamil|odia|bodo|drama|film|media|judo|vlsi|gis|law|hrm)$/i.test(s))continue;
    if (/[,;:!?+%#]|\b(group|fee|prospectus|programs?|cgpa|spl|edn|self|booklet|fyugp|evening|working|weekend|candidates|guidelines|office order|handbook|seat|shortlist|chairperson|hall ticket|preparatory|academic|part|final|research only|admit|following|branches|dtdp|engg|agri[l]?engineering|dtech|based on|nep|integrates|msc[i]?t|bcvt|hsc|non-jee|basic sciences and|theory|sf|with hons|dual|vertical|minor|major|mandatory|award|centres?|affiliation|chairman|equivalent|graduate|national institute|pdf|registration|notification|available|apply|introduced|sanctioned|programmes?|seats|advt|credit|enrolment|departmental|semester|college|examinations|undergraduate|eligibility|exams?|revis(ed|ion)|online|link|candidate|non medical|direct|approved|compulsory|exemption|orientation|forms?|newly|past|specializations?|specialisations?|coursework|mode|academic|financial aid)\b|pdf$|^on |^(industrial|vocational|scientific|environmental|engineering|educational|mechanical|research|by research|executive|electrical|bio group|scientific|women|agriculture and allied|civil|fashion|hons research|educational|physical|medical|computer|aided|teaching|branch|science and technology courses|education and|ii iii)$/i.test(s))continue;
    if (/financepdf|rular|mngt|exim manager|pop studies|compsc|h and ha|aircraft maint|chemesitry|dietics|communicationengg|dt and ft|electricals|maskt|fisheres|anesthesia and operation theatre|medical lab sciences|food technology agri-business|ii iii|ll b|llb|both|hons with|^info tech|sj and|abc|ph d|aided|domestic|seminar|payment|under process|forthcoming|proposed|intake|institute|syllabi|quota|registration|download|curricular/i.test(s))continue;
    // Quarantine unqualified administrative fragments, combined lists, ambiguous
    // clinical abbreviations and labels whose subject needs editorial repair.
    if (["MS","MD","MDS","M.E."].includes(d))continue;
    if (/^(?:and|or|of|the|for|to|with|on|in) |\b(?:portfolio|additional charge|cut off|dept|english medium|merit|annual|medal(?:ist)?|offline|apprenticeship|bed odl|creative|communicative|elective|previous|rdquo|wef|currently|notified|full-time|part-time|various|great learning|collaboration|iim|paper|councelling|managment|maketing|manasement|geoinfomatics|finanace|finace|bussiness|bachleor|transportaion|sustainablility|bcomhons|kennedy|pursuing|integrated|sambalpur|date|list|mgt|eligibility|w e f|coursework|exam|programme|applications invited|form|schedule|rechecking|results?|subject|workshop|certificate|classroom|discontinued|brochure|fellowship|specialty|fulltime|chair|practice paper|circular)\b/i.test(s))continue;
    if (/^(?:tax and asm|ad and sp|ha and hm|mr and hi|dr babasaheb ambedkar|fruits|management|commerce|business administration|computer applications|data analytic|pharmacy pharmaceutics|home science group|agriculture in genetics plant breeding|allied and healthcare|food and nutrition and|nursing and paramedical|paramedical and allied-health|kannad|tb and rd|vocational|non-medical|civil|construction|theory|group|general|integral|final|both|education and|lateral entry|social|aided|first|applications|interdisciplinary|multidisciplinary|computers)$/i.test(s))continue;
    const id=key(d,s);
    if(seen.has(id)) continue;
    seen.add(id);
    listings.push([d,pretty(s),classify(s,d)]);
  }
  fs.writeFileSync("assets/programme-index.json",JSON.stringify({sourceCards,listings})+"\n");
  writeProgrammeReferences(listings);
}

// Resolve only reviewed programme records. A matching title identifies a place to
// check the prospectus, never a guarantee of current intake or accreditation.
export function writeProgrammeReferences(listings) {
  const ids = new Set(read("data/institutions/verification.json").verifications
    .filter(v => v.dataset === "programs" && v.status === "verified" && v.sourceType === "institution_official")
    .flatMap(v => v.recordIds));
  const wanted = new Map(listings.map(([d,s]) => [key(d,s), d+" "+s]));
  // Only include HTTPS websites reached in the 17 December 2026 link check.
  const reachable=new Set(read("scripts/programme-websites.json"));
  const refs = {};
  for (const p of read("data/institutions/programs.json").programs) {
    if (!ids.has(p.id) || !p.name) continue;
    const [degree,subject] = split(p.name);
    const title = degree && wanted.get(key(degree,subject));
    if (!title || refs[title]) continue;
    try {
      const u = new URL(p.details?.sourceUrl);
      if (u.protocol !== "https:" || !/\.(ac\.in|edu\.in|edu|gov\.in|nic\.in)$/i.test(u.hostname)
        || u.username || u.password || u.search || /(?:login|register|payment|202[0-3])/i.test(u.pathname)) continue;
      // Imported sources sometimes refer to another specialisation or a feedback form.
      // Keep just the institution origin unless this is a general programme directory.
      const destination = /^\/(?:programmes?|programs?|courses?|academics|admissions?|syllabus)\/?(?:\.(?:php|aspx|html))?$/i.test(u.pathname)
        ? u.href : u.origin + "/";
      if (reachable.has(destination)) refs[title]=destination;
    } catch { /* Skip absent or malformed URLs. */ }
  }
  fs.writeFileSync("assets/programme-references.json",JSON.stringify(refs,null,2)+"\n");
}

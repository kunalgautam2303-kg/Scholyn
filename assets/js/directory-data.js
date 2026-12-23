// The three supplementary indexes describe names and official routes only.
// They never produce pages or override a published guide or its review date.
window.scholynDirectoryData = (() => {
  // Normalise both directory cards and the source URLs embedded in older editorial pages.
  const moved = new Map([
    ["https://afcat.cdac.in/","https://afcat.edcil.co.in/"],
    ["https://agnipathvayu.cdac.in/","https://iafrecruitment.edcil.co.in/"],
    ["https://icar.nta.nic.in/","https://exams.nta.nic.in/icar/"],
    ["https://gate2026.iitg.ac.in/","https://gate2027.iitm.ac.in/"],
    ["https://www.nift.ac.in/admission","https://nift.ac.in/admissions"],
    ["https://exams.nta.ac.in/AIAPGET/","https://exams.nta.nic.in/aiapget/"],
    ["https://exams.nta.ac.in/CUET-PG/","https://exams.nta.nic.in/cuet-pg/"],
    ["https://exams.nta.ac.in/GPAT/","https://natboard.edu.in/viewnbeexam?exam=gpat"],
    ["https://exams.nta.ac.in/CMAT/","https://cmat.nta.nic.in/"],
    ["https://www.icai.org/post/examinations","https://www.icai.org/category/examination-students"],
    ["https://icmai.in/studentswebsite/exam.php","https://icmai.in/ClntStudents/Overview"],
    ["https://www.ftii.ac.in/p/admission","https://ftii.ac.in/en/admission"],
    ["https://sbi.co.in/web/careers/current-openings","https://sbi.bank.in/web/careers/Current-openings"]
  ]);
  function official(text) {
    for(const [old,now] of moved) text=text.replaceAll(old,now);
    return text;
  }
  const slug = value => value.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
  const term = value => slug(value).replaceAll("-","");
  const load = async file => {
    const res = await fetch("../assets/"+file+".json");
    if (!res.ok) throw Error(file);
    return res.json();
  };
  const level = degree => {
    if (degree==="PhD") return "Doctoral";
    if (degree.includes("Diploma") || degree==="Certificate") return degree;
    return /^(M|LL\.M)/.test(degree) ? "Postgraduate" : "Undergraduate";
  };
  function programmes({listings},msc,options) {
    const entries=[];
    function add(degree,subject,fields,summary,check,source,url) {
      const title=degree+" "+subject;
      entries.push({id:"subject-"+slug(title), degree,title,level:level(degree),fields,
        kind:source?"Subject overview":"Programme listing", summary,check,source,url});
    }
    for (const [subject,page,summary,check,bulletin] of msc.subjects) {
      const fields=["Science"];
      if (/computer|informatic/i.test(subject)) fields.push("Computer Science & IT");
      if (/design|apparel/i.test(subject)) fields.push("Design");
      if (/nutrition|therapy/i.test(subject)) fields.push("Medicine & Health");
      if (/education/i.test(subject)) fields.push("Education");
      add("M.Sc.",subject,fields,summary,check,msc.label+" • PDF page "+page,msc.source+"#page="+page);
      entries.at(-1).bulletin=bulletin;
    }
    for (const [degree,source,url,subjects] of options) {
      for (const [subject,summary] of Object.entries(subjects)) {
        const fields=degree.endsWith("Des")?["Design"]:subject==="Nursing"?["Science","Medicine & Health"]:["Science"];
        add(degree,subject,fields,summary,
          degree.endsWith("Des")?"Check the current portfolio, aptitude test and interview requirements for this discipline.":
          "Check the current entry requirements and study format with the institution.",source,url);
      }
    }
    for (const [degree,subject,fields] of listings) add(degree,subject,fields);
    return entries;
  }
  function briefs(index,evidence) {
    const byId=new Map(evidence.reviews.map(r=>[r.courseId,r]));
    return index.sourceCards.flatMap(([id,degree,level,fields])=>{
      const r=byId.get(id);
      if (r?.evidence.access!=="checked") return [];
      return [{id:"brief-"+id,title:r.title,degree,level,fields,kind:"Source note",
        summary:r.finding,extra:r.evidence.text,check:r.check,
        source:r.evidence.label+" • checked "+(r.evidence.checked||evidence.checked),url:r.evidence.url}];
    });
  }
  const area={
    11:"Management",12:"Management",13:"Management",14:"Management",
    21:"Pure Sciences & Research",22:"Medicine",23:"Education & Training",24:"Management",
    25:"Computer Application & IT",26:"Humanities & Social Sciences",
    31:"Engineering",32:"Allied Medicine",33:"Business & Administration",34:"Community Services",
    35:"Computer Application & IT",41:"Business & Administration",42:"Customer Service",43:"Business & Administration",
    44:"Business & Administration",51:"Personal Services",52:"Sales",53:"Care Services",54:"Protective Services",
    61:"Food & Agriculture",62:"Forestry & Fisheries",63:"Food & Agriculture",71:"Construction",72:"Metal & Machinery",
    73:"Craft & Printing",74:"Electrical Trades",75:"Food, Wood & Textiles",81:"Manufacturing",82:"Manufacturing",
    83:"Transport",91:"Cleaning & Support",92:"Food & Agriculture",93:"Manual Trades",94:"Culinary Arts",
    95:"Sales",96:"Public Services",
    212:"Maths & Statistics",214:"Engineering",215:"Engineering",216:"Architecture",241:"Finance & Banking",
    243:"Marketing & Advertising",261:"Law",264:"Media",265:"Performing Arts",314:"Life Science & Environment",
    315:"Transport",331:"Finance & Banking",342:"Sports",343:"Applied Arts",511:"Travel & Tourism",512:"Culinary Arts",
    2163:"Design",2166:"Design",2631:"Economics",2634:"Psychology",2643:"Language",2654:"Film Making",
    5321:"Allied Medicine"
  };
  function occupations({roles,families}) {
    const used=new Set();
    return roles.map(([code,title,page])=>{
      let id=(page?"update-":"nco-")+code.replace(".","-");
      if(used.has(id)) id+="-"+slug(title);
      used.add(id);
      const family=({"8112":"Mineral and Stone Processing Plant Operators","8190":"Machine operation"})[code.slice(0,4)] || families[code.slice(0,4)];
      const fields=new Set([area[code.slice(0,4)]||area[code.slice(0,3)]||area[code.slice(0,2)]||"Vocational Skills"]);
      if (/\bdesign(?:er|ing)?\b/i.test(title)) fields.add("Design");
      if (/\bengineer(?:ing)?\b/i.test(title)) fields.add("Engineering");
      if (/\b(ai|data sci\w*|machine learning|artificial intelligence|data analyst)\b/i.test(title)) fields.add("Data Science & Artificial Intelligence");
      return {id,title,fields:[...fields],note:family,
        keywords:code+" "+family,kind:"Occupation listing",code,source:"Directorate General of Employment • "+(page?"NCO addendum":"Occupation directory"),
        url:page?"https://dge.gov.in/sites/default/files/2026-12/Addendum_to_NCO-2015_0.pdf#page="+page:"https://dge.gov.in/nat"};
    });
  }
  function exams(data) {
    return data.flatMap(([source,url,entries])=>entries.map(([title,field,stage,note])=>({
      id:"route-"+slug(title),title,fields:field.split("|"),stages:stage.split("|"),level:stage.replace("|"," / "),
      note,kind:"Official exam route",source,url,keywords:source+" "+term(title)
    })));
  }
  async function expand(type,base) {
    if(type==="Exam") {
      for(const entry of base) {
        entry.url=official(entry.url);
        if(entry.id==="icar-aieea") {
          entry.level="Postgraduate";
          entry.stages=["Postgraduate"];
          entry.note="ICAR All India Entrance Examination for Admission (PG)";
        }
      }
      for(const [old,current] of [["neet","neet-ug"],["civil-services-exam","upsc-cse"],
        ["state-public-service-exams","state-psc"],["university-entrance-tests","university-entrance-exams"]]){
        const i=base.findIndex(r=>r.id===old), target=base.find(r=>r.id===current);
        if(i<0 || !target) continue;
        const [r]=base.splice(i,1);
        target.aliases=[...(target.aliases||[]),r.id];
        target.keywords=[target.keywords,r.title,r.note].join(" ");
      }
    }
    const jobs=[];
    if(type==="Course") {
      const index=load("programme-index");
      jobs.push(Promise.all([index,load("msc-subjects"),load("subject-options")]).then(args=>programmes(...args)),
        Promise.all([index,load("course-sources")]).then(args=>briefs(...args)));
    }
    if(type==="Career") jobs.push(load("occupation-index").then(occupations));
    if(type==="Exam") jobs.push(load("exam-routes").then(exams));
    const result=await Promise.allSettled(jobs);
    const names=new Set(base.map(r=>term(r.title))), ids=new Set(base.map(r=>r.id));
    for (const group of result) {
      for (const row of group.value||[]) {
        if (names.has(term(row.title)) || ids.has(row.id)) continue;
        names.add(term(row.title));
        ids.add(row.id);
        base.push({...row,supplement:true});
      }
    }
    if(type==="Course"){
      const topics=[
        ["Computer Science & IT",/\bai\b|programming|networking|cloud|analytics|cyber|internet of things|big data|digital forensic|computing|datascience/i],
        ["Commerce",/economics|insurance|investment|financial|goods and services tax/i],
        ["Agriculture",/livestock|feed technology|animal husband|hydroponic|aquaculture|farm|floriculture|crop|vegetable/i],
        ["Languages",/language|translation|linguistic/i],
        ["Medicine & Health",/technician|rehabilitation|clinical|care technology|dietetic|ayurveda|naturopathy|transfusion|cardiology/i],
        ["Engineering",/instrumentation|foundry|metallurg|boiler|surveying|forge technology|manufacturing|mining/i],
        ["Science",/science|environment|climate|remote sensing|geography|geology|\bgis\b/i],
        ["Law",/rights|insolvency|criminology/i],
        ["Arts & Media",/drama|art appreciation|drawing|painting|advertis|folk art|audio production|calligraphy|screenplay|fine arts/i],
        ["Humanities",/archae|museology|library|studies|ethics|epigraphy|counselling|public policy|governance/i]
      ];
      for(const row of base) if(row.kind==="Programme listing") {
        const subject=row.title.slice(row.degree.length+1);
        const more=topics.filter(([,re])=>re.test(subject)).map(([field])=>field);
        if(more.length)row.fields=[...new Set([...row.fields,...more])].filter(f=>f!=="Other programmes");
      }
    }
    return result.some(r=>r.status==="rejected");
  }
  // These are degree-name aliases, not interchangeable evidence: keep both
  // verified programme guides and bookmark routes available.
  const courseGuidePairs = [
    [{id:"b-tech-agricultural-engineering",label:"TNAU Coimbatore · college evidence"}, {id:"btech-in-agricultural-engineering",label:"TNAU Coimbatore · admissions evidence"}],
    [{id:"b-tech-biotechnology",label:"TNAU Coimbatore"}, {id:"btech-in-biotechnology",label:"NIT Warangal"}],
    [{id:"b-tech-food-technology",label:"TANUVAS Koduveli"}, {id:"btech-in-food-technology",label:"TNAU Coimbatore"}]
  ];
  function courseGuideExamples(id) {
    return courseGuidePairs.find(pair=>pair.some(example=>example.id===id)) || [];
  }
  function courseResultGroups(matches) {
    const groups = new Map();
    for(const row of matches) {
      const id=row[2].split("/")[1];
      const pair=row[0]==="Course"?courseGuideExamples(id):[];
      // A matched result is never suppressed unless its exact explicitly
      // grouped sibling is already present in the same visible result set.
      const key=pair[0]?.id || row[2];
      if(!groups.has(key)) groups.set(key,row);
    }
    return [...groups.values()];
  }
  return {expand,official,courseGuideExamples,courseResultGroups};
})();

(async () => {
  "use strict";
  const $ = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const courses = params.get("view") === "courses";
  const el = (tag, text = "", className = "") => Object.assign(document.createElement(tag), {textContent:text, className});
  const link = (label, href) => Object.assign(el("a", label), {href});
  const get = async path => {
    const res = await fetch("../assets/" + path + ".json");
    if (!res.ok) throw Error(path);
    return res.json();
  };
  const [{skills, categories, occupations, resources:library}, rows] = await Promise.all([get("skills"), get("discovery")]);
  const now = new Date().toISOString().slice(0,10);
  // An expired enrolment must not be offered as a current opportunity.
  const resources=library.filter(r=>r.status!=="archived" && r.status!=="closed" && (!r.closesOn || r.closesOn>=now))
    .map(r=>r.kind==="course" && (!r.checked || Date.parse(now)-Date.parse(r.checked)>=7*86400000)
      ? {...r,learning:null,availability:null,subscription:null,certificate:null,exam:null,credential:null,upgradePrice:null,eligibility:null} : r);
  const guides = new Map(rows.filter(r => !r[4] || r[4] >= now).map(r => [r[2],r[1]]));
  const find = id => skills.find(s => s.id === id);
  const category = id => categories.find(c => c.id === id)?.name;
  const career = slug => guides.get("careers/" + slug + "/");
  const slugLink = (type, slug) => {
    const path = type + "/" + slug + "/";
    return guides.has(path) ? link(guides.get(path), "../discover/?read=" + encodeURIComponent(path)) : "";
  };
  const related = s => resources.filter(r => r.skills.includes(s.id));
  const isCourse = r => r.kind === "course";
  const provider = r => r.source === "cs50" ? "Harvard CS50" : "OpenLearn";
  const external = r => Object.assign(link(r.title, r.url), {rel:"noopener noreferrer",target:"_blank"});
  const saved = new Set();
  const storageKey = "scholyn.saved.skills.v1";
  try {
    for (const id of JSON.parse(localStorage.getItem(storageKey) || "[]")) if (find(id)) saved.add(id);
  } catch { /* Browsing works without storage. */ }
  const iconPaths = [
    "M8 6 2 12l6 6m8-12 6 6-6 6M14 3l-4 18",
    "M2 5h20v14H2zM2 10h20M6 7.5h.1M9 7.5h.1M6 14h4M6 17h10",
    "M3 20h18M5 16v-4m6 4V8m6 8V4",
    "M11 3q1 9 9 10-8 1-9 9-1-8-9-9 8-1 9-10M19 2v6m-3-3h6",
    "M3 6h17v14H3zM3 6l13-4v4M21 11h-6v5h6z",
    "M3 3h18v18H3zM3 9h18M3 15h18M10 3v18",
    "M3 9h5l12-5v16L8 15H3zM8 9v6l2 6H6l-2-6",
    "M9 18h6m-5 3h4M9 15c0-3-4-3-4-7a7 7 0 0 1 14 0c0 4-4 4-4 7z",
    "M3 3h18v18H3zM3 17l6-6 4 4 3-3 5 5M17 7a1 1 0 1 1-2 0 1 1 0 1 1 2 0",
    "M4 7V4h16v3M12 4v16m-4 0h8",
    "M3 3l14 4 4 7-7 7-7-4zM3 3l8 8M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
    "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6",
    "M4 3h16v14H9l-5 4zM8 8h8M8 12h5",
    "M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v4",
    "M3 12q9-14 18 0-9 14-18 0zM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
    "M3 4h18v16H3zM6 8h12M6 12h6m-6 4h6m3-4h3v4h-3z",
    "M9 3h6M10 3v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8",
    "M3 4v16h18M6 15l4-6 4 4 6-8",
    "M4 18Q0 5 21 3q1 20-17 15zM2 22l13-12",
    "M12 6Q6 2 2 5v14q5-3 10 0 5-3 10 0V5q-5-3-10 1v13",
    "M14 2 4 14h7l-1 8 10-12h-7z",
    "M3 10l3-6h12l3 6v8H3zM3 10h18M6 14h2m8 0h2M5 18v3m14-3v3",
    "M12 21v-9Q3 13 3 5q9-1 9 7 0-10 9-10 0 9-9 10M5 21h14",
    "M2 19h20M4 16a8 8 0 0 1 16 0zM12 8V4m-2 0h4"
  ];
  function icon(d) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg","svg");
    const path = document.createElementNS(svg.namespaceURI,"path");
    svg.setAttribute("viewBox","0 0 24 24");
    svg.setAttribute("aria-hidden","true");
    path.setAttribute("d",d);
    svg.append(path);
    return svg;
  }
  function saveButton(s) {
    const b = el("button","","save");
    b.append(icon("M5 4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17l-7-5-7 5z"));
    b.setAttribute("aria-label","Save " + s.title);
    b.setAttribute("aria-pressed",saved.has(s.id));
    b.onclick = () => {
      if (saved.has(s.id)) saved.delete(s.id);
      else saved.add(s.id);
      b.setAttribute("aria-pressed",saved.has(s.id));
      try { localStorage.setItem(storageKey, JSON.stringify([...saved])); }
      catch { $("loading").hidden=false; $("loading").textContent="Saving is only available until you leave this page."; }
      if (!params.has("skill")) recommendations();
      if (params.has("saved") && !params.has("skill")) { render(); $("saved").focus(); }
    };
    return b;
  }
  const skillURL = id => {
    const query = new URLSearchParams(params);
    query.set("skill",id);
    return "?" + query;
  };
  function skillCard(s) {
    const card=el("article","","skill-card"), row=el("div","","card-top");
    const mark=el("span","","icon");
    mark.append(icon(iconPaths[skills.indexOf(s)]));
    row.append(mark, s.level, saveButton(s));
    const title=el("h2");
    title.append(link(s.title,skillURL(s.id)));
    card.append(row,title,el("p",s.task + "."),el("span",s.practical ? "Try a practical activity" : "Explore skill","card-link"));
    return card;
  }
  // Keep comparisons in this tab. No profile, credentials or device ID required.
  const shortlist = new Set();
  const compareKey = "scholyn.compare.courses.v1";
  try {
    for (const url of JSON.parse(sessionStorage.getItem(compareKey) || "[]")) {
      const item=resources.find(r=>isCourse(r) && r.url===url);
      if (item && shortlist.size < 3) shortlist.add(item);
    }
  } catch { /* Comparing still works when storage is unavailable. */ }
  function toggleComparison(r) {
    if(shortlist.has(r)) shortlist.delete(r);
    else if(shortlist.size<3) shortlist.add(r);
    try { sessionStorage.setItem(compareKey, JSON.stringify([...shortlist].map(x=>x.url))); } catch {}
    compare();
  }
  function compare(){
    const box=$("comparison");
    box.replaceChildren();
    box.hidden=!courses||!shortlist.size;
    for (const button of document.querySelectorAll("[data-compare]")){
      const selected=shortlist.has(resources[Number(button.dataset.compare)]);
      button.setAttribute("aria-pressed",selected);
      button.textContent=selected?"Selected":"Compare";
      button.disabled=!selected && shortlist.size>=3;
    }
    if(box.hidden)return;
    const heading=el("h2","Compare courses ("+shortlist.size+"/3)");
    heading.setAttribute("aria-live","polite");
    box.append(heading);
    const grid=el("div","","compare-grid");
    for(const item of shortlist){
      const col=el("div"), remove=el("button","Remove");
      remove.setAttribute("aria-label","Remove "+item.title+" from comparison");
      remove.onclick=()=>{
        toggleComparison(item);
        ($("comparison").querySelector("button") || $("results").querySelector("[data-compare]") || $("q")).focus();
      };
      col.append(external(item),el("p",provider(item)),el("p",[item.level||"Level not confirmed",item.duration||"Duration not confirmed"].join(" · ")),
        el("p",item.learning||"Cost not confirmed"),el("p",item.certificate||"Certificate not confirmed"),...(item.upgradePrice?[el("p","Optional edX purchase · "+item.upgradePrice)]:[]),remove);
      grid.append(col);
    }
    box.append(grid);
  }
  function recommendations(){
    const box=$("recommendations");
    box.hidden=true;
    if(courses||!saved.size||params.size) return;
    const subjects=[...saved].map(find);
    const score=s=>subjects.reduce((n,other)=>n+Number(other.category===s.category)+
      other.careers.filter(slug=>s.careers.includes(slug)).length,0);
    const picks=skills.filter(s=>!saved.has(s.id)&&score(s)>0).sort((a,b)=>score(b)-score(a)).slice(0,3);
    if(!picks.length)return;
    box.replaceChildren(el("strong","Based on your saved skills"));
    for(const s of picks)box.append(link(s.title,skillURL(s.id)));
    box.hidden=false;
  }
  function courseCard(r) {
    const card=el("article","","course-card");
    const details=el("details");
    details.append(el("summary","Costs and credentials"));
    for(const [key,label] of Object.entries({learning:"Learning",certificate:"Completion record",exam:"Exam",subscription:"Subscription required",availability:"Course access",eligibility:"Eligibility"}))
      details.append(el("p",label + " · " + (r[key] || "Not confirmed")));
    if(r.source==="cs50"){
      details.append(el("p","Optional edX purchase · "+(r.upgradePrice || "Price due for review")+
        ". Local prices, taxes and discounts may vary."));
      if(r.priceSource) details.append(link("Check the price on edX ↗",r.priceSource));
    }
    if(r.terms) details.append(link("Provider requirements ↗",r.terms));
    details.append(el("p","Source checked · "+r.checked));
    const choice=el("button","Compare");
    choice.dataset.compare=resources.indexOf(r);
    choice.setAttribute("aria-label","Compare "+r.title);
    choice.onclick=()=>toggleComparison(r);
    const visit=external(r);
    visit.textContent="View on " + provider(r);
    const selected=r.skills.includes(params.get("for")) ? params.get("for") : r.skills.find(id=>find(id).category===params.get("category"));
    const subject=find(selected || r.skills[0]);
    card.append(el("small",provider(r)),el("h2",r.title),link(subject.title,skillURL(subject.id)),
      el("p",["Online",r.language,r.duration||"Duration not confirmed",r.level||"Level not confirmed"].join(" · ")),
      el("strong",r.learning === "Free access" ? "Free learning access" : "Learning cost not confirmed"),details,visit,choice);
    return card;
  }
  function detail(s) {
    const root=$("detail");
    root.hidden=false;
    document.title=s.title+" · Scholyn Skills";
    const back=new URLSearchParams(params);
    back.delete("skill");
    root.append(link(courses ? "Back to courses" : "Back to skills","?"+back),el("h1",s.title));
    const row=el("div","","card-top");
    row.append(category(s.category)+" · "+s.level,saveButton(s));
    root.append(row,el("p",s.about));
    const task=el("div","","practice"), prompt=el("p"), toggle=el("button");
    function language(hi) {
      prompt.lang=hi?"hi":"en";
      prompt.textContent=hi?s.hindi:s.practice;
      toggle.textContent=hi?"Read in English":"हिन्दी में पढ़ें";
      toggle.lang=hi?"en":"hi";
    }
    language(params.get("language")==="Hindi");
    toggle.onclick=()=>language(prompt.lang!=="hi");
    task.append(el("small","Try it yourself"),el("h2",s.task),prompt,toggle);
    root.append(task);
    function section(title, description, ...items){
      const box=el("section"), links=el("div","","links");
      links.append(...items);
      box.append(el("h2",title),el("p",description),links);
      root.append(box);
    }
    section("Careers to explore","These are ideas to investigate. Check each role’s entry requirements separately.",
      ...s.careers.map(slug=>slugLink("careers",slug)));
    const roles=s.careers.filter(id=>occupations?.[id] && career(id));
    if(roles.length) {
      const codes=el("details","","occupation-codes");
      codes.append(el("summary","Indian occupation codes"));
      codes.append(el("p","India’s National Classification of Occupations (2015) lists examples of related work. A four-digit code covers a family of jobs. The examples show shared tasks and do not establish an exact classification or eligibility."));
      for(const id of roles){
        const role=occupations[id];
        const row=el("div");
        row.append(el("strong",career(id)));
        if(role.scope) row.append(el("p",role.scope+"."));
        const label=role.kind==="family"?"Related family":"Related occupation";
        if (role.profile) {
          const source = el("p");
          source.append(link(role.profile.label + " ↗", role.profile.url));
          row.append(source);
        }
        row.append(link(label+" "+role.code+" · "+role.name+" ↗",role.url));
        codes.append(row);
      }
      root.append(codes);
    }
    const learning=related(s);
    const starter=learning.find(r=>isCourse(r)&&r.level==="Introductory") || learning.find(isCourse);
    if(starter){
      const start=external(starter);
      start.textContent=starter.title+" · "+provider(starter)+" ↗";
      section("A course to try",[starter.duration,starter.level,starter.learning].filter(Boolean).join(" · "),start);
    }
    section("Learn more","Explore the topic with these providers. Confirm current prices and certificate terms before enrolling.",
      ...(starter?[link("Compare online courses","?view=courses&for="+s.id)]:[]),...learning.filter(r=>!isCourse(r)).map(external));
    section("Study routes in India","Explore a related programme and an exam in this field. Confirm the exact admission route with the institution.",
      slugLink("courses",s.program),slugLink("exams",s.exam),link("Check Indian qualifications","https://kaushalverse.ncvet.gov.in/homepage/repository"));
    const ref=s.qualification;
    if(ref && ref.validUntil>=now){
      section("Related Indian qualification",ref.topic+" · NSQF level "+ref.nsqf+" · "+ref.code+
        ". This level belongs to the registered training. The practice activity awards no qualification or job eligibility."+
        " Checked "+ref.checked+". Listed through "+ref.validUntil+".",
        link("National Qualifications Register ↗",ref.url));
    }
    section("Related skills","Try another activity in "+category(s.category)+".",
      ...skills.filter(x=>x.category===s.category&&x!==s).map(x=>link(x.title,skillURL(x.id))));
    root.append(el("p","Learning links open on the provider’s website. Check whether exams or certificates cost extra."));
  }
  $("loading").hidden=true;
  if(params.has("skill") && find(params.get("skill"))) return detail(find(params.get("skill")));
  params.delete("skill");
  if (!courses) params.delete("for");
  if (courses) params.delete("saved");
  $("browser").hidden=false;
  $(courses?"navcourses":"navskills").setAttribute("aria-current","page");
  if(courses) {
    document.title="Online and short courses | Scholyn";
    $("title").textContent="Online & short courses";
    $("kicker").textContent="Course explorer";
    $("subtitle").textContent="Find a course by subject, skill or provider.";
    $("q").placeholder="Search courses or providers";
    $("q").setAttribute("aria-label",$("q").placeholder);
    $("tabs").hidden=$("terms").hidden=false;
    $("saved").hidden=true;
  }
  const filters=[];
  const facet = (key,label,values)=>{
    const wrap=el("label",label);
    const select=el("select");
    select.name=key;
    select.add(new Option("Any",""));
    for(const v of values) select.add(Array.isArray(v)?new Option(v[1],v[0]):new Option(v,v));
    select.value=params.get(key)||"";
    if(!select.value){ select.value=""; params.delete(key); }
    select.onchange=()=>set(key,select.value);
    filters.push(select);
    wrap.append(select);
    $("advanced").append(wrap);
  };
  const unique = list=>[...new Set(list.filter(Boolean))].sort();
  const credential = [["yes","Certificate option"],["statement","Statement of participation"],["unknown","Not confirmed"]];
  if(courses){
    facet("for","Skill",skills.map(s=>[s.id,s.title]));
    facet("provider","Provider",["Harvard CS50","OpenLearn"]);
    facet("level","Course level",["Introductory","Intermediate","Advanced","Not confirmed"]);
  }else{
    facet("topic","Subcategory",unique(skills.map(s=>s.topic)));
    facet("level","Difficulty",["Beginner","Intermediate"]);
    facet("stage","Learner stage",[["6","Class 6–8"],["9","Class 9–10"],["11","Class 11–12"],["18","College or working"]]);
    facet("language","Activity language",["English","Hindi"]);
    facet("practical","Activity type",[["yes","Vocational"],["no","General"]]);
    facet("career","Works toward",unique(skills.flatMap(s=>s.careers)).filter(career).map(c=>[c,career(c)]));
  }
  facet("credential","Credential",credential);
  facet("access","Learning cost",[["free","Free learning access"],["unknown","Cost not confirmed"]]);
  const choices=[{id:"",name:"All"},...categories];
  if(!category(params.get("category"))) params.delete("category");
  for(const c of choices){
    const b=el("button",c.name);
    b.type="button"; b.value=c.id;
    b.onclick=()=>set("category",c.id);
    $("categories").append(b);
  }
  function expand(open){
    $("advanced").hidden=!open;
    $("more-filters").setAttribute("aria-expanded",open);
  }
  expand(filters.some(s=>s.value));
  $("more-filters").onclick=()=>expand($("advanced").hidden);
  $("saved").onclick=()=>set("saved",params.has("saved")?"":"1");
  $("q").value=(params.get("q")||"").slice(0,100);
  $("q").oninput=()=>set("q",$("q").value);
  $("facets").onsubmit=e=>{e.preventDefault();render();};
  let limit=12;
  function set(k,v){
    if(v) params.set(k,v); else params.delete(k);
    limit=12; render();
  }
  $("reset").onclick=()=>{
    for(const k of [...params.keys()]) if(k!=="view") params.delete(k);
    $("facets").reset();
    for(const f of filters) f.value="";
    $("q").value=""; limit=12; render(); $("q").focus();
  };
  $("more").onclick=()=>{ limit+=12; render(); };
  function render(){
    history.replaceState(null,"",location.pathname+(params.size?"?"+params:""));
    const get=k=>params.get(k)||"";
    const match=(key,value)=>!get(key)||get(key)===value;
    const words=get("q").toLowerCase().trim().split(/\s+/);
    const search=values=>words.every(word=>values.join(" ").toLowerCase().includes(word));
    const fits=r=>isCourse(r)&&match("access", r.learning==="Free access"?"free":"unknown") && match("credential",r.credential==="certificate"?"yes":r.credential||"unknown");
    const cat=s=>match("category",s.category);
    for(const b of $("categories").children) b.setAttribute("aria-pressed",get("category")===b.value);
    $("saved").setAttribute("aria-pressed",params.has("saved"));
    const active=filters.filter(f=>f.value).length;
    $("more-filters").lastChild.textContent=active?"Filters ("+active+")":"Filters";
    const matches=courses?resources.filter(isCourse).filter(r=>fits(r)&&match("provider",provider(r))&&
      match("level",r.level||"Not confirmed") && r.skills.some(id=>match("for",id)&&cat(find(id))) &&
      search([r.title,provider(r),...r.skills.map(id=>find(id).title)]))
      :skills.filter(s=>cat(s)&&match("topic",s.topic)&&match("level",s.level)&&s.stage<=Number(get("stage")||18)&&
        match("practical",s.practical?"yes":"no")&&(!get("career")||s.careers.includes(get("career")))&&
        (!params.has("saved")||saved.has(s.id))&&(!get("access")&&!get("credential")||related(s).some(fits))&&
        search([s.title,s.about,s.topic,category(s.category),s.task,s.hindi,...s.careers.map(career)]));
    const noun=courses?"course":"skill";
    $("count").textContent=matches.length+" "+noun+(matches.length===1?"":"s")+(get("for")?" for "+find(get("for"))?.title:"");
    $("reset").hidden=!active&&!get("q")&&!get("category")&&!params.has("saved");
    $("more").hidden=!courses||matches.length<=limit;
    $("results").replaceChildren(...(courses?matches.slice(0,limit).map(courseCard):matches.map(skillCard)));
    recommendations();
    if(courses) compare();
    if(!matches.length) $("results").append(el("p",get("saved")?"No saved skills match. Use the bookmark on a skill to save it.":"No matches. Try a shorter search or clear the filters.","empty"));
  }
  render();
})().catch(()=>{
  document.getElementById("loading").hidden=false;
  document.getElementById("loading").textContent="The library could not load. Check your connection. ";
  const retry=document.createElement("a");
  retry.href=location.href;
  retry.textContent="Try again";
  document.getElementById("loading").append(retry);
});

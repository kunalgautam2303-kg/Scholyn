(async () => {
  "use strict";
  const params = new URLSearchParams(location.search);
  const readPath = params.get("read") || "";
  const institutionKinds = ["College", "University", "Institute"];
  const config = {
    Career: {
      key:"careers", label:"Careers", art:"compass",
      lead:"Find work that interests you. Shortlist roles to explore in more detail.",
      placeholder:"Try engineering, design or a job title",
      quick:["Engineering","Design","Medicine","Management","Law","Architecture"],
      filters:[["field","All career fields"]]
    },
    Course: {
      key:"courses", label:"Courses", art:"books",
      lead:"Start with a subject, then narrow your choices by degree and level.",
      placeholder:"Search by subject or degree",
      quick:["B.Tech","B.Sc.","M.Sc.","B.Des","B.A.","B.Com.","Diploma"],
      filters:[["field","All subjects"],["degree","All degrees"],["level","All levels"]]
    },
    Exam: {
      key:"exams", label:"Exams", art:"exam",
      lead:"Find an exam for your field and check the official notice before you apply.",
      placeholder:"Try JEE, design or medicine",
      quick:["Engineering","Design","Law","Medicine & Healthcare","Management","Architecture"],
      filters:[["field","All fields"],["stage","All stages"]]
    },
    Institution: {
      key:"institutions", label:"Colleges & Universities", art:"campus",
      lead:"Choose a field and location, then visit the institution’s website.",
      placeholder:"Search by name, city or field",
      quick:["Design","Engineering","Medicine & Health","Management","Law","Architecture"],
      filters:[["field","All fields"],["kind","All types"],["state","All states & UTs"]]
    }
  };
  const byPath = {careers:"Career",courses:"Course",exams:"Exam",universities:"Institution"};
  const requested = params.get("type");
  const type = institutionKinds.includes(requested) ? "Institution" :
    requested || (Object.hasOwn(byPath,readPath.split("/")[0]) ? byPath[readPath.split("/")[0]] : "");
  if (!Object.hasOwn(config,type)) return;

  const $ = id => document.getElementById(id);
  const spec = config[type];
  const isCampus = type === "Institution";
  const folder = isCampus ? "universities" : spec.key;
  document.body.className = "directory " + spec.key;
  document.body.replaceChildren($("directory-view").content.cloneNode(true));
  const el = (tag, text = "", className = "") => Object.assign(document.createElement(tag), {textContent:text,className});
  const link = (label,href,cls) => Object.assign(el("a",label,cls),{href});
  const external = (label,href) => /^https?:\/\//i.test(href) ? Object.assign(link(label+" ↗︎",href,"dir-site"),{target:"_blank",rel:"noopener noreferrer"}) : el("span","Link unavailable");
  const options = new Map();
  const query = $("query"), list = $("list"), status = $("status");
  const capital = s => s.charAt(0).toUpperCase()+s.slice(1);
  const clean = s => s.toLowerCase().normalize("NFKD").replace(/[.\u0300-\u036f]/g,"")
    .replace(/[^a-z0-9]+/g," ").trim();
  const compact = s => clean(s).replaceAll(" ","");
  const filterValues = (row,key) => key==="field" ? row.fields : key==="stage" ? row.stages : [row[key]];
  const quickKey = type === "Course" ? "degree" : "field";
  let rows = [], limit = 12, savedOnly = params.get("saved")==="1";
  let storageFailed = false;
  const storageKey = "scholyn.shortlist." + spec.key + ".v1";
  const saved = new Set();
  $("heading").textContent = spec.label;
  document.title = spec.label + " | Scholyn";
  $("lead").textContent = spec.lead;
  $("dir-art").src = "../assets/images/journey/" + spec.art + ".svg";
  $("query-label").textContent = "Search " + spec.label;
  $("search").setAttribute("aria-label","Search " + spec.label);
  $("quick").setAttribute("aria-label",quickKey === "degree" ? "Popular degrees" : "Popular fields");
  const small = matchMedia("(max-width: 510px)");
  const hint = () => { query.placeholder = small.matches ? (isCampus ? "Name or city" : "Search "+spec.key) : spec.placeholder; };
  hint();
  small.addEventListener("change",hint);
  query.value = (params.get("q") || "").slice(0,100);
  function state() {
    const values = new URLSearchParams({type});
    if (query.value.trim()) values.set("q",query.value.trim());
    for (const [key,select] of options) if (select.value) values.set(key,select.value);
    if (savedOnly) values.set("saved","1");
    if (limit>12) values.set("show",limit);
    return values;
  }
  function saveControl(row) {
    const button = el("button","","dir-pin");
    function sync() {
      const active = saved.has(row.id);
      button.setAttribute("aria-pressed",active);
      button.title = (active ? "Remove from shortlist" : "Add to shortlist") + " · " + row.title;
      button.setAttribute("aria-label",button.title);
    }
    sync();
    button.onclick = () => {
      if (saved.has(row.id)) saved.delete(row.id);
      else saved.add(row.id);
      try { localStorage.setItem(storageKey,JSON.stringify([...saved])); }
      catch { storageFailed = true; }
      sync();
      $("saved-count").textContent = saved.size;
      $("dir-alert").textContent = row.title + (saved.has(row.id) ? " added." : " removed.") +
        (storageFailed ? " Saving is limited to this page." : "");
      if (savedOnly && $("guide").hidden) {
        render();
        ($("list").querySelector("button") || $("saved")).focus();
      }
    };
    return button;
  }
  function controls() {
    for (const [key,label] of spec.filters) {
      const values = [...new Set(rows.flatMap(row => filterValues(row,key)).filter(Boolean))]
        .sort((a,b)=>a.localeCompare(b,"en"));
      const select = el("select");
      select.id = isCampus && key==="kind" ? "institution-kind" : key;
      select.setAttribute("aria-label",label);
      select.add(new Option(label,""));
      for (const value of values) select.add(new Option(capital(value),value));
      const initial = key==="kind" && institutionKinds.includes(requested) ? requested : params.get(key);
      select.value = values.find(v => compact(v)===compact(initial || "")) || "";
      options.set(key,select);
      select.onchange = () => {
        if ([...select.options].some(o => compact(o.value)===compact(query.value))) query.value = "";
        update();
      };
      $("selectors").append(select);
    }
    for (const value of spec.quick) {
      const target = options.get(quickKey);
      if (![...target.options].some(o=>o.value===value)) continue;
      const btn = el("button",value);
      btn.type = "button";
      btn.value = value;
      btn.onclick = () => { target.value = target.value===value ? "" : value; target.onchange(); };
      $("quick").append(btn);
    }
    $("saved").onclick = () => {
      if (!$("guide").hidden) {
        const next = new URLSearchParams({type,saved:"1"});
        location.href = "?" + next;
        return;
      }
      savedOnly = !savedOnly;
      if (savedOnly) clearFilters();
      update();
    };
    $("reset").onclick = reset;
    $("more").onclick = () => {
      const before = limit;
      limit += 12;
      refresh();
      list.querySelectorAll(".dir-item")[before]?.querySelector("a,button")?.focus();
    };
    $("search").onsubmit = e => {e.preventDefault(); update(); status.scrollIntoView({block:"nearest"});};
    query.oninput = update;
  }
  function clearFilters() {
    query.value = "";
    for (const select of options.values()) select.value = "";
  }
  function reset() {
    clearFilters();
    savedOnly = false;
    update();
    query.focus();
  }
  function update() { limit = 12; refresh(); }
  function refresh() {
    history.replaceState(null,"","?" + state());
    render();
  }
  function related(row) {
    const filters = new URLSearchParams({type});
    if (row.degree && row.degree!=="Field overview") filters.set("degree",row.degree);
    else filters.set("field",row.fields[0]);
    return link("Explore more in "+(filters.get("degree") || row.fields[0])+" →","?"+filters,"dir-back");
  }
  function card(row) {
    const item = el("article","","dir-item");
    const details = el("div","","dir-info");
    const route = state();
    route.set("read",folder+"/"+row.id+"/");
    const title = el("h3");
    if (isCampus) {
      item.append(el("small",row.kind,"dir-tag"));
      title.textContent = row.title;
      details.append(title,el("p",[row.city,row.state].filter(Boolean).join(" · "),"dir-location"));
      if (row.url) details.append(external(row.campus && !row.direct ? "Official campus list" : "Official website",row.url));
      else details.append(external("Check AISHE directory","https://dashboard.aishe.gov.in/hedirectory/"));
    } else {
      const open=link(row.title,"?"+route,"dir-open");
      open.setAttribute("aria-label",row.title);
      title.append(open);
      if (row.supplement) details.append(el("small",row.kind,"dir-format"));
      if (type === "Career") {
        item.append(el("small",row.fields.join(" · "),"dir-tag"));
        details.append(title,el("p",capital(row.note).replace(/\.?$/, ".")));
      } else if (type === "Exam") {
        const meta = el("div","","exam-meta");
        meta.append(el("small",row.fields.join(" · ")),el("span",row.level));
        details.append(title,el("p",row.note));
        item.append(meta);
        if (row.url) details.append(external("Official website",row.url));
      } else {
        details.append(title,el("p",[row.fields.join(" · "),row.level].join(" · ")));
      }
    }
    item.append(details,saveControl(row));
    return item;
  }
  function render() {
    let text = clean(query.value);
    if (type==="Course") {
      text=text.replace(/^(master|bachelor) of (science|technology|design|arts|commerce)\b/,(_,level,subject)=>
        level[0]+({science:"sc",technology:"tech",design:"des",arts:"a",commerce:"com"})[subject])
        .replace(/^([bm]) (sc|des|com|tech|pharm|arch|ed)\b/,"$1$2").replace(/^(msc|bsc|bdes|mdes|btech|mtech) in /,"$1 ");
    }
    const words = text.split(" ").filter(Boolean);
    const selected = [...options].filter(([,control])=>control.value);
    const degree = options.get("degree");
    const degreeQuery = degree && [...degree.options].find(o=>o.value && compact(o.value)===compact(text))?.value;
    const fieldQuery = [...options.get("field").options].find(o=>o.value && compact(o.value)===compact(text))?.value;
    const matches = rows.filter(r =>
      (!savedOnly || saved.has(r.id)) &&
      selected.every(([key,control]) => filterValues(r,key).includes(control.value)) &&
      (degreeQuery ? degreeQuery===r.degree : fieldQuery ? r.fields.includes(fieldQuery) : words.every(word => r.terms.includes(word)) || (text.length>=3 && r.name.replaceAll(" ","").includes(text.replaceAll(" ",""))))
    );
    const rank = r => r.name===text ? 0 : r.name.startsWith(text) ? 1 : r.name.includes(text) ? 2 : 3;
    if (type==="Course") {
      const order = [...spec.quick,...new Set(rows.map(r=>r.degree))];
      const priority = r=>r.kind==="Programme listing" ? 2 : r.supplement ? 1 : 0;
      matches.sort((a,b)=>order.indexOf(a.degree)-order.indexOf(b.degree) || rank(a)-rank(b) || priority(a)-priority(b));
    } else if (text) matches.sort((a,b)=>rank(a)-rank(b));
    $("saved").setAttribute("aria-pressed",savedOnly);
    $("saved-count").textContent = saved.size;
    for (const btn of $("quick").children)
      btn.setAttribute("aria-pressed",options.get(quickKey).value===btn.value);
    $("reset").hidden = !(text || query.value || savedOnly || selected.length);
    const count = matches.length;
    status.textContent = (savedOnly ? "Shortlist · " : "") + count + (count===1?" result":" results") +
      (query.value.trim() ? " for “"+query.value.trim()+"”" : "");
    list.replaceChildren();
    $("more").hidden = count<=limit;
    if (!count) {
      const empty = el("div","","dir-empty");
      empty.append(el("h2",savedOnly && !saved.size ? "Your shortlist is empty" : "No matches here"),
        el("p",savedOnly && !saved.size ? "Use the bookmark on a result to save it on this device." : "Try a shorter search or clear a filter."));
      const clear = el("button","Show all "+spec.label.toLowerCase());
      clear.onclick = reset;
      empty.append(clear);
      list.append(empty);
      return;
    }
    let group, previous = "";
    for (const row of matches.slice(0,limit)) {
      if (!group || (type==="Course" && previous!==row.degree)) {
        previous = row.degree;
        if (previous) list.append(el("h2",previous,"dir-degree"));
        group = el("div","","dir-results");
        list.append(group);
      }
      group.append(card(row));
    }
  }
  async function readingData(row) {
    const json=async file=>{
      const res=await fetch("../assets/"+file+".json");
      if(!res.ok) throw Error(file);
      return res.json();
    };
    if(type==="Course"){
      const [mod,refs,subjects]=await Promise.all([import("./course-guide.js"),json("programme-references"),json("study-activities")]);
      return mod.courseGuide(row,refs,subjects);
    }
    if(type==="Career"){
      const [mod,pages,activities]=await Promise.all([import("./career-guide.js"),json("nco-pages"),json("work-activities")]);
      return mod.careerGuide(row,pages,activities);
    }
    return (await import("./exam-guide.js")).examGuide(row);
  }

  function actionPlan(row, tasks) {
    const panel=el("section","","study-plan");
    const count=el("small");
    panel.append(el("h2",type==="Exam"?"Application checklist":"Your next steps"),count);
    const key="scholyn.plan."+spec.key+"."+row.id+".v1";
    let done=[];
    try {
      const stored=JSON.parse(localStorage.getItem(key));
      if(Array.isArray(stored)) done=tasks.filter(t=>stored.includes(t));
    } catch { storageFailed=true; }
    function progress(){
      count.textContent=done.length+" of "+tasks.length+" complete · "+(storageFailed?"This page only":"Saved on this device");
    }
    progress();
    for(const task of tasks){
      const label=el("label");
      const input=Object.assign(el("input"),{type:"checkbox",checked:done.includes(task)});
      input.onchange=()=>{
        done=input.checked ? [...done,task] : done.filter(t=>t!==task);
        try { localStorage.setItem(key,JSON.stringify(done)); } catch {storageFailed=true;}
        progress();
      };
      label.append(input,el("span",task));
      panel.append(label);
    }
    return panel;
  }

  function alternatives(row) {
    const box=el("section","","study-related");
    const relevant=rows.filter(r=>r!==row && (row.degree && row.degree===r.degree || r.fields.some(f=>row.fields.includes(f))));
    const score=r=>(row.degree && row.degree===r.degree?6:0)+(row.note && row.note===r.note?6:0)+
      (row.level && r.level===row.level?1:0)+r.fields.filter(f=>row.fields.includes(f)).length*2+
      r.name.split(" ").filter(w=>w.length>3 && row.name.split(" ").includes(w)).length;
    const top=relevant.map(r=>[r,score(r)]).sort((a,b)=>b[1]-a[1]).slice(0,3);
    if(top.length){
      box.append(el("h2","Similar "+spec.label.toLowerCase()));
      for(const [r] of top){
        const route=state();
        route.set("read",folder+"/"+r.id+"/");
        box.append(link(r.title+" →","?"+route));
      }
    }
    box.append(related(row));
    return box;
  }

  function displayGuide(row,guide,{lead,sections,links,tasks,reviewed}) {
    const intro=el("div","","study-intro");
    const art=el("img");
    art.src=$("dir-art").src;
    art.alt="";
    intro.append(el("p",lead),art);
    const stamps=el("div","","study-meta");
    for(const fact of [row.degree,row.level,...row.fields,row.code && "NCO "+row.code,reviewed && "Reviewed "+reviewed,row.kind].filter(Boolean)){
      stamps.append(el("span",fact));
    }
    const grid=el("div","","study-grid"), body=el("div","","study-text"), side=el("aside","","study-side");
    side.setAttribute("aria-label","Resources and next steps");
    const boxes=[];
    const controls=el("div","","study-controls");
    const expand=el("button","Expand all");
    controls.append(el("h2",({Career:"Working in this field",Course:"Study guide",Exam:"Exam guide"})[type]),expand);
    body.append(controls);
    for(const [heading,...paragraphs] of sections){
      const box=el("details");
      box.open=boxes.length===0;
      box.append(el("summary",heading));
      for(const text of paragraphs) box.append(typeof text==="string"?el("p",text):text);
      body.append(box);
      boxes.push(box);
    }
    const toggle=()=>{expand.textContent=boxes.every(b=>b.open)?"Collapse all":"Expand all";};
    for(const box of boxes) box.ontoggle=toggle;
    expand.onclick=()=>{
      const open=!boxes.every(b=>b.open);
      for(const box of boxes)box.open=open;
      toggle();
    };
    const sources=el("section","","study-sources");
    sources.append(el("h2",type==="Exam"?"Official notices":"Sources and checks"));
    for(const [name,url] of links)sources.append(external(name,url));
    if(links.length)side.append(sources);
    side.append(actionPlan(row,tasks),alternatives(row));
    grid.append(body,side);
    guide.append(stamps,intro,grid);
  }

  async function editorial(row) {
    if(type==="Exam"){
      const {hasRoute,routeGuide}=await import("./exam-guide.js");
      if(hasRoute(row))return routeGuide(row);
    }
    const response = await fetch("../"+folder+"/"+row.id+"/");
    if (!response.ok) throw Error();
    const doc = new DOMParser().parseFromString(await response.text(),"text/html");
    const main=doc.querySelector("main");
    if(!main)throw Error();
    const sections=[], links=new Map();
    if(row.url)links.set(row.url,"Official website");
    const normalise=value=>type==="Exam" ? (window.scholynDirectoryData?.official(value) || value) : value;
    const scope=main.querySelector(".course-evidence-scope")?.textContent.trim();
    let lead="";
    // Only reconstruct text and safe external links. Never inject fetched markup.
    for(const section of main.querySelectorAll("section")){
      const heading=section.querySelector("h2");
      if(!heading || heading.closest("section")!==section ||
        /related guidance|save your next steps|which government\/public institutions/i.test(heading.textContent))continue;
      const values=[];
      for(const node of section.querySelectorAll("h3,p,li,summary,tr,a[href]")){
        if(node.closest("nav,form,aside,section")!==section || node.querySelector("p,ul,ol")) continue;
        const text=normalise(node.textContent.trim().replace(/\s+/g," "));
        if(!text)continue;
        if(node.matches("a")){
          const url=normalise(node.getAttribute("href"));
          if(/^https:\/\//i.test(url)){
            if(!links.has(url))links.set(url,text);
            values.push(external(text,url));
          }
        } else if(!node.querySelector("a[href]") || node.textContent.trim()!==node.querySelector("a[href]").textContent.trim()){
          if(!lead && node.matches("p") && text.length>45){lead=text;continue;}
          values.push(el(node.matches("summary,h3")?"strong":"p",node.matches("tr")?[...node.cells].map(c=>c.textContent).join(" · "):text));
        }
      }
      if(values.length)sections.push([heading.textContent.trim(),...values]);
    }
    if(!sections.length)throw Error();
    if(scope)sections.splice(1,0,["Which programme this guide covers",scope]);
    const tasks={
      Course:["Check the qualification and entry route","Compare modules, practical work and duration","Confirm the full cost and award recognition"],
      Career:["Identify two daily responsibilities","Check the training route and entry requirements","Ask a practitioner about work and progression"],
      Exam:["Read the latest notice and check eligibility","Record application, payment and exam dates","Practise a timed paper and review mistakes"]
    }[type];
    return {lead:lead || row.note || row.title,sections,links:[...links].slice(0,2).map(([url,name])=>[name,url]),tasks,
      reviewed:main.querySelector("header time")?.dateTime};
  }

  async function openGuide(row) {
    const guide=$("guide");
    $("browse").hidden=true;
    guide.hidden=false;
    guide.append(link("← Back to "+spec.label,"?"+state(),"dir-back"),el("h1",row.title),saveControl(row));
    document.title=row.title+" | Scholyn";
    if(isCampus){
      guide.append(el("p",[row.city,row.state].filter(Boolean).join(" · ")));
      guide.append(row.url ? external(row.campus && !row.direct ? "Official campus list":"Official website",row.url) :
        external("Check AISHE directory","https://dashboard.aishe.gov.in/hedirectory/"));
      return;
    }
    const pending=el("p","Loading guide…");
    pending.setAttribute("role","status");
    guide.append(pending);
    try {
      const data=await (row.supplement?readingData(row):editorial(row));
      displayGuide(row,guide,data);
    } catch {
      const notice=el("p","Guide unavailable. Check your connection and ");
      notice.append(link("try again",location.href,"dir-back"));
      notice.setAttribute("role","alert");
      guide.append(notice);
      if(row.url)guide.append(external(row.source||"Official website",row.url));
    } finally {pending.remove();}
  }
  try {
    const response = await fetch("../assets/directory-"+spec.key+".json");
    if (!response.ok) throw Error();
    const today = new Date().toISOString().slice(0,10);
    rows = (await response.json()).filter(row=>/^[\w-]+$/.test(row.id) && (!row.due || row.due>=today));
    if (!rows.length) throw Error();
    const partial = !window.scholynDirectoryData || await window.scholynDirectoryData.expand(type,rows);
    if (partial) {
      const notice=el("p","Some listings could not load. ");
      notice.append(link("Retry",location.href,"dir-back"));
      $("search").after(notice);
    }
    const collator=new Intl.Collator("en");
    rows.sort((a,b)=>Number(!!a.supplement)-Number(!!b.supplement) || collator.compare(a.title,b.title));
    for (const row of rows) {
      row.name = clean(row.title);
      row.terms = clean([row.title,row.keywords,...row.fields,row.degree,row.level,row.note,...(row.stages || []),
        row.city,row.state,row.kind].filter(Boolean).join(" "));
    }
    try {
      for(const id of JSON.parse(localStorage.getItem(storageKey)||"[]")){
        const hit=rows.find(r=>r.id===id || r.aliases?.includes(id));
        if(hit)saved.add(hit.id);
      }
    } catch { storageFailed = true; }
    $("saved-count").textContent = saved.size;
    limit = Math.min(Math.max(12,Math.floor(Number(params.get("show")) || 12)),Math.max(12,rows.length));
    controls();
    if (readPath) {
      const row = rows.find(r=>[r.id,...(r.aliases || [])].some(id=>readPath===folder+"/"+id+"/"));
      if (row) return await openGuide(row);
      $("dir-alert").textContent = "This guide is unavailable in this section.";
    }
    if (isCampus) $("dir-note").textContent = "Fields reflect the institution’s name or listed programmes. Check the teaching campus and current intake on its official site. AISHE is a directory fallback.";
    if (type==="Course") $("dir-note").textContent = "Programme listings identify subjects found in institution records. Availability varies by campus and admission year.";
    if (type==="Career") $("dir-note").textContent = "Occupation listings use India’s National Classification of Occupations. They describe roles, not current job vacancies.";
    if (type==="Exam") $("dir-note").textContent = "Check dates, eligibility and registration on the official exam website.";
    $("dir-note").append(el("p","Your shortlist is saved in this browser on this device."));
    render();
  } catch {
    const alert = $("dir-alert");
    status.textContent = "";
    alert.replaceChildren("Unable to load "+spec.label.toLowerCase()+". ",link("Try again",location.href), " · ", link("Return home","../"));
  }
})();

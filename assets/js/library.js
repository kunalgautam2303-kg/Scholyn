// Discover library UI. The selected feed owns search, filters, comparison and guide routes.
const $ = id => document.getElementById(id);
const count = n => n.toLocaleString("en-IN");
const paths = {
  shield:"M12 2 3 6v6q0 6 9 10 9-4 9-10V6ZM8 12l3 3 5-6",
  search:"M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6",
  grid:"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  list:"M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h13",
  filters:"M3 6h4m4 0h10M7 4h4v4H7zM3 17h10m4 0h4m-8-2h4v4h-4z",
  close:"M5 5l14 14M19 5 5 19", bookmark:"M5 21V4q0-2 2-2h10q2 0 2 2v17l-7-5Z",
  compare:"M5 8a2.5 2.5 0 1 1 .01 0V16a3 3 0 0 0 3 3h3l-3-3m3 3-3 3M19 16a2.5 2.5 0 1 1-.01 0V8a3 3 0 0 0-3-3h-3l3-3m-3 3 3 3",
  route:"M5 3v13a2.5 2.5 0 1 0 .01 0m0 0q14 0 14-8a2.5 2.5 0 1 1 .01 0",
  chip:"M5 5h14v14H5ZM9 9h6v6H9ZM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3",
  heart:"M12 21 3 12C-2 5 7 0 12 6c5-6 14-1 9 6ZM3 12h5l2-4 4 8 2-4h5",
  scale:"M12 2v19M6 21h12M3 6l18-2M5 6l-4 9q4 4 8 0Zm14-2-4 9q4 4 8 0Z",
  pen:"M3 3l14 4 4 9-5 5-9-4ZM3 3l8 8m3 2a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM13 20l7-7",
  bag:"M2 7h20v14H2ZM8 7V3h8v4M2 12q10 4 20 0M12 12v4",
  tool:"M14 3a6 6 0 0 0-5 8L2 18l4 4 7-7a6 6 0 0 0 8-7l-4 4-5-5 4-4Z",
  flask:"M8 3h8m-6 0v7L3 20q0 1 1 1h16q1 0 1-1l-7-10V3M7 15h10",
  palette:"M12 22a10 10 0 1 1 10-10q0 4-5 3-5-1-3 4 1 3-2 3ZM6 12h1m1-5h1m4-1h1m3 4h1",
  bank:"M2 8l10-6 10 6ZM5 11v7m5-7v7m5-7v7m4-7v7M2 21h20",
  book:"M12 6Q7 3 2 4v15q5-1 10 2 5-3 10-2V4q-5-1-10 2v15",
  lab:"M7 3h6v10H7ZM9 16h2m2-9q7 0 7 7t-7 7H3m0-4h4",
  sigma:"M19 6V3H5l9 9-9 9h14v-3", spark:"M9 3l2 7 6 2-6 2-2 7-2-7-6-2 6-2ZM19 2v6m-3-3h6m-3 11v6m-3-3h6",
  compass:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM7 17l3-7 7-3-3 7Z",
  stethoscope:"M5 3H2v5a6 6 0 1 0 12 0V3h-3M8 14v2a6 6 0 1 0 12 0v-4a2 2 0 1 0-.01 0"
};
function icon(name) {
  const ns="http://www.w3.org/2000/svg";
  const svg=document.createElementNS(ns,"svg"), path=document.createElementNS(ns,"path");
  svg.setAttribute("viewBox","0 0 24 24");
  svg.setAttribute("aria-hidden","true");
  path.setAttribute("d",paths[name]);
  svg.append(path);
  return svg;
}
const themes = {
  Career:{
    tiles:["Engineering","Maths & Statistics","Performing Arts","Design","Medicine","Law"],
    icons:["chip","sigma","spark","compass","stethoscope","scale"],
    try:["Actuary","UX Designer","Aerospace","Lawyer"],
    first:["Actuary","UX Designer","Actuarial Analyst","Management Consultant","Aerospace Engineer","Lawyer","Actor","Data Scientist","Product Designer","Cloud Solutions Architect"],
    steps:["Work","Skills","Training"]
  },
  Course:{
    tiles:["B.Tech","B.Sc.","B.Des","B.Com.","B.A.","M.Sc."],
    icons:["tool","flask","palette","bank","book","lab"],
    try:["B.Tech","Aeronautical","B.Des","Economics"],
    first:["B.Tech Computer Science","B.Des Product Design","M.Sc. Physics","B.Sc. Physics","B.A. (Hons.) Economics","B.Des Graphic Design"],
    steps:["Subjects","Entry","Projects"]
  },
  Exam:{
    tiles:["Engineering","Defence & Public Services","Medicine & Healthcare","Law","Design","Management"],
    icons:["chip","shield","heart","scale","pen","bag"],
    try:["JEE Main","NEET UG","CLAT","IPMAT"],
    first:["JEE Main","NEET UG","CLAT","AFCAT","UCEED","IPMAT","CAT","GATE","CEED","JEE Advanced"],
    steps:["Eligibility","Notice","Practice"]
  }
};
// Suggestions by topic only. There is no inference of admission eligibility.
const interests = [
  ["PCM",/engineering|architecture|math|statistic|physics|chemistry|computer|data science|technology|aviation|actuarial|technical|electrical|machinery/i],
  ["PCB",/medic|health|biolog|agri|biotech|life science|veterinary|pharm|environment|food|psychology|nurs|botany|zoology/i],
  ["Commerce",/commerc|account|financ|management|market|econom|business|bank|sales|entrepreneur|actuarial/i],
  ["Arts",/art[s ]|design|humanities|law|social science|language|history|film|literature|media|education|psychology|civil service|animation|geography/i],
  ["Vocational",/vocational|trades|manufacturing|craft|construction|machinery|technician|diploma|certificate/i]
];
const labels={field:"Subject / Field",degree:"Degree",stage:"Exam stage",level:"Study level",format:"Profile type",interest:"Student stream"};
const pressed=(button,value)=>button.setAttribute("aria-pressed",String(value));

export async function createLibrary(ctx) {
  const {type,rows,spec,params,options,quickKey,filterValues,el,link,external,saveControl,saved,update,refresh,state,reset,resource,today,controls,loadGuide,showSaved}=ctx;
  const theme=themes[type], query=$("query"), list=$("list"), panel=$("panel"), mobile=$("mobileFilterModal");
  const types=Object.keys(themes);
  let alphabetical=params.get("sort")==="az", compact=params.get("view")==="list";
  const button=(text,action,cls="")=>Object.assign(el("button",text,cls),{type:"button",onclick:action});
  function tool(name,label,action) {
    const btn=button("",action,"lib-tool");
    btn.title=label;
    btn.setAttribute("aria-label",label);
    btn.append(icon(name));
    return btn;
  }
  for (const target of document.querySelectorAll("[data-icon]")) target.prepend(icon(target.dataset.icon));
  $("count-"+type).parentElement.setAttribute("aria-current","page");
  $("count-"+type).textContent=count(rows.length);
  $("lib-label").textContent="Scholyn Discover · "+spec.label;
  $("lib-total").textContent=count(rows.length)+" entries";
  $("lib-by").textContent=type==="Course"?"by degree":"by field";
  resource("library-counts").then(data=>{
    for (const key of types) if(key!==type){
      const {total,expiry}=data[key];
      const expired=Object.entries(expiry).reduce((n,[date,size])=>n+(date<today?size:0),0);
      $("count-"+key).textContent=count(total-expired);
    }
  }).catch(()=>{}); // The active catalogue remains usable when a tab count is unavailable.
  const activities=type==="Exam"?null:await resource(type==="Career"?"work-activities":"study-activities").catch(()=>null);
  const subjects=type==="Course" && activities?.map(([pattern,focus])=>[new RegExp(pattern,"i"),focus]);
  for (const row of rows) {
    const topics=[...row.fields,row.title].join(" ");
    row.interest=interests.filter(([,re])=>re.test(topics)).map(([key])=>key);
    row.format=row.kind || type+" guide";
    const index=theme.first.indexOf(row.title);
    row.priority=index>=0 ? index : row.kind==="Programme listing" ? 102 : row.supplement ? 101 : 100;
  }
  controls();
  const facets=[];
  function choice(key,value,tile) {
    const select=options.get(key);
    const btn=button("",()=>{
      select.value=select.value===value ? "" : value;
      select.onchange();
    },tile?"lib-tile":"lib-option");
    btn.value=value;
    const total=el("small");
    if(tile) btn.append(icon(tile));
    btn.append(el("span",value||"All"),total);
    facets.push({key,value,btn,total,tile});
    return btn;
  }
  $("quick").append(choice(quickKey,"","grid"));
  theme.tiles.forEach((value,i)=>$("quick").append(choice(quickKey,value,theme.icons[i])));
  $("suggestions").append("Try ");
  for (const term of theme.try) $("suggestions").append(button(term,()=>{
    query.value=term; update(); query.focus(); query.select();
  }));
  for (const [key,select] of options) {
    const block=el("details","","lib-filter"), body=el("div");
    block.open=true;
    block.append(el("summary",labels[key]),body);
    const all=Array.from(select.options,o=>o.value);
    const visible=key===quickKey?["",...theme.tiles]:key==="field"?
      ["","Engineering","Design","Science","Medicine & Health","Commerce","Humanities"]:all;
    if (all.length>visible.length){
      body.append(select);
      select.setAttribute("aria-label",labels[key]);
    } else select.remove();
    const group=el("div","",key==="interest"?"lib-interests":(key===quickKey||key==="field")?"lib-radio":"lib-stage");
    for(const value of visible) group.append(choice(key,value));
    body.append(group);
    if(key==="interest")body.append(el("p","Suggestions by topic only. Check entry requirements in the guide."));
    $("selectors").append(block);
  }
  const desktop=matchMedia("(min-width:1024px)");
  $("open-filters").onclick=()=>{
    mobile.querySelector("footer").before($("selectors"));
    mobile.showModal();
  };
  mobile.onclose=()=>$("rail").append($("selectors"));
  mobile.querySelector("header button").onclick=$("apply").onclick=()=>mobile.close();
  desktop.onchange=()=>{if(desktop.matches)mobile.close();};
  $("mobile-clear").onclick=reset;
  for(const dialog of [mobile,panel])dialog.onclick=e=>{
    if(e.target!==dialog) return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom)dialog.close();
  };
  document.addEventListener("keydown",e=>{
    if(e.key!=="/"||e.altKey||e.metaKey||e.ctrlKey||panel.open||mobile.open||$("browse").hidden||e.target.closest("input,select,textarea,[contenteditable]"))return;
    e.preventDefault();
    query.focus();query.select();
  });
  $("alpha").onclick=()=>{alphabetical=true;refresh();};
  $("featured").onclick=()=>{alphabetical=false;refresh();};
  $("grid").onclick=()=>{compact=false;refresh();};
  $("compact").onclick=()=>{compact=true;refresh();};
  function writeState(values) {
    if(alphabetical)values.set("sort","az");
    if(compact)values.set("view","list");
  }
  const collator=new Intl.Collator("en",{numeric:true});
  function syncFilters({matches,candidates,selected,rank,text,savedOnly}) {
    pressed($("alpha"),alphabetical);pressed($("featured"),!alphabetical);
    pressed($("compact"),compact);pressed($("grid"),!compact);
    list.classList.toggle("compact",compact);
    matches.sort((a,b)=>alphabetical?collator.compare(a.title,b.title):
      (text && rank(a)-rank(b)) || a.priority-b.priority);
    const counts=new Map();
    for (const key of options.keys()) {
      const totals=new Map([["",0]]);
      const other=selected.filter(([k])=>k!==key);
      for (const r of candidates) {
        if(!other.every(([k,s])=>filterValues(r,k).includes(s.value)))continue;
        totals.set("",totals.get("")+1);
        for(const v of filterValues(r,key)) totals.set(v,(totals.get(v)||0)+1);
      }
      counts.set(key,totals);
    }
    for (const {key,value,btn,total} of facets) {
      const n=counts.get(key).get(value)||0;
      total.textContent=count(n);
      pressed(btn,options.get(key).value===value);
    }
    $("apply").textContent="Show "+count(matches.length)+" "+(matches.length===1?"result":"results");
    const area=$("active-filters");
    area.replaceChildren($("reset"));
    function chip(label,action) {
      const btn=button(label+" ×",action);
      btn.setAttribute("aria-label","Remove "+label);
      area.insertBefore(btn,$("reset"));
    }
    if(savedOnly)chip("Shortlisted",()=>showSaved(false));
    if(query.value)chip(query.value,()=>{query.value="";update();});
    for(const [,select] of selected)chip(select.value,()=>{select.value="";update();});
    area.hidden=area.children.length===1;
  }
  function route(row,key=type) {
    const search=key===type?state():new URLSearchParams({type:key});
    search.set("read",key.toLowerCase()+"s/"+row.id+"/");
    return "?"+search;
  }
  function initials(row) {
    const parts=row.title.replace(/[.]/g,"").match(/[a-z0-9]+/ig)||[];
    return el("span",(parts.length>1 ? parts[0][0]+parts[1][0] : row.title.slice(0,2)).toUpperCase(),"lib-initial");
  }
  function summary(row) {
    if(row.summary)return row.summary;
    if(row.code)return activities?.work?.[row.code.slice(0,3)] || row.note;
    if(row.note)return row.note[0].toUpperCase()+row.note.slice(1);
    const subject=row.title.replace(row.degree,"").trim();
    const topic=subjects?.find(([re])=>re.test(subject)) || subjects?.find(([re])=>re.test(row.fields.join(" ")));
    return topic ? topic[1] : "Compare the syllabus, entry route and practical work for "+row.title+".";
  }
  const stage=row=>row.level || (row.code?"Occupation":"Career guide");
  const meta=row=>row.fields.join(" · ");
  function facts(row) {
    return [["Field",meta(row)], ...(type==="Course"?[["Degree",row.degree],["Level",row.level]]:
      type==="Career"?[["Profile",row.format],[row.code?"NCO code":"Focus",row.code||row.note]]:
      [["Stage",row.stages.join(" / ")],["Entry route",row.level]]),
      ["Reference",row.source || (row.url?new URL(row.url).hostname:"See guide sources")]];
  }
  function draw(visible,degreeQuery) {
    const degree=options.get("degree")?.value||degreeQuery;
    if(degree)list.append(el("h2",degree,"dir-degree"));
    const grid=el("div","","lib-cards");
    for(const row of visible){
      const card=el("article","","dir-item");
      const sheet=button("",()=>preview(row),"lib-sheet");
      sheet.setAttribute("aria-label","Preview "+row.title);
      sheet.setAttribute("aria-haspopup","dialog");
      const paper=el("span","","lib-paper"), top=el("span","","lib-top");
      top.append(initials(row),el("span",stage(row),"lib-badge"));
      const steps=el("span","","lib-steps");
      steps.append(icon("route"),theme.steps.join(" → "));
      paper.append(top,el("strong",row.title),el("span",summary(row),"lib-copy"),steps);
      sheet.append(paper,el("span","Preview ↗","lib-peek"),el("span","Preview","lib-preview-label"));
      const info=el("div","","lib-info"), title=el("h3");
      const open=link(row.title,route(row),"dir-open");
      open.setAttribute("aria-label",row.title);
      title.append(open);
      info.append(title,el("span",meta(row)));
      const actions=el("div","","lib-actions");
      actions.append(compareControl(row),saveControl(row));
      card.append(sheet,info,actions);
      grid.append(card);
    }
    list.append(grid);
  }

  function openPanel(title,mode) {
    panel.className=mode;
    const head=el("header"), heading=el("h2",title);
    heading.id="panel-title";
    head.append(heading,tool("close","Close",()=>panel.close()));
    const body=el("div","","lib-content"), foot=el("footer");
    panel.replaceChildren(head,body,foot);
    if(!panel.open)panel.showModal();
    else head.querySelector("button").focus();
    panel.scrollTop=0;
    return {body,foot};
  }
  async function preview(row) {
    const {body,foot}=openPanel(row.title,"profile");
    const line=el("div","","lib-top");
    line.append(initials(row),el("strong",spec.label+" · "+stage(row)));
    const lead=el("p",summary(row)), details=el("dl");
    for(const [key,value] of facts(row)) {
      const pair=el("div");
      pair.append(el("dt",key),el("dd",value));
      details.append(pair);
    }
    const next=el("div","Loading guide…");
    next.setAttribute("role","status");
    body.append(line,lead,details,next);
    foot.append(link("Open full guide →",route(row),"solid"),compareControl(row),saveControl(row));
    try {
      const data=await loadGuide(row);
      if(!body.isConnected)return;
      if(data.lead)lead.textContent=data.lead;
      const steps=el("ol");
      for(const task of data.tasks)steps.append(el("li",task));
      next.replaceChildren(el("h3","Your next steps"),steps,el("h3","Sources and checks"));
      for(const [name,url] of data.links)next.append(external(name,url));
    } catch {
      next.textContent="Couldn’t load the preview. Open the full guide to try again.";
      if(row.url)next.append(external(row.source||"Official website",row.url));
    }
  }

  const chosen=new Map(), tray=$("compare-tray");
  function compareControl(row) {
    const btn=tool("compare","Compare "+row.title,()=>{
      if(chosen.has(row.id))chosen.delete(row.id);
      else if(chosen.size<3)chosen.set(row.id,row);
      syncComparison();
    });
    btn.dataset.compare=row.id;
    pressed(btn,chosen.has(row.id));
    btn.disabled=chosen.size===3&&!chosen.has(row.id);
    if(btn.disabled)btn.title="Remove a selection to compare another";
    return btn;
  }
  function syncComparison() {
    for(const btn of document.querySelectorAll("[data-compare]")) {
      const active=chosen.has(btn.dataset.compare);
      pressed(btn,active);
      btn.disabled=!active&&chosen.size===3;
      btn.title=btn.disabled?"Remove a selection to compare another":btn.getAttribute("aria-label");
    }
    tray.hidden=!chosen.size;
    tray.replaceChildren(el("strong",chosen.size+" of 3"));
    const items=el("div");
    for(const row of chosen.values()) {
      const remove=button(row.title+" ×",()=>{chosen.delete(row.id);syncComparison();});
      remove.setAttribute("aria-label","Remove "+row.title+" from comparison");
      items.append(remove);
    }
    const compare=button("Compare",compareNow,"solid");
    compare.title=chosen.size<2?"Select at least two profiles":"Compare selected profiles";
    compare.disabled=chosen.size<2;
    tray.append(items,button("Clear",()=>{chosen.clear();syncComparison();}),compare);
  }
  async function compareNow(){
    const entries=[...chosen.values()];
    const {body,foot}=openPanel("Compare "+spec.key,"comparison");
    const table=el("table"), head=table.createTHead().insertRow(), tbody=table.createTBody();
    head.append(Object.assign(el("th","Profile"),{scope:"col"}));
    for(const row of entries){
      const th=Object.assign(el("th"),{scope:"col"});
      th.append(link(row.title+" ↗",route(row)));
      head.append(th);
    }
    function line(label,values) {
      const tr=tbody.insertRow();
      tr.append(Object.assign(el("th",label),{scope:"row"}));
      for(const value of values)tr.insertCell().append(value);
    }
    line("Overview",entries.map(summary));
    line("Field",entries.map(meta));
    line(type==="Career"?"Role family":"Stage",entries.map(r=>r.code?r.note:stage(r)));
    if(type==="Course")line("Degree",entries.map(r=>r.degree));
    line("Shortlist",entries.map(saveControl));
    body.append(table);
    foot.append(button("Back to results",()=>panel.close(),"solid"));
    const data=await Promise.allSettled(entries.map(loadGuide));
    if(!body.isConnected)return;
    line("First check",data.map(d=>d.value?.tasks?.[0]||"See full guide"));
    line("Source",data.map((d,i)=>{
      const first=d.value?.links?.[0];
      return first ? external(...first) : link("See full guide",route(entries[i]));
    }));
  }

  // Keep existing bookmark keys. Other feeds are fetched only for saved items, on demand.
  const storeKey=k=>"scholyn.shortlist."+k.toLowerCase()+"s.v1";
  function ids(k){
    if(k===type)return saved;
    try {
      const stored=JSON.parse(localStorage.getItem(storeKey(k))||"[]");
      return new Set(Array.isArray(stored)?stored.filter(x=>typeof x==="string"):[]);
    }catch{return new Set();}
  }
  function syncSaved(row) {
    $("saved-count").textContent=count(types.reduce((sum,k)=>sum+ids(k).size,0));
    if(!row)return;
    for(const btn of document.querySelectorAll(".dir-pin"))if(btn.dataset.id===row.id){
      pressed(btn,saved.has(row.id));
      btn.title=(saved.has(row.id)?"Remove from shortlist":"Add to shortlist")+" · "+row.title;
      btn.setAttribute("aria-label",btn.title);
    }
  }
  const feeds=new Map([[type,rows]]);
  async function getFeed(k) {
    if(!feeds.has(k)) {
      const data=(await resource("directory-"+k.toLowerCase()+"s")).filter(r=>!r.due||r.due>=today);
      if(await window.scholynDirectoryData.expand(k,data))throw Error("Incomplete catalogue");
      feeds.set(k,data);
    }
    return feeds.get(k);
  }
  async function shortlist() {
    const {body,foot}=openPanel("Your shortlist","shortlist");
    body.append(el("p","Saved in this browser on this device."));
    if(!types.some(k=>ids(k).size))body.append(el("h3","Use the bookmark on a result to save it here."));
    for(const k of [type,...types.filter(k=>k!==type)]) {
      if(!ids(k).size)continue;
      const group=el("section"), title=el("h3",k+"s"), pending=el("p","Loading…");
      group.append(title,pending);
      body.append(group);
      try{
        const feed=await getFeed(k);
        if(!body.isConnected)return;
        pending.remove();
        for(const id of ids(k)){
          const row=feed.find(r=>r.id===id||r.aliases?.includes(id));
          const item=el("div","","lib-saved-item");
          const name=row?.title||"Unavailable guide";
          item.append(row?link(name,route(row,k)):el("span",name),tool("close","Remove "+name,()=>{
            if(k===type) saveControl(row).click();
            else {
              const keep=ids(k);
              keep.delete(id);
              try {localStorage.setItem(storeKey(k),JSON.stringify([...keep]));}
              catch {item.append(el("span","Storage unavailable."));return;}
              syncSaved();
            }
            shortlist();
          }));
          group.append(item);
        }
      }catch{pending.textContent="Unable to load saved "+k.toLowerCase()+"s. Reopen to retry.";}
    }
    if(saved.size) {
      const view=button("View saved "+spec.key,()=>{
        panel.close();
        if(!$("guide").hidden)location.href="?type="+type+"&saved=1";
        else showSaved(true);
      },"solid");
      view.id="view-saved";
      foot.append(view);
    }
    foot.append(button("Close",()=>panel.close()));
  }
  window.addEventListener("pageshow",event=>{
    // A guide may have changed bookmarks while this list was in the back/forward cache.
    if(event.persisted)location.reload();
  });
  $("saved").onclick=shortlist;
  syncSaved();
  return {refresh:syncFilters,writeState,draw,syncSaved};
}

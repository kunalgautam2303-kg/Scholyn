"use strict";

let gateDone=false;
document.addEventListener("DOMContentLoaded", runGate);
window.addEventListener("scholyn-firebase-ready", runGate, { once:true });

async function runGate(){
 if(gateDone) return; gateDone=true;
 const mode=document.body?.dataset.authGate||modeFromPath();
 const session=await readSession();
 if(mode==="protected"){
  if(!session){ location.replace(loginUrl()); return; }
  const roles=rolesForPath(location.pathname);
  if(roles.length&&!roles.includes(session.role)){ showRoleMessage(session, roles); return; }
 }
 if(mode==="home") setupHome(session);
}

function modeFromPath(){
 const p=location.pathname.toLowerCase().replace(/\\/g,"/");
 if(p.includes("/student/")||p.includes("/school/dashboard")||p.includes("/counselor/")||p.includes("/school-connect/")||p.includes("/dashboard/")) return "protected";
 if(p.endsWith("/")||p.endsWith("/index.html")) return "home";
 return "public";
}

function rolesForPath(pathname){
 const p=String(pathname||"").toLowerCase().replace(/\\/g,"/");
 if(p.includes("/student/")) return ["student","admin"];
 if(p.includes("/school/dashboard")) return ["school","admin"];
 if(p.includes("/counselor/")) return ["counselor","admin"];
 if(p.includes("/school-connect/")) return ["school","counselor","admin"];
 if(p.includes("/dashboard/")) return ["admin"];
 return [];
}

async function readSession(){
 const backend=await waitBackend();
 if(backend?.getCurrentSession){
  try{ const s=await backend.getCurrentSession(); if(s?.role) return normalize(s); }catch(e){ console.warn(e); }
 }
 try{ const s=JSON.parse(localStorage.getItem("scholynPrototypeSession")||"null"); return s?.role?normalize(s):null; }catch(e){ return null; }
}

function normalize(s){
 let role=String(s.role||"").toLowerCase();
 if(role==="schoolcounselor"||role==="school-counselor") role="counselor";
 return {...s, role};
}

function waitBackend(){
 if(window.ScholynFirebase) return Promise.resolve(window.ScholynFirebase);
 return new Promise(resolve=>{
  const t=setTimeout(()=>resolve(window.ScholynFirebase),1000);
  window.addEventListener("scholyn-firebase-ready",()=>{clearTimeout(t);resolve(window.ScholynFirebase);},{once:true});
 });
}

function setupHome(session){
 document.querySelectorAll("a[href]").forEach(a=>{
  const h=a.getAttribute("href")||"";
  if(!isProtected(h)) return;
  if(!session){ a.addEventListener("click",e=>{e.preventDefault();showLoginPrompt();}); }
 });
 if(session?.role){
  document.querySelectorAll(".desktop-btn,.mobile-menu .btn-primary,#getStartedBtn2").forEach(a=>{a.href=dashboardFor(session.role);a.textContent="Open Dashboard";});
 }
}

function isProtected(h){return ["student/dashboard.html","school/dashboard.html","counselor/dashboard.html","school-connect/index.html","dashboard/dashboard.html"].some(x=>h.includes(x));}
function dashboardFor(role){return rel({admin:"dashboard/dashboard.html",school:"school/dashboard.html",counselor:"counselor/dashboard.html",student:"student/dashboard.html"}[role]||"student/dashboard.html");}
function loginUrl(){const u=new URL(rel("auth/login.html"));u.searchParams.set("next",location.href);return u.href;}
function rel(path){return new URL(path, location.origin+location.pathname.replace(/[^/]*$/,"")).href;}
function showLoginPrompt(){location.href=rel("auth/login.html");}
function showRoleMessage(session,roles){document.body.innerHTML=`<main class="auth-blocked-page"><section class="auth-blocked-card"><h1>Access restricted</h1><p>This page is for ${roles.join(" or ")} accounts.</p><a class="btn-primary" href="${dashboardFor(session.role)}">Open My Dashboard</a></section></main>`;}

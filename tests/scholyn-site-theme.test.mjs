import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const root=process.cwd(), OUT='artifacts/site-theme';
fs.mkdirSync(OUT,{recursive:true});
const paths=execFileSync('git',['ls-files','-z'],{encoding:'utf8',maxBuffer:32*1024*1024}).split('\0').filter(Boolean);
const publicHtml=paths.filter(p=>p.endsWith('.html')&&!/^(src|docs|tests|tools|scripts|ops|content|data|config|schemas)\//.test(p));
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const resolve=(from,href)=>href.startsWith('/')?href.slice(1):path.posix.normalize(path.posix.join(path.posix.dirname(from),href));
const cache=new Map();
function hasTheme(css,seen=new Set()){
  if(seen.has(css)||!fs.existsSync(path.join(root,css)))return false;
  if(cache.has(css))return cache.get(css);
  if(/assets\/css\/(variables|scholyn-luxe)\.css$/.test(css))return true;
  seen.add(css);
  const text=read(css);
  const result=[...text.matchAll(/@import\s+(?:url\(\s*)?["']([^"']+)["']/g)].some(m=>hasTheme(resolve(css,m[1].split('?')[0]),seen));
  cache.set(css,result);return result;
}
const report={pages:publicHtml.length,themed:0,redirects:[],missingTheme:[],rootRelativeAssets:[],samples:[],errors:[]};
for(const file of publicHtml){
  const html=read(file);
  // The three retired assessment bookmarks retain an accessible fallback <main>.
  // Treat only their inert, noindex, exact-destination redirect as a redirect, not a full page.
  const retiredAssessmentRedirect = ['assessment/index.html','assessment/report.html','career-assessment/index.html'].includes(file)
    && /http-equiv=["']refresh["'][^>]*content=["']0;url=\.\.\/career-guidance\/["']/i.test(html)
    && /name=["']robots["'][^>]*content=["']noindex,nofollow["']/i.test(html)
    && !/<script\b/i.test(html);
  if(retiredAssessmentRedirect || (/http-equiv=["']refresh["']/i.test(html)&&!/<main\b/i.test(html))){report.redirects.push(file);continue;}
  const css=[...html.matchAll(/<link\b[^>]*href=["']([^"']+\.css(?:\?[^"']*)?)["'][^>]*>/gi)].map(m=>m[1].split('?')[0]).filter(u=>!/^https?:|^\/\//.test(u));
  // The standalone, network-isolated school walkthrough ships its own theme.
  const standalone = file === 'school-dashboard/index.html' && html.includes("connect-src 'none'")
    && css.includes('./school-dashboard.css')
    && ['--scholyn-bg:', '--scholyn-ink:', '--scholyn-accent:', "font-family: 'Inter'"].every(token => read('school-dashboard/school-dashboard.css').includes(token));
  if(standalone || css.some(u=>hasTheme(resolve(file,u))))report.themed++;
  else report.missingTheme.push(file);
  if(css.some(u=>u.startsWith('/')))report.rootRelativeAssets.push(file);
}
const routes=['skills/index.html','index.html','careers/index.html','careers/actor/index.html','courses/index.html','courses/b-a-hons-economics/index.html','universities/index.html','universities/acsr-government-medical-college-nellore/index.html','exams/index.html','exams/afcat/index.html','questions/what-to-check-before-college-admission/index.html','compare/index.html','compare/afcat-vs-cds/index.html','study-abroad/index.html','study-abroad/application-planner/index.html','assessment/index.html','career-assessment/index.html','discover/index.html','pathways/index.html','planning/index.html','schools/index.html','faq/index.html','counselor-academy/index.html','counselor-library/index.html','experts/index.html','explore/index.html','auth/login.html','auth/register-student.html','auth/register-school.html','auth/register-counselor.html','auth/forgot-password.html','auth/role-selection.html','auth/welcome.html','auth/account.html','dashboard/dashboard.html','dashboard/profile.html','dashboard/settings.html','admin/dashboard.html','student/dashboard.html','school/dashboard.html','counselor/dashboard.html','university/dashboard.html','campus/index.html','saved/index.html','school-connect/index.html','university-connect/index.html'];
const BASE=process.env.SCHOLYN_TEST_URL||'http://127.0.0.1:4173/';
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try {
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  const context=await browser.newContext({viewport,reducedMotion:'reduce'});
  // No real account requests or external data submissions in visual QA.
  await context.route('**/*',route=>{const u=new URL(route.request().url());return u.origin===new URL(BASE).origin?route.continue():route.abort();});
  for(const file of routes){
   if(!publicHtml.includes(file)){report.errors.push({file,reason:'route not tracked'});continue;}
   const page=await context.newPage();
   try {
    // Follow the known legacy routes and wait for the signed-out landing page before measuring fonts.
    const legacy = {
      'auth/role-selection.html':'auth/student-guide-signup.html',
      'admin/dashboard.html':'dashboard/dashboard.html', 'dashboard/profile.html':'dashboard/dashboard.html',
      'dashboard/settings.html':'dashboard/dashboard.html', 'saved/index.html':'student/dashboard.html',
      'university/dashboard.html':'index.html', 'school-connect/index.html':'index.html',
      'assessment/index.html':'career-guidance/', 'career-assessment/index.html':'career-guidance/', 'campus/index.html':'universities/', 'university-connect/index.html':'index.html'
    };
    const target=legacy[file] || file;
    const protectedRoute=/data-auth-gate=["']protected["']/.test(read(target.endsWith('/') ? target + 'index.html' : target));
    const expected=new URL(protectedRoute ? 'auth/login.html' : target,BASE);
    const responses=[];
    page.on('response',r=>{if(r.request().resourceType()==='document') responses.push(r);});
    const response=await page.goto(new URL(file,BASE).href,{waitUntil:'commit',timeout:15000});
    await page.waitForURL(u=>u.origin===expected.origin && u.pathname===expected.pathname,{waitUntil:'load',timeout:15000});
    if(protectedRoute) assert.equal(new URL(page.url()).searchParams.get('next'),new URL(target,BASE).href);
    assert.ok(responses.every(r=>r.ok() || (r.status()>=300 && r.status()<400)), 'Failed navigation on '+file);
    await page.evaluate(()=>document.fonts.ready);
    const metrics=await page.evaluate(()=>{
      const body=getComputedStyle(document.body),h=document.querySelector('main h1, h1'),s=getComputedStyle(document.documentElement);
      return {title:document.title,font:body.fontFamily,heading:h?getComputedStyle(h).fontFamily:null,primary:s.getPropertyValue('--primary').trim(),background:body.backgroundColor,overflow:document.documentElement.scrollWidth>innerWidth+2};
    });
    const sample={file,viewport:viewport.width,url:page.url(),status:response?.status(),...metrics};
    report.samples.push(sample);
    if(!response?.ok())report.errors.push({...sample,reason:'HTTP failure'});
    if(!/Inter/i.test(metrics.font))report.errors.push({...sample,reason:'body does not use Inter'});
    const headingFont = file==='schools/index.html' ? 'Newsreader' : 'Inter';
    if(metrics.heading&&!metrics.heading.includes(headingFont))report.errors.push({...sample,reason:'heading does not use '+headingFont});
    if(metrics.overflow)report.errors.push({...sample,reason:'horizontal document overflow'});
    await page.screenshot({path:path.join(OUT,viewport.width+'-'+file.replaceAll('/','-')+'.png'),timeout:10000});
   }catch(e){report.errors.push({file,viewport:viewport.width,reason:String(e)});}finally{await page.close();}
  }
  await context.close();
 }
}finally{await browser.close();fs.writeFileSync(path.join(OUT,'coverage.json'),JSON.stringify(report,null,2));}
console.log('SITE_THEME_QA',JSON.stringify({pages:report.pages,themed:report.themed,redirects:report.redirects.length,missingTheme:report.missingTheme,rootRelativeAssets:report.rootRelativeAssets.length,samples:report.samples.length,errors:report.errors}));
assert.equal(report.missingTheme.length,0,'Pages without a shared theme require inspection');
assert.equal(report.errors.length,0,'Representative browser checks require inspection');

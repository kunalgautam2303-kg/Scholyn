import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { chromium } from 'playwright';
const origin=process.env.SCHOLYN_QA_ORIGIN||'http://127.0.0.1:4174';
const prefix=process.env.SCHOLYN_QA_PREFIX||'';
const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.SCHOLYN_CHROMIUM?{executablePath:process.env.SCHOLYN_CHROMIUM}:{})});
const output='artifacts/study-abroad-fusion-qa';
await fs.mkdir(output,{recursive:true});
const catalogue=JSON.parse(await fs.readFile('data/study-abroad.json','utf8'));
try {
 for(const width of [320,375,768,1024,1440]){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce',permissions:['clipboard-read','clipboard-write']});
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  const page=await context.newPage(); const errors=[],failed=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)failed.push(r.url())});
  const check=async(label)=>{
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false,width+' '+label+' overflow');
   assert.deepEqual(errors,[],width+' '+label+' page errors');assert.deepEqual(failed,[],width+' '+label+' failed requests');
  };
  await page.goto(origin+prefix+'/study-abroad/');
  await page.locator('#destinationSearch').waitFor();
  await page.locator('#toggleCountriesBtn').click();
  assert.equal(await page.locator('[data-destination]').count(),12);
  for(const c of catalogue.countries){
   const card=page.locator('[data-destination="'+c.id+'"]');
   assert.match(await card.locator('.destination-pill').innerText(),new RegExp(catalogue.universities.filter(u=>u.countryId===c.id).length+' universities'));
   assert(await card.locator('.destination-flag').evaluate(async img=>{await img.decode();return img.naturalWidth>0}));
   assert.equal(await card.locator('.destination-watermark').count(),1);
   assert.equal(await card.locator('.destination-body .destination-actions').count(),0);
   assert.equal(await card.locator('.destination-budget-heading').count(),1);
   assert((await card.locator('.destination-subjects li').count())<=4);
   assert(await card.locator('.destination-budget-bar span').evaluate(el=>parseFloat(el.style.width)>=0&&parseFloat(el.style.width)<=100));
  }
  await page.locator('[data-destination]').first().scrollIntoViewIfNeeded();await page.screenshot({path:output+'/'+width+'-cards.png'});
  for(const [tier,fn] of [['low',n=>n<2e6],['mid',n=>n>=2e6&&n<3.5e6],['high',n=>n>=3.5e6]]){
   await page.locator('[data-destination-tier="'+tier+'"]').click();
   const expected=catalogue.countries.filter(c=>fn(c.planningDefaults.annualTuitionInr+c.planningDefaults.monthlyLivingInr*12)).map(c=>c.id);
   assert.deepEqual(await page.locator('[data-destination]').evaluateAll(a=>a.map(n=>n.dataset.destination)),expected);
  }
  await page.locator('[data-destination-tier="all"]').click();
  await page.locator('#destinationSearch').fill('Canada');
  assert.equal(await page.locator('[data-destination]').count(),1);
  assert.equal(await page.locator('[data-destination]').getAttribute('data-destination'),'canada');
  await page.locator('#destinationSearch').fill('no match xyz');assert.equal(await page.locator('[data-destination]').count(),0);assert(await page.locator('.destination-empty').isVisible());
  await page.locator('#destinationSearch').fill('');
  await check('filtered cards');
  const profileIds=catalogue.countries.map(c=>c.id);
  for(const id of profileIds){
   const c=catalogue.countries.find(c=>c.id===id);
   await page.goto(origin+prefix+'/study-abroad/countries/'+id+'/');
   await page.locator('.sa-profile-title h1').waitFor();
   assert.equal(await page.locator('[data-profile-panel]:visible').count(),1);
   assert(await page.locator('[data-profile-panel="overview"]').isVisible());
   if(id==='usa'){await page.screenshot({path:output+'/'+width+'-profile.png'});}
   assert.equal(await page.locator('.sa-profile-title h1').innerText(),'Study in '+c.name);
   const geometry=await page.evaluate(()=>{
    const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}};
    const one=s=>rect(document.querySelector(s));
    return {main:one('.sa-profile-main'),fit:one('.sa-profile-fit'),ribbon:one('.sa-profile-stat-grid'),stats:[...document.querySelectorAll('.sa-profile-stat')].map(rect),body:one('.sa-detail-main'),rail:one('.sa-detail-aside'),tabs:one('.sa-profile-tabs'),sections:[...document.querySelectorAll('.sa-profile-panel:not([hidden]) > .sa-detail-block')].map(rect)};
   });
   const near=(a,b)=>Math.abs(a-b)<1.5;
   const {main,fit,ribbon,stats,body,rail,tabs,sections}=geometry;
   assert(near(main.x,ribbon.x)&&near(ribbon.x,tabs.x)&&near(tabs.x,body.x),id+' consistent left edge');
   assert(near(stats[0].w,stats[1].w)&&near(stats[2].w,stats[3].w),id+' metric widths');
   assert(near(stats[0].h,stats[1].h)&&near(stats[2].h,stats[3].h),id+' metric heights');
   assert(sections.every(r=>near(r.x,body.x)&&near(r.w,body.w)),id+' section alignment');
   if(width>980){
    assert(near(main.y,fit.y)&&main.right<fit.x,id+' reference hero rails, no overlap');
    assert(near(ribbon.right,main.right)&&ribbon.y<main.bottom,id+' metrics inside left panel');
    assert(near(fit.right,rail.right)&&body.right<rail.x,id+' reference content rail');
   }else{
    assert(near(main.w,fit.w)&&near(main.x,fit.x)&&fit.y>=main.bottom,id+' stacked hero');
    assert(near(body.w,rail.w)&&near(body.x,rail.x),id+' stacked body');

   }
   if(width>=1280||(width>680&&width<=980)){assert(stats.every(r=>near(r.y,stats[0].y)&&near(r.h,stats[0].h)),id+' equal four-card ribbon');}
   else {assert(stats[2].y>=stats[0].bottom,id+' equal two-by-two metric grid');}
   await check(id+' aligned profile');
   if(id!=='usa'&&id!=='canada'&&width!==1440)continue;
   assert(await page.locator('.sa-profile-title img').evaluate(async img=>{await img.decode();return img.naturalWidth>0}));
   assert.equal(await page.locator('.sa-profile-universities article').count(),catalogue.universities.filter(u=>u.countryId===id).length);
   assert.equal(await page.locator('[data-country-fit]').count(),c.rightForYou.length);
   await page.locator('[data-profile-stage=pg]').click();assert(await page.locator('[data-profile-stage-panel=pg]').isVisible());assert(!(await page.locator('[data-profile-stage-panel=ug]').isVisible()));
   await page.locator('[data-profile-stage=ug]').click();assert(await page.locator('[data-profile-stage-panel=ug]').isVisible());
   await page.locator('[data-country-fit]').first().focus();await page.keyboard.press('Space');
   assert.equal(await page.locator('#countryFitCount').innerText(),'1 / '+c.rightForYou.length);
   await page.locator('#copyCountrySummary').click();
   await page.waitForFunction(()=>/copied|copy the summary/.test(document.querySelector("#countrySummaryStatus").textContent));
   await page.locator('.sa-profile-tabs a[href="#country-universities"]').click();
   assert.equal(new URL(page.url()).hash,'#country-universities');
   await page.locator('#country-universities').waitFor(); assert.equal(await page.locator('[data-profile-panel]:visible').count(),1);
   const profileRows=catalogue.universities.filter(u=>u.countryId===id);
   await page.locator('#profileUniQuery').fill(profileRows[0].officialName);
   assert.equal(await page.locator('.sa-profile-universities article:visible').count(),1);
   await page.locator('#profileUniQuery').fill('no-match-xyz');assert.equal(await page.locator('.sa-profile-universities article:visible').count(),0);
   await page.locator('#profileUniQuery').fill('');
   await page.locator('#profileUniType').selectOption(profileRows[0].type);
   assert.equal(await page.locator('.sa-profile-universities article:visible').count(),profileRows.filter(u=>u.type===profileRows[0].type).length);
   await page.locator('#profileUniType').selectOption('all');
   await page.locator('.sa-profile-tabs a[href="#country-budget"]').click();
   await page.waitForFunction(()=>document.querySelector('#profileAnnual').textContent!=='—');
   await page.locator('#profileCostTuition').fill('20');await page.locator('#profileCostLiving').fill('10');await page.locator('#profileCostYears').selectOption('2');
   assert.equal(await page.locator('#profileAnnual').innerText(),'₹30L');assert.equal(await page.locator('#profileFull').innerText(),'₹60L');
   assert.match(await page.locator('#profileTcs').innerText(),/40,000/);
   await page.locator('#profileCostLoan').fill('30');assert.match(await page.locator('#profileTcs').innerText(),/^₹?0(?:\.00)?$/);
   await page.locator('.sa-profile-tabs a[href="#country-roadmap"]').click();
   await page.locator('[data-profile-doc]').first().check();
   assert(await page.locator('#profileDocsCount').innerText().then(t=>t.startsWith('1 /')));
   for(const a of await page.locator('.sa-profile-tabs a').all()){
    const hash=await a.getAttribute('href');assert.equal(await page.locator(hash).count(),1);
   }
   await page.locator('.sa-profile-tabs a[href="#country-faq"]').click();
   assert.equal(await page.locator('#country-faq details').count(),c.studentFaqs.length);
   await page.locator('#profileFaqSearch').fill('unmatchedxyz');assert.equal(await page.locator('#country-faq details:visible').count(),0);
   await page.locator('#profileFaqSearch').fill('');
   await page.locator('#country-faq summary').first().click();
   assert(await page.locator('#country-faq details').first().evaluate(d=>d.open));
   await check(id+' profile');

  }
  await page.goto(origin+prefix+'/study-abroad/countries/canada/');
  await page.locator('.sa-profile-buttons a').first().click();
  await page.locator('#ccC').waitFor();assert.equal(await page.locator('#ccC').inputValue(),'canada');
  await page.goto(origin+prefix+'/study-abroad/countries/usa/');
  await page.locator('.sa-profile-small a').first().click();
  await page.locator('[data-destination="usa"]').waitFor();
  assert.equal(await page.locator('[data-destination="usa"] [data-save-id]').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('[data-destination="usa"] [data-save-id]').evaluate(el=>document.activeElement===el),true);
  // An explicit country profile link starts a fresh university search for that
  // country, even if the visitor previously saved an incompatible intake filter.
  await page.goto(origin+prefix+'/study-abroad/countries/usa/#country-universities');
  await page.getByRole('link',{name:'Browse & compare universities'}).click();
  await page.locator('#uIntake').waitFor();
  await page.locator('#uIntake').selectOption('fall');
  await page.reload();
  await page.locator('#uIntake').waitFor();
  assert.equal(await page.locator('#uIntake').inputValue(),'fall','ordinary reload retains the chosen intake');
  await page.goto(origin+prefix+'/study-abroad/countries/new-zealand/#country-universities');
  await page.getByRole('link',{name:'Browse & compare universities'}).click();
  await page.locator('#uIntake').waitFor();
  assert.equal(await page.locator('#uCountry').inputValue(),'new-zealand');
  assert.equal(await page.locator('#uIntake').inputValue(),'all','profile link resets stale intake');
  const nzCount=catalogue.universities.filter(u=>u.countryId==='new-zealand').length;
  assert.equal(await page.locator('#uGrid article').count(),nzCount);
  assert.equal(await page.locator('#uCount').innerText(),nzCount+' universities');
  await check('profile to planner');
  console.log(width+'px: cards, filters, profiles, fit, FAQs, copy and selected-country calculator passed');
  await context.close();
 }
} finally{await browser.close()}

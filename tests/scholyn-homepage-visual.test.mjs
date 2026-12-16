import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.SCHOLYN_TEST_URL || 'http://127.0.0.1:4173/';
const OUT = process.env.SCHOLYN_SCREENSHOTS || 'artifacts/homepage';
fs.mkdirSync(OUT, {recursive:true});
const browser = await chromium.launch({headless:true, args:['--no-sandbox']});
const results=[];
let failed=0;
const check = async (name, run) => {
  try { await run(); console.log('PASS', name); results.push({name,status:'pass'}); }
  catch (e) { failed++; console.error('FAIL', name, e.stack||String(e)); results.push({name,status:'fail',message:String(e)}); }
};
const scene = async (page,p,wait=1100) => {
  assert.equal(await page.locator('.hm-journey.is-open').count(),1,'scroll journey must be enabled without clicking Watch');
  await page.evaluate((p)=>{
    const r=document.querySelector('.hm-journey');
    const s=Number.parseFloat(r.style.getPropertyValue('--distance'))/7;
    const start=r.offsetTop - document.querySelector('.scholyn-public-header').offsetHeight;
    window.scrollTo({top:start+p*s,behavior:'instant'});
  },p);
  await page.waitForTimeout(wait);
};
const value = (page, selector, property='opacity') =>
  page.locator(selector).evaluate((el,property)=>getComputedStyle(el)[property],property);
const stage = async (page,n) =>
  page.locator('.hm-slide').evaluateAll((els)=>els.findIndex(el=>!el.inert));
try {
  await check('Round 1: source markup, scene order and navigation',async()=>{
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    await page.goto(BASE,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>document.querySelector('.hm-journey')?.dataset.ready==='true');
    assert.equal(await page.locator('.hm-slide').count(),8);
    assert.equal(await page.locator('.hm-word-measure').count(),5);
    assert.match(await page.locator('.hm-hero h1').evaluate(el=>getComputedStyle(el).fontFamily),/Inter/);
    assert.equal(await page.locator('.hm').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(243, 247, 252)');
    assert.equal(await page.locator('.hm-word-live').evaluate(el=>getComputedStyle(el).color),'rgb(33, 84, 191)');
    assert.equal(await page.locator('#next-steps .hm-next-item').count(),4);
    assert.equal(await page.locator('#trust, .hm-src').count(),0,'Removed homepage sections must not return');
    assert.equal(await page.getByText('How Scholyn builds trust',{exact:true}).count(),0);
    assert.deepEqual(await page.locator('#next-steps .hm-next-item').evaluateAll(els=>els.map(el=>el.getAttribute('href'))),['assessment/index.html','./study-abroad/','careers/guides.html','./faq/']);
    assert.equal(await page.locator('.hm-next-intro').evaluate(el=>getComputedStyle(el).position),'sticky');
    assert.equal(await page.locator('#questions a[href*="type=Guide"]').count(),0);
    assert.equal(await page.locator('#counsellors a[href*="type=Guide"]').count(),1);
    assert.equal(await page.locator('#questions .hm-q').count(),6);
    assert.deepEqual(await page.locator('#questions .hm-q').evaluateAll(cards=>cards.map(a=>a.getAttribute('href'))),
      ['./discover/?type=Career','./discover/?type=Course','./discover/?type=Exam','./discover/?type=Institution','./skills/','./study-abroad/']);
    assert.deepEqual(await page.locator('.hm-plan-panel').evaluateAll(els=>els.map(el=>el.getAttribute('href'))),['./skills/?category=technology-ai', './skills/?category=business-finance', './skills/?category=design-creativity', './skills/?category=communication', './skills/?category=science-research', './skills/?category=career-practical']);
    assert.equal(await page.locator('.hm-word-live').count(),1);
    assert.match(await page.locator('h1').innerText(),/Let's find you/);
    assert.equal(await page.locator('#watch, .preview-label').count(),0);
    assert.equal(await page.locator('.is-open.hm-journey').count(),1);
    assert.ok((await page.locator('#questions').boundingBox()).y > 1100);
    const step=await page.locator('.hm-journey').evaluate(el=>parseFloat(el.style.getPropertyValue('--distance'))/7);
    await page.mouse.wheel(0,step);
    await page.waitForTimeout(2000);
    assert.equal(await stage(page),1,'ordinary wheel scrolling must advance the journey without any button');
    const sticky=await page.locator('.hm-stick').boundingBox();
    const header=await page.locator('.scholyn-public-header').boundingBox();
    assert.ok(Math.abs(sticky.y-header.height)<3,'journey must stay pinned to viewport');
    await scene(page,0,1500);
    await scene(page,1,1500);
    await page.locator('#play').click();
    assert.equal(await page.locator('#play').innerText(), 'Pause');
    await page.locator('.hm-controls a').click();
    assert.equal(await page.locator('.is-open.hm-journey').count(),1);
    assert.equal(await page.locator('.stops button').count(),4);
    assert.equal(await page.locator('.hm-journey').evaluate(el=>el.classList.contains('is-moving')),true);
    await page.close();
  });
  await check('Round 2: assets, text rotation and reduced motion',async()=>{
    const page=await browser.newPage({viewport:{width:1366,height:768}});
    await page.goto(BASE,{waitUntil:'domcontentloaded'});
    await page.waitForTimeout(650);
    const unloaded=await page.locator('.hm-art img').evaluateAll(a=>a.filter(x=>!x.complete || x.naturalWidth===0).map(x=>x.getAttribute('src')));
    assert.deepEqual(unloaded,[]);
    const live=page.locator('.hm-word-live');
    const initial=await live.textContent();
    const initialWidth=(await page.locator('.hm-rotating').boundingBox()).width;
    await page.waitForFunction(()=>/[_/!?+\\-]/.test(document.querySelector('.hm-word-live').textContent),{},{timeout:5000});
    await page.waitForFunction(initial=>{const s=document.querySelector('.hm-word-live').textContent;return s!==initial&&['career','course','college','exam','country'].includes(s);},initial,{timeout:5000});
    assert.ok(Math.abs((await page.locator('.hm-rotating').boundingBox()).width-initialWidth)<1);
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForTimeout(100);
    const still=await live.textContent();
    await page.waitForTimeout(3300);
    assert.equal(await live.textContent(),still);
    assert.equal(await page.locator('.hm-journey').evaluate(el=>el.classList.contains('is-moving')),false);
    await page.close();
  });
  await check('Round 3: desktop bus, road and checkpoint progression',async()=>{
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    await page.goto(BASE,{waitUntil:'domcontentloaded'});
    await page.waitForTimeout(1800);
    for(const [p,name] of [[0,'hero'],[1,'bend'],[2,'stream'],[3,'exam'],[4,'course'],[5,'college']]){
      await scene(page,p,1400);
      await page.screenshot({path:path.join(OUT,'desktop-'+name+'.png')});
      assert.equal(await stage(page),p===0?0:p===1?1:p);
    }
    assert.equal(await page.locator('.stops').isHidden(),false);
    await page.close();
  });
  await check('Round 4: airplane, clouds, graduation and reverse scrolling',async()=>{
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    await page.goto(BASE,{waitUntil:'domcontentloaded'});
    await page.waitForTimeout(1300);
    for(const [p,name] of [[5.7,'takeoff'],[6.18,'plane'],[6.48,'clouds'],[6.9,'graduate'],[7,'finish']]){
      await scene(page,p,1800);
      await page.screenshot({path:path.join(OUT,'desktop-'+name+'.png')});
    }
    assert.equal(await stage(page),7);
    assert.ok(Number(await value(page,'.graduate'))>0.85,'graduate should be visible');
    assert.ok(Number(await value(page,'.cloud-pass'))<0.08,'cloud pass should clear at the end');
    await scene(page,3,0);
    // Wait for the reverse transition to settle even on a busy CI runner.
    await page.waitForFunction(()=>{
      const exams=document.querySelector('.hm-slide#entrance');
      return exams && !exams.inert && Number(getComputedStyle(exams).opacity)>.9;
    },null,{timeout:10000});
    assert.equal(await stage(page),3,'reverse scrolling must return to exams');
    await page.screenshot({path:path.join(OUT,'desktop-reverse.png')});
    await page.close();
  });
  await check('Round 5: mobile and tablet responsiveness and control interaction',async()=>{
    for(const [label,width,height] of [['mobile',390,844],['tablet',820,1024]]){
      const page=await browser.newPage({viewport:{width,height},isMobile:label==='mobile',deviceScaleFactor:1,hasTouch:label==='mobile'});
      await page.goto(BASE,{waitUntil:'domcontentloaded'});
      await page.waitForTimeout(1600);
      assert.equal(await page.locator('.hm-journey').evaluate(el=>el.classList.contains('is-moving')),true);
      await page.screenshot({path:path.join(OUT,label+'-hero.png')});
      await scene(page,3,2900);
      assert.equal(await stage(page),3);
      await page.screenshot({path:path.join(OUT,label+'-exam.png')});
      await scene(page,7,4500);
      assert.equal(await stage(page),7);
      assert.ok(Number(await value(page,'.graduate'))>0.85);
      await page.screenshot({path:path.join(OUT,label+'-graduate.png')});
      await page.close();
    }
    const page=await browser.newPage({viewport:{width:1366,height:850}});
    await page.goto(BASE,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>document.querySelector('.hm-journey')?.dataset.ready==='true');
    await scene(page,1,1800);
    await page.locator('#play').click();
    await page.waitForTimeout(800);
    assert.equal(await page.locator('#play').innerText(),'Pause');
    await page.locator('#play').click();
    assert.notEqual(await page.locator('#play').innerText(),'Pause');
    await page.close();
  });
  await check('Next steps: stationary introduction and rising resources on native scroll',async()=>{
    const page=await browser.newPage({viewport:{width:1365,height:533}});
    try {
      await page.goto(BASE,{waitUntil:'domcontentloaded'});
      await page.evaluate(()=>document.fonts.ready);
      const intro=page.locator('.hm-next-intro'), list=page.locator('.hm-next-list');
      const first=page.locator('.hm-next-item').first(), last=page.locator('.hm-next-item').last();
      const measure=()=>page.evaluate(()=>{
        const el=document.querySelector('.hm-next-intro'),list=document.querySelector('.hm-next-list');
        const first=list.querySelector('.hm-next-item'),last=list.lastElementChild;
        return {intro:el.getBoundingClientRect().top,list:list.getBoundingClientRect().top,
          first:first.getBoundingClientRect().top,last:last.getBoundingClientRect().top,
          firstHeight:first.getBoundingClientRect().height,scroll:scrollY};
      });
      await page.evaluate(()=>{
        const el=document.querySelector('.hm-next-layout'), intro=document.querySelector('.hm-next-intro');
        const y=el.getBoundingClientRect().top+scrollY-parseFloat(getComputedStyle(intro).top)+40;
        scrollTo({top:y,behavior:'instant'});
      });
      await page.waitForTimeout(300);
      const a=await measure();
      assert.ok(a.firstHeight>=205,'resources must have breathing room and meaningful scroll travel');
      assert.ok(a.last-a.first>533,'not all four resources should fit in the same screen');
      await page.mouse.move(10,200);
      await page.mouse.wheel(0,180);
      await page.waitForTimeout(400);
      const b=await measure();
      assert.ok(Math.abs(b.intro-a.intro)<3,'heading must stay fixed while scrolling');
      assert.ok(b.list<a.list-140,'right content must actually rise with scrolling');
      await page.mouse.wheel(0,-120);
      await page.waitForTimeout(400);
      const c=await measure();
      assert.ok(Math.abs(c.intro-a.intro)<3,'heading must stay fixed on reverse scroll');
      assert.ok(c.list>b.list+80,'right content must move back down on reverse scroll');
      await page.screenshot({path:path.join(OUT,'next-steps-desktop.png')});
      await page.setViewportSize({width:390,height:844});
      assert.equal(await intro.evaluate(el=>getComputedStyle(el).position),'static');
      assert.equal(await list.locator('a').count(),4);
      await last.scrollIntoViewIfNeeded();
      assert.ok(await last.isVisible());
      await page.setViewportSize({width:1365,height:533});
      await page.emulateMedia({reducedMotion:'reduce'});
      assert.equal(await intro.evaluate(el=>getComputedStyle(el).position),'static');
      assert.equal(await first.evaluate(el=>getComputedStyle(el).animationName),'none');
    } finally { await page.close(); }
  });
  await check('Planning motion: moving topics, native scroll, arrows and keyboard',async()=>{
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    await page.goto(BASE,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>document.querySelector('#stats')?.classList.contains('is-enhanced'));
    await page.evaluate(()=>document.fonts.ready);
    const track=page.locator('.hm-topic-track');
    assert.equal(await track.evaluate(el=>getComputedStyle(el).animationName),'hm-topic-loop');
    const a=await track.evaluate(el=>getComputedStyle(el).transform);
    await page.waitForTimeout(300);
    assert.notEqual(await track.evaluate(el=>getComputedStyle(el).transform),a);
    await page.locator('.hm-topic-pause').click();
    assert.equal(await track.evaluate(el=>getComputedStyle(el).animationPlayState),'paused');
    await page.locator('.hm-topic-pause').click();
    const root=page.locator('#stats');
    assert.equal(await root.locator('.hm-plan-panel').count(),6);
    await page.waitForFunction(()=>document.querySelector('#stats').classList.contains('is-scroll-stage'));
    const scrollStage=async(i)=>{await page.evaluate(i=>{
      const el=document.querySelector('#stats'),s=getComputedStyle(el);
      const start=el.getBoundingClientRect().top+scrollY+parseFloat(s.paddingTop)-parseFloat(el.style.getPropertyValue('--plan-top'));
      const step=parseFloat(el.style.getPropertyValue('--plan-distance'))/5;
      scrollTo({top:start+i*step,behavior:'instant'});
    },i);await page.waitForFunction(i=>document.querySelector('#stats').dataset.planActive===String(i),i);};
    await page.mouse.move(0,0);
    await scrollStage(0);
    await scrollStage(2);
    await page.waitForTimeout(650);
    assert.equal(await root.locator('.is-active').count(),1);
    assert.ok((await root.locator('.is-active').boundingBox()).width>(await root.locator('.hm-plan-panel:not(.is-active)').first().boundingBox()).width);
    await page.locator('[data-plan-next]').click();
    await page.waitForFunction(()=>document.querySelector('#stats').dataset.planActive==='3');
    await page.locator('[data-plan-prev]').click();
    await page.waitForFunction(()=>document.querySelector('#stats').dataset.planActive==='2');
    await page.locator('[data-plan-prev]').focus();
    await page.keyboard.press('ArrowLeft');
    await page.waitForFunction(()=>document.querySelector('#stats').dataset.planActive==='1');
    await page.setViewportSize({width:1365,height:617});
    await page.waitForFunction(()=>document.querySelector('#stats').classList.contains('is-scroll-stage'));
    await scrollStage(5);
    assert.equal(await page.locator('[data-plan-next]').isDisabled(),true);
    await page.screenshot({path:path.join(OUT,'planning-short-desktop.png')});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(()=>!document.querySelector('#stats').classList.contains('is-scroll-stage'));
    assert.equal(await track.evaluate(el=>getComputedStyle(el).animationName),'none');
    await page.close();
  });
  await check('Institution filters, skill discovery, saved activities and course comparison',async()=>{
    const page=await browser.newPage({viewport:{width:375,height:812},reducedMotion:'reduce'});
    try {
      await page.goto(BASE);
      await page.locator('.hm-q.c4').click();
      await page.locator('.results a').first().waitFor();
      for (const kind of ['College','University','Institute']) {
        await page.selectOption('#institution-kind',kind);
        const labels=await page.locator('.results small').allTextContents();
        assert.ok(labels.length && labels.every(label=>label.startsWith(kind)));
      }
      await page.goto(BASE);
      await page.locator('.hm-q.c5').click();
      await page.locator('.skill-card').first().waitFor();
      assert.equal(await page.locator('.skill-card').count(),24);
      await page.fill('#q','Python');
      await page.locator('.save').first().click();
      await page.reload();
      await page.click('#saved');
      assert.equal(await page.locator('.skill-card').count(),1);
      await page.locator('.skill-card h2 a').click();
      await page.click('.practice button');
      assert.equal(await page.locator('.practice p').getAttribute('lang'),'hi');
      await page.getByText('Compare online courses',{exact:true}).click();
      await page.locator('[data-compare]').first().click();
      await page.locator('[data-compare]').nth(1).click();
      assert.equal(await page.locator('.compare-grid > div').count(),2);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    } finally { await page.close(); }
  });
  await check('Student and school preview: search, verification fallback, brief and withdrawal',async()=>{
    const page=await browser.newPage({viewport:{width:375,height:812},hasTouch:true,isMobile:true});
    await page.goto(BASE,{waitUntil:'domcontentloaded'});
    await page.fill('#journey-query','architecture');
    await page.press('#journey-query','Enter');
    await page.locator('#list a').first().waitFor();
    assert.ok(await page.locator('#list a').count()>0);
    await page.goto(new URL('pathways/',BASE).href);
    await page.selectOption('#year','2027');
    assert.match(await page.innerText('#result'),/Needs verification/);
    await page.locator('.fees').first().fill('10000');
    await page.locator('.living').first().fill('7000');
    await page.locator('.years').first().fill('5');
    await page.selectOption('#language','hi');
    assert.match(await page.innerText('#brief'),/85,000/);
    assert.match(await page.innerText('#brief'),/खर्च/);
    await page.goto(new URL('schools/',BASE).href);
    assert.ok(await page.isDisabled('#attendance'));
    await page.check('#permission');
    await page.selectOption('#attendance','Attended');
    await page.check('#briefReady');
    await page.click('#session button[type=submit]');
    assert.match(await page.innerText('#saved'),/Review/);
    await page.check('#source');
    await page.click('#session button[type=submit]');
    assert.match(await page.innerText('#saved'),/recorded/);
    await page.uncheck('#permission');
    assert.ok(await page.isDisabled('#attendance'));
    assert.match(await page.innerText('#saved'),/withdrawn/);
    await page.close();
  });
}finally{
  fs.writeFileSync(path.join(OUT,'results.json'),JSON.stringify({failed,results},null,2));
  await browser.close();
}
console.log('VISUAL_QA_RESULTS',JSON.stringify({failed,results}));
if(failed)process.exitCode=1;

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
// A failed wheel image previously left both arches empty. Verify the artwork,
// dimensions and contact line independently of the bus image's load event.
const checkBusWheels = async page => {
  const wheels=await page.locator('.bus').evaluate(bus=>{
    const body=bus.getBoundingClientRect();
    return [...bus.querySelectorAll('.wheel')].map(wheel=>{
      const art=wheel.querySelector('svg');
      const box=wheel.getBoundingClientRect();
      return {
        drawn:art && art.getBBox().width===70 && art.getBBox().height===70 && art.checkVisibility({checkOpacity:true}),
        x:(box.x+box.width/2-body.x)/body.width,
        y:(box.y+box.height/2-body.y)/body.height,
        size:wheel.offsetWidth,
        square:Math.abs(wheel.offsetWidth-wheel.offsetHeight)<=1,
        rotation:wheel.style.transform
      };
    });
  });
  assert.equal(wheels.length,2);
  wheels.forEach((wheel,i)=>{
    assert.ok(wheel.drawn && wheel.square && wheel.size>0,'each tyre must have visible, circular artwork');
    assert.ok(Math.abs(wheel.x-[166,530][i]/600)<0.01 && Math.abs(wheel.y-165/200)<0.02,'tyre must sit in its arch');
    assert.match(wheel.rotation,/^rotate\(/);
  });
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
    assert.equal(await page.locator('#next-steps, #student-stage, .hm-next, details.hm-direction').count(),0);
    assert.equal(await page.getByText(/make your next decision with confidence/i).count(),0);
    assert.equal(await page.locator('#stats + #counsellors').count(),1);
    assert.equal(await page.locator('#trust, .hm-src').count(),0,'Removed homepage sections must not return');
    assert.equal(await page.getByText('How Scholyn builds trust',{exact:true}).count(),0);
    for(const selector of ['.scholyn-public-links','.scholyn-public-menu','.hm-services','footer']){
      assert.equal(await page.locator(selector+' a[href="./career-guidance/"]').count(),1);
    }
    assert.equal(await page.locator('#questions a[href*="type=Guide"]').count(),0);
    assert.equal(await page.locator('#counsellors a[href*="type=Guide"]').count(),0);
    assert.equal(await page.locator('#questions .hm-q').count(),4);
    assert.deepEqual(await page.locator('#questions .hm-q').evaluateAll(cards=>cards.map(a=>a.getAttribute('href'))),
      ['./discover/?type=Career','./discover/?type=Course','./discover/?type=Exam','./universities/']);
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
    await page.route('**/journey/wheel.svg*',route=>route.abort());
    await page.goto(BASE,{waitUntil:'domcontentloaded'});
    await page.waitForTimeout(1800);
    await checkBusWheels(page);
    for(const [p,name] of [[0,'hero'],[1,'bend'],[2,'stream'],[3,'exam'],[4,'course'],[5,'college']]){
      await scene(page,p,1400);
      await page.screenshot({path:path.join(OUT,'desktop-'+name+'.png')});
      assert.equal(await stage(page),p===0?0:p===1?1:p);
    }
    assert.equal(await page.locator('.stops').isHidden(),false);
    await page.close();
  });
  await check('Animated chapter buttons open the same directories as the cards, shortcuts and footer',async()=>{
    const routes=[
      [1,'discover','Career','Careers','careers'],
      [3,'entrance','Exam','Exams','exams'],
      [4,'programme','Course','Courses','courses'],
      [5,'college','Institution','Colleges & Universities','institutions']
    ];
    for(const [width,height] of [[1364,660],[390,844]]){
      const page=await browser.newPage({viewport:{width,height},isMobile:width<600,hasTouch:width<600});
      try {
        for(const [index,id,type,heading,section] of routes){
          await page.goto(BASE,{waitUntil:'domcontentloaded'});
          await page.waitForSelector('.hm-journey.is-open[data-ready="true"]');
          const href=type==='Institution' ? './universities/' : './discover/?type='+type;
          for(const selector of ['.hm-shortcuts','#questions','footer']){
            assert.equal(await page.locator(selector+' a[href="'+href+'"]').count(),1,selector+' '+type);
          }
          await scene(page,index,0);
          await page.waitForFunction(id=>{
            const slide=document.getElementById(id);
            return !slide.inert && Number(getComputedStyle(slide).opacity)>.98;
          },id,{timeout:8000});
          const button=page.locator('#'+id+' .hm-pill');
          assert.equal(await button.getAttribute('href'),href);
          await button.click({timeout:8000});
          await page.waitForURL(new URL(href,BASE).href,{timeout:8000});
          if(type==='Institution'){
            await page.locator('#cardsGrid article').first().waitFor({timeout:8000});
            assert.equal(await page.locator('#cardsGrid article').count(),24);
            assert.ok(await page.locator('#searchInput').isVisible());
            continue;
          }
          await page.locator('body.directory.'+section+' .dir-item').first().waitFor({timeout:8000});
          assert.equal(await page.innerText('#heading'),heading);
          assert.equal(await page.locator('#choices,#filters').count(),0);
          assert.ok(await page.locator('#field').isVisible() || await page.locator('#open-filters').isVisible());
          assert.ok(await page.locator('#saved').isVisible());
        }
      } finally { await page.close(); }
    }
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
      await checkBusWheels(page);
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
  await check('Career guidance page, responsive paths and stage suggestions',async()=>{
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    const guidance=new URL('career-guidance/',BASE).href;
    try {
      await page.goto(BASE);
      assert.equal(await page.getByText(/find your own path with confidence/i).count(),0);
      assert.equal(await page.locator('.hm-services > .hm-global').getAttribute('href'),'./study-abroad/');
      const card=page.locator('a.hm-direction');
      for(const [width,columns] of [[1440,4],[1024,4],[768,2],[375,1],[320,1]]){
        await page.setViewportSize({width,height:850});
        const cards=await page.locator('.hm-q').evaluateAll(items=>items.map(i=>i.getBoundingClientRect().top));
        assert.equal(cards.filter(y=>y===cards[0]).length,columns);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      }
      await card.press('Enter');
      await page.waitForURL(guidance);
      assert.equal(await page.locator('h1').innerText(),'Make your next decision with confidence.');
      for (const [stage,target] of [
        ['senior','../discover/?type=Exam'], ['graduate','../universities/'],
        ['college','../skills/'], ['secondary','../pathways/#subjects']
      ]) {
        await page.locator(`button[data-stage="${stage}"]`).click();
        assert.equal(await page.locator('button[data-stage][aria-pressed="true"]').getAttribute('data-stage'),stage);
        assert.equal(await page.locator('#sec1-primary-cta').getAttribute('href'),target);
        assert.equal(new URL(page.url()).hash,'#stage='+stage);
      }
      for(const width of [320,375,768,1024,1440]){
        await page.setViewportSize({width,height:900});
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        if(width===375 || width===1440) await page.screenshot({path:path.join(OUT,'guidance-'+width+'.png'),fullPage:true});
      }
      await page.emulateMedia({reducedMotion:'reduce'});
      assert.ok(await page.locator("button[data-stage]").evaluateAll(buttons => buttons.every(button => getComputedStyle(button).transitionDuration === "0s")));
      await page.locator('header a[href="../"]').click();
      await page.waitForURL(BASE);
      await page.locator('header .scholyn-public-links a[href="./career-guidance/"]').click();
      await page.waitForURL(guidance);
      await page.goto(new URL('#next-steps',BASE).href,{waitUntil:'commit'});
      await page.waitForURL(guidance);
    } finally { await page.close(); }
  });
  await check('Planning motion: static shortcuts, native scroll, arrows and keyboard',async()=>{
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    await page.goto(BASE,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>document.querySelector('#stats')?.classList.contains('is-enhanced'));
    await page.evaluate(()=>document.fonts.ready);
    assert.equal(await page.locator('.hm-shortcuts a').count(),6);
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
    await page.close();
  });
  await check('Separate directories, fields, degree groups and shortlists',async()=>{
    const page=await browser.newPage({viewport:{width:375,height:812},reducedMotion:'reduce'});
    const feeds=[];
    page.on('request',request=>{
      const file=new URL(request.url()).pathname.split('/').pop();
      if (/^(directory-.*|discovery|skills)\.json$/.test(file)) feeds.push(file);
    });
    try {
      for(const [type,feed] of [['Career','careers'],['Course','courses'],['Exam','exams']]){
        feeds.length=0;
        await page.goto(new URL('discover/?type='+type,BASE).href);
        await page.locator('.dir-item').first().waitFor();
        assert.deepEqual(feeds,['directory-'+feed+'.json']);
        assert.equal(await page.locator('#choices,#filters,a[href*="skills/"]').count(),0);
        for(const field of ['Engineering','Design']){
          await page.fill('#query',field);
          const count=parseInt(await page.textContent('#status'));
          assert.ok(count>0);
          await page.click('#open-filters');
          await page.selectOption('#field',field);
          await page.click('#apply');
          assert.equal(await page.inputValue('#query'),'');
          assert.equal(parseInt(await page.textContent('#status')),count);
          await page.click('#reset');
        }
        assert.equal(await page.textContent('#saved-count'),{Career:'0',Course:'1',Exam:'2'}[type]);
        await page.locator('.dir-pin').first().click();
        await page.click('#saved');
        await page.click('#view-saved');
        await page.reload();
        await page.locator('.dir-item').first().waitFor();
        assert.equal(await page.locator('.dir-item').count(),1);
        await page.click('#reset');
        if(type==='Course'){
          for(const [query,degree] of [['BSc','B.Sc.'],['M.Sc','M.Sc.'],['B Des','B.Des']]){
            await page.fill('#query',query);
            assert.deepEqual(await page.locator('.dir-degree').allTextContents(),[degree]);
          }
        }
        if(type==='Course'){
          await page.fill('#query','Master of Science');
          assert.ok(parseInt(await page.textContent('#status'))>=100);
          await page.fill('#query','MSc Physics');
          await page.getByRole('link',{name:'M.Sc. Physics',exact:true}).click();
          await page.locator('#guide details[open]').waitFor();
          assert.equal(new URL(await page.getAttribute('#guide .dir-site','href')).hostname,'admission.uod.ac.in');
          await page.click('#guide .dir-back');
          await page.locator('.dir-item').first().waitFor();
          assert.equal(await page.inputValue('#query'),'MSc Physics');
        }
        if(type==='Exam'){
          await page.click('#quick button[value="Design"]');
          await page.click('#open-filters');
          await page.click('#selectors button[value="Postgraduate"]');
          await page.click('#apply');
          assert.ok((await page.locator('.dir-open').allTextContents()).includes('CEED'));
        }
        {
          await page.locator('.dir-open').first().click();
          await page.locator('#guide details').first().waitFor();
          assert.equal(await page.locator('#guide a[href*="skills/"],#guide a[href*="pathways/"]').count(),0);
          await page.click('#guide .dir-back');
          await page.locator('.dir-item').first().waitFor();
        }
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      }
    } finally { await page.close(); }
  });
  await check('Discover preview, compare, layout, shortlist and keyboard controls',async()=>{
    const page=await browser.newPage({viewport:{width:1280,height:840},reducedMotion:'reduce'});
    try {
      for(const type of ['Course','Exam','Career']){
        await page.goto(new URL('discover/?type='+type,BASE).href);
        await page.locator('.dir-item').first().waitFor();
        assert.equal(await page.locator('#quick button').count(),7);
        assert.equal(await page.locator('.dir-item').count(),24);
        await page.keyboard.press('/');
        assert.equal(await page.evaluate(()=>document.activeElement.id),'query');
        await page.click('#more');
        assert.equal(await page.locator('.dir-item').count(),48);
        const names=await page.locator('.dir-open').allTextContents();
        await page.locator('.lib-sheet').first().click();
        await page.locator('#panel .dir-site').first().waitFor({timeout:8000});
        assert.equal(await page.textContent('#panel-title'),names[0]);
        assert.match(await page.getAttribute('#panel .solid','href'),/read=/);
        await page.click('#panel .dir-pin');
        await page.click('#panel [data-compare]');
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('.dir-item .dir-pin').first().getAttribute('aria-pressed'),'true');
        await page.click('#compact');
        await page.locator('.dir-item [data-compare]').nth(1).click();
        await page.locator('.dir-item [data-compare]').nth(2).click();
        assert.ok(await page.locator('.dir-item [data-compare]').nth(3).isDisabled());
        await page.click('#compare-tray .solid');
        assert.equal(await page.locator('#panel thead a').count(),3);
        await page.keyboard.press('Escape');
        await page.click('#saved');
        await page.locator('#panel .lib-saved-item a').nth({Course:0,Exam:1,Career:2}[type]).waitFor({timeout:8000});
        assert.equal(await page.locator('#panel .lib-saved-item a').count(),{Course:1,Exam:2,Career:3}[type]);
        await page.keyboard.press('Escape');
        await page.reload();
        await page.locator('#list.compact .dir-item').first().waitFor();
        assert.equal(await page.locator('.dir-item').count(),48);
        assert.equal(await page.locator('.dir-item .dir-pin').first().getAttribute('aria-pressed'),'true');
        await page.click('#alpha');
        const sorted=await page.locator('.dir-open').allTextContents();
        assert.deepEqual(sorted,[...sorted].sort(new Intl.Collator('en',{numeric:true}).compare));
      }
    } finally {await page.close();}
  });
  await check('Detail views preserve filters and individual checklists on a phone',async()=>{
    const page=await browser.newPage({viewport:{width:375,height:812}});
    try{
      for(const [type,query,title] of [['Course','product design','B.Des Product Design'],['Career','cloud solutions architect','Cloud Solutions Architect'],['Exam','TANCET','TANCET']]){
        await page.goto(new URL('discover/?type='+type,BASE).href);
        await page.locator('.dir-item').first().waitFor();
        await page.fill('#query',query);
        await page.getByRole('link',{name:title,exact:true}).click();
        await page.locator('#guide details').first().waitFor();
        assert.equal(await page.innerText('#guide h1'),title);
        assert.ok(await page.locator('#guide details').count()>=5);
        assert.ok(await page.locator('#guide .study-sources a').count());
        await page.locator('#guide .study-controls button').click();
        assert.equal(await page.locator('#guide details:not([open])').count(),0);
        await page.locator('.study-plan input').first().check();
        await page.reload();
        await page.locator('.study-plan input').first().waitFor();
        assert.ok(await page.locator('.study-plan input').first().isChecked());
        for(const href of await page.locator('.study-related a').evaluateAll(items=>items.map(a=>a.href))){
          assert.equal(new URL(href).searchParams.get('type'),type);
        }
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
        await page.locator('#guide .dir-back').first().click();
        await page.locator('.dir-item').first().waitFor();
        assert.equal(await page.inputValue('#query'),query);
      }
    }finally{await page.close();}
  });
  await check('Institution filters, skill discovery, saved activities and course comparison',async()=>{
    const page=await browser.newPage({viewport:{width:375,height:812},reducedMotion:'reduce'});
    try {
      await page.goto(BASE);
      await page.locator('.hm-q.c4').click();
      await page.locator('#cardsGrid article').first().waitFor();
      await page.click('#toggleMobileFiltersBtn');
      for (const kind of ['College','University','Institute']) {
        await page.selectOption('#institution-kind',kind);
        const labels=await page.locator('#cardsGrid article').evaluateAll(nodes=>nodes.map(n=>n.dataset.kind));
        assert.ok(labels.length && labels.every(label=>label===kind));
      }
      await page.goto(new URL('discover/?type=Institution&read=universities/aiims-new-delhi/',BASE).href);
      await page.locator('#profileModal').waitFor();
      assert.equal(await page.locator('#profileModal [data-ptab]').count(),6);
      await page.goto(BASE);
      await page.locator('.all-skills').click();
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
  await check('Student search, verification fallback, family brief and school role selection',async()=>{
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
    await page.route('**/*', route => new URL(route.request().url()).origin === new URL(BASE).origin ? route.continue() : route.abort());
    await page.goto(new URL('schools/?from=assessment',BASE).href);
    for (const [role, application] of [['counsellor','counselor'],['principal','school'],['student','student']]) {
      const tab = page.locator('#role-'+role);
      await tab.press('Enter');
      assert.equal(await tab.getAttribute('aria-selected'), 'true');
      const panel = page.locator('#panel-'+role);
      assert.ok(await panel.isVisible());
      assert.equal(await page.locator('[role="tabpanel"]:visible').count(),1);
      const frame = new URL(await panel.locator('iframe').getAttribute('src'),BASE);
      assert.equal(frame.pathname,new URL('auth/register-'+application+'.html',BASE).pathname);
      const login = new URL(await panel.locator('a[href*="login.html"]').first().getAttribute('href'),page.url());
      assert.equal(login.searchParams.get('mode'),'school');
      assert.equal(login.searchParams.get('next'),new URL('assessment/',BASE).href);
    }
    assert.equal(await page.locator('#attendance, #session').count(),0);
    await page.close();
  });
  await check('School Dashboard branding, school questions and isolated role entry', async () => {
    for (const width of [320, 375, 768, 1024, 1440]) {
      const page = await browser.newPage({viewport:{width,height:820}, reducedMotion:'reduce'});
      page.setDefaultTimeout(8000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      try {
        await page.goto(BASE,{waitUntil:'domcontentloaded'});
        const section = page.locator('#counsellors');
        assert.equal(await section.getByRole('heading',{name:'School Dashboard'}).count(),1);
        assert.equal(await section.getByRole('link').count(),1);
        assert.equal(await section.locator('svg.hm-school-art').count(),1);
        await section.getByRole('link',{name:'Explore the School Dashboard'}).click();
        assert.match(page.url(), /\/school-dashboard\/$/);
        assert.equal(await page.locator('#brandHomeBtn img').getAttribute('src'),'../assets/images/logo.png');
        assert.ok(await page.locator('#brandHomeBtn img').evaluate(img => img.complete && img.naturalWidth > 0));
        assert.match(await page.locator('.school-preview-note').innerText(), /Fictional records only/);
        assert.equal(await page.locator('#tabContent svg').first().evaluate(el => el.animationsPaused()), true);
        for (const [role, expected] of [['Counsellor',/Counsellor mastery path/i],['Principal',/Principal governance view/i],['Student',/Student Dashboard/i]]) {
          const roleButton = page.getByRole('button',{name:role,exact:true});
          await roleButton.press('Enter');
          assert.equal(await roleButton.getAttribute('aria-pressed'),'true');
          const form = page.locator('#schoolRoleEntry');
          const submit = page.getByRole('button',{name:`Open ${role} Dashboard`});
          assert.equal(await form.getByLabel('School code').count(),1);
          assert.equal(await form.getByLabel(role==='Student'?'Student email':`${role} work email`).count(),1);
          if (role !== 'Student') {
            assert.equal(await form.getByLabel(`${role} full name`).count(),1);
            assert.equal(await form.getByLabel('Phone number').count(),1);
          }
          await submit.click();
          assert.equal(await form.isVisible(), true, 'Blank entry must not unlock a role');
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), role + ' entry overflows at ' + width);
          await page.getByRole('button',{name:'Fill sample details'}).click();
          if (width===375) {
            await form.getByLabel('School code').fill('SCH-NO-001');
            await submit.click();
            assert.match(await form.getByRole('alert').innerText(),/School code not found/);
            await form.getByLabel('School code').fill('SCH-DEMO-001');
          }
          await submit.click();
          assert.match(await page.locator('main').innerText(),expected);
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), role + ' overflows at ' + width);
          if (role === 'Counsellor') {
            await page.getByRole('button',{name:/My Students/}).click();
            assert.match(await page.locator('main').innerText(), /Demo Student A/);
          }
          if (role === 'Student') {
            await page.getByRole('button',{name:/Exam Results/}).click();
            assert.match(await page.locator('main').innerText(), /Practice assessment/);
          }
          await page.getByRole('button',{name:'Switch role'}).click();
        }
        if (width === 375) {
          const before = await page.evaluate(() => JSON.stringify(localStorage));
          await page.getByRole('button',{name:'New student'}).click();
          await page.getByRole('button',{name:'Fill sample details'}).click();
          const form = page.locator('#schoolRoleEntry');
          assert.equal(await form.getByRole('group',{name:/Class 11–12 subjects/}).isVisible(), true);
          await form.getByLabel('Class / grade').selectOption('Class 9');
          assert.equal(await form.getByRole('group',{name:/Class 11–12 subjects/}).isVisible(), false);
          await page.getByRole('button',{name:'Open Student Dashboard'}).click();
          assert.match(await page.locator('main').innerText(), /New Demo Student/);
          assert.equal(await page.evaluate(() => JSON.stringify(localStorage)),before);
          await page.getByRole('button',{name:'Switch role'}).click();
          await page.getByRole('button',{name:'Counsellor',exact:true}).click();
          await page.getByRole('button',{name:'Register a school'}).click();
          await page.getByRole('button',{name:'Fill sample details'}).click();
          await page.getByRole('button',{name:'Open Counsellor Dashboard'}).click();
          assert.match(await page.locator('#counsellorSchoolBadge').innerText(), /Example School/);
          await page.getByRole('button',{name:/My Students/}).click();
          assert.doesNotMatch(await page.locator('main').innerText(),/Demo Student A/);
          await page.getByRole('button',{name:'Switch role'}).click();
          await page.getByRole('button',{name:'Principal',exact:true}).click();
          await page.getByRole('button',{name:'Register a school'}).click();
          await page.getByRole('button',{name:'Fill sample details'}).click();
          await page.getByRole('button',{name:'Open Principal Dashboard'}).click();
          assert.match(await page.locator('main').innerText(),/Example School/);
          assert.doesNotMatch(await page.locator('main').innerText(),/Demo Student A/);
        }
        await page.reload();
        assert.equal(await page.getByRole('button',{name:/Admin Login/}).count(),0);
        assert.deepEqual(errors, []);
      } finally { await page.close(); }
    }
    const motion = await browser.newPage({viewport:{width:1280,height:900}});
    try {
      await motion.goto(BASE,{waitUntil:'domcontentloaded'});
      const scene = motion.locator('.hm-school-art');
      await scene.scrollIntoViewIfNeeded();
      await motion.locator('.hm-school-art.is-playing').waitFor();
      assert.equal(await scene.locator('.hm-school-flag').evaluate(el=>getComputedStyle(el).animationName),'hm-school-wave');
    } finally { await motion.close(); }
  });
}finally{
  fs.writeFileSync(path.join(OUT,'results.json'),JSON.stringify({failed,results},null,2));
  await browser.close();
}
console.log('VISUAL_QA_RESULTS',JSON.stringify({failed,results}));
if(failed)process.exitCode=1;

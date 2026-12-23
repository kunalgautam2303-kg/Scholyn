import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const origin = process.env.SCHOLYN_QA_ORIGIN || 'http://127.0.0.1:4175';
const browser = await chromium.launch({headless:true, executablePath:process.env.SCHOLYN_CHROMIUM, args:['--no-sandbox']});
try {
  for(const width of [320,375,768,1024,1440]){
    const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
    const page=await context.newPage();
    await page.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
    for (const id of ['icar-aieea','ca-foundation']){
      await page.goto(origin+'/exams/'+id+'/');
      const eligible=await page.locator('#exam-eligibility').innerText();
      if(id==='icar-aieea') assert.match(eligible,/bachelor’s degree.*not Class 12 alone/s);
      else assert.match(eligible,/Class 10.*Class 12.*four months/s);
      assert.ok(await page.getByRole('heading',{name:/Eligibility: who can apply/i}).isVisible());
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),id+' overflow '+width);
    }
    await page.goto(origin+'/discover/?q=agricultural%20engineering');
    const cards=page.locator('a').filter({hasText:'Two reviewed programme guides'});
    await cards.first().waitFor({timeout:15000});
    const hits=await cards.filter({hasText:/B\.?\s*Tech(?: in)? Agricultural Engineering/i}).count();
    assert.equal(hits,1,'duplicate general search result');
    await cards.filter({hasText:/B\.?\s*Tech(?: in)? Agricultural Engineering/i}).click();
    await page.getByRole('navigation',{name:'Reviewed programme examples',exact:true}).waitFor();
    const choice=page.getByRole('navigation',{name:'Reviewed programme examples',exact:true});
    assert.equal(await choice.getByRole('link').count(),1);
    const destination=await choice.getByRole('link').getAttribute('href');
    await choice.getByRole('link').click();
    await page.getByRole('navigation',{name:'Reviewed programme examples',exact:true}).waitFor();
    assert.ok(page.url().includes(destination.split('read=')[1]));
    // Distinct source examples must still resolve through both original
    // dedicated Course directory read paths as well as direct guide URLs.
    for(const [id,expected] of [['b-tech-biotechnology','TNAU'],['btech-in-biotechnology','NIT Warangal']]){
      await page.goto(origin+'/discover/?type=Course&read='+encodeURIComponent('courses/'+id+'/'));
      await page.locator('#guide').getByText(/Which programme this guide covers/i).waitFor({timeout:15000});
      assert.match(await page.locator('#guide').innerText(),new RegExp(expected,'i'));
      assert.ok(await page.getByRole('navigation',{name:'Reviewed programme examples',exact:true}).isVisible());
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),id+' overflow '+width);
    }
    await context.close();
    console.log('Verified direct exam profiles, grouped search and both original course-reader routes at',width);
  }
}finally{await browser.close();}

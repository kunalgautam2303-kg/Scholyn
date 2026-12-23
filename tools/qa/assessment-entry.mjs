import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=new URL(process.env.SCHOLYN_ENTRY_URL || 'http://127.0.0.1:4173/Scholyn/');
const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.SCHOLYN_CHROMIUM?{executablePath:process.env.SCHOLYN_CHROMIUM}:{})});
try{
 for(const width of [320,375,768,1024,1440]){
  const page=await browser.newPage({viewport:{width,height:760},reducedMotion:'reduce'});
  const errors=[],remote=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{if(new URL(route.request().url()).origin===base.origin)return route.continue();remote.push(route.request().url());return route.abort()});
  await page.goto(base.href);
  const launch=page.locator('#assessment-launcher');
  await launch.waitFor({state:'visible'});
  assert.equal((await launch.locator('.assessment-launcher-copy').innerText()).trim(),'Career Assessment');
  assert.doesNotMatch(await launch.getAttribute('aria-label'),/110/);
  assert.equal(await page.getByText('₹110',{exact:false}).count(),0);
  assert.equal(await launch.getAttribute('href'),'./assessment-access/');
  const geometry=()=>launch.evaluate(el=>{const r=el.getBoundingClientRect();return {left:r.left,bottom:innerHeight-r.bottom,right:r.right,height:r.height,scroll:scrollY,position:getComputedStyle(el).position}});
  const first=await geometry();
  assert.equal(first.position,'fixed');
  assert.ok(first.left>=0&&first.left<30&&first.bottom>=0&&first.bottom<35&&first.right<=width-45&&first.height>=44);
  for(const fraction of [.2,.5,1]){
   await page.evaluate(f=>scrollTo(0,(document.documentElement.scrollHeight-innerHeight)*f),fraction);
   await page.waitForFunction(()=>scrollY>0);
   const g=await geometry();
   assert.ok(Math.abs(g.left-first.left)<=1&&Math.abs(g.bottom-first.bottom)<=1,JSON.stringify({width,first,g}));
   assert.ok(await launch.isVisible());
   assert.equal(await launch.evaluate(el=>document.elementFromPoint(el.getBoundingClientRect().left+10,el.getBoundingClientRect().top+10)?.closest('#assessment-launcher')===el),true,'launcher cannot be covered by journey');
  }
  await launch.focus();await launch.press('Enter');
  await page.waitForURL(new URL('assessment-access/',base).href);
  assert.ok(await page.getByRole('heading',{name:'Discover your strengths. Explore your next step.'}).isVisible());
  assert.ok(await page.getByText('₹110',{exact:true}).isVisible());
  assert.ok(await page.getByText(/Online checkout is not open yet/).isVisible());
  assert.equal(await page.locator('form, #viewSetup, #psychometricTest').count(),0);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]);
  await page.close();console.log('Fixed assessment entry + locked landing verified at',width);
 }
}finally{await browser.close()}

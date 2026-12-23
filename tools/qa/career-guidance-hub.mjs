import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {chromium} from "playwright";

const root = "http://127.0.0.1:4173/Scholyn/";
const hub = root + "career-guidance/";
const privateGuide = root + "careers/stream-guide.html";
const browser = await chromium.launch({headless:true,args:["--no-sandbox"],...(process.env.SCHOLYN_CHROMIUM?{executablePath:process.env.SCHOLYN_CHROMIUM}:{})});
await mkdir("artifacts/guidance-hub-qa", {recursive:true});
try {
  for (const width of [320,375,768,1024,1440]) {
    const page = await browser.newPage({viewport:{width,height:900},reducedMotion:"reduce"});
    const errs = [], crossOrigin = [], missing = [];
    page.on("pageerror", error=>errs.push(error.message));
    page.on("response", response=>{ if (response.status()>=400) missing.push(response.url()); });
    await page.route("**/*", route=>{
      if (route.request().url().startsWith(root)) return route.continue();
      crossOrigin.push(route.request().url());
      return route.abort();
    });
    await page.goto(hub + "#stage=graduate");
    await page.locator("#compare-heading").getByText(/post-school routes/i).waitFor();
    assert.equal(await page.locator('[data-stage="graduate"]').getAttribute("aria-pressed"),"true");
    assert.equal(await page.evaluate(()=>window.SCHOLYN_PAGES_PREVIEW),undefined,"Public hub must not initialize account scripts");
    assert.equal(await page.getByRole("link",{name:/open the Class 10 guide/i}).getAttribute("href"),"../careers/stream-guide.html");
    const counsellorLink=page.getByRole("link",{name:/Browse counsellor directory/i});
    assert.equal(await counsellorLink.getAttribute("href"),"../experts/");
    assert.ok(await counsellorLink.isVisible());
    const card=page.locator('#guidance-counsellor-card');
    await card.getByRole('heading',{name:'Connect with our Certified Career Counsellor'}).waitFor();
    assert.equal(await card.getByText('Kunal Gautam',{exact:true}).count(),1);
    assert.ok(await card.locator('img').evaluate(img=>img.complete && img.naturalWidth>0));
    const wa=card.getByRole('link',{name:'Connect on WhatsApp'});
    assert.ok(await wa.isVisible());
    const waUrl=new URL(await wa.getAttribute('href'));
    assert.equal(waUrl.origin,'https://wa.me');
    assert.equal(waUrl.pathname,'/918791062303');
    assert.ok(await wa.evaluate(el=>el.getBoundingClientRect().height>=44));
    await wa.focus();
    assert.ok(await wa.evaluate(el=>el===document.activeElement));
    const cardRect=await card.boundingBox(), headingRect=await page.locator('h1').boundingBox();
    assert.ok(width>=1024?cardRect.x>headingRect.x+headingRect.width-1:cardRect.y>headingRect.y+headingRect.height,
      'Counsellor panel occupies the right side on desktop and stacks on mobile');
    for (const [stage,re] of [
      ["college",/internship or first job/i],["senior",/engineering & technology/i],["secondary",/vocational \/ skill-based/i]
    ]) {
      await page.locator(`[data-stage="${stage}"]`).click();
      await page.locator("#compare-grid").getByRole("heading",{name:re}).waitFor();
      assert.equal(new URL(page.url()).hash,"#stage="+stage);
      assert.equal(await page.locator('[data-stage][aria-pressed="true"]').count(),1);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth + 1),`overflow ${width}, ${stage}`);
    }
    assert.equal(await page.locator('a[href*="/assessment/"],a[href*="career-assessment"],#preview-info').count(),0);
    assert.equal(await page.getByRole('button',{name:/full assessment/i}).count(),0);
    await page.screenshot({path:`artifacts/guidance-hub-qa/guidance-${width}.png`});
    const compare = page.locator("#compare-grid .toggle-h2h-btn");
    await compare.nth(0).click();
    await compare.nth(1).click();
    await page.locator("#compare-h2h-panel").getByRole("table").waitFor({state:"visible"});
    await page.locator("#cmp-view-matrix").click();
    const matrix = page.getByRole("region",{name:"Full comparison matrix"});
    await matrix.getByRole("table").waitFor({state:"visible"});
    assert.deepEqual((await matrix.locator('thead th[scope="col"]').allTextContents()).map(s=>s.trim()),
      ["Factor","Science","Commerce","Arts & Humanities","Vocational / skill-based"]);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth + 1),`matrix overflow ${width}`);
    await page.locator("#cmp-view-cards").click();
    await page.locator("#compare-grid .save-cmp-btn").first().click();
    for (let i=1;i<=5;i++) {
      const choice=page.locator(`.quiz-option[data-q="q${i}"]`).first();
      await choice.focus();
      await choice.press("Space");
      assert.equal(await choice.getAttribute("aria-pressed"),"true");
      assert.ok(await choice.evaluate(el=>el===document.activeElement),"Answer retains keyboard focus");
    }
    await page.locator("#quiz-result-panel").getByRole("heading",{name:"Science",exact:true}).waitFor();
    await page.getByRole("button",{name:/my plan/i}).click();
    const dialog=page.getByRole("dialog",{name:"My Saved Guidance Plan"});
    await dialog.getByText("Science",{exact:true}).waitFor();
    await dialog.getByRole("button",{name:"Clear all"}).click();
    await dialog.getByText("No saved items yet").waitFor();
    await page.keyboard.press("Escape");
    await dialog.waitFor({state:"hidden"});
    const search=page.locator("#faq-search");
    await search.fill("123zz");
    await page.locator("#faq-list").getByText(/No matching questions/i).waitFor();
    await search.fill("portfolio");
    await search.fill("");
    assert.ok(await page.locator("#faq-list .faq-toggle").count() >= 4);
    if (width <= 375) {
      const menu=page.getByRole("button",{name:"Toggle navigation menu"});
      await menu.click();
      assert.equal(await menu.getAttribute("aria-expanded"),"true");
      await page.locator("#mobile-menu a").first().click();
      assert.equal(await menu.getAttribute("aria-expanded"),"false");
    }
    assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0,"Public guidance stores no cross-page user data");
    assert.deepEqual(errs,[]);
    assert.deepEqual(crossOrigin,[]);
    assert.deepEqual(missing,[]);
    await page.close();
    console.log("Guidance hub verified at",width);
  }
  const liveLinkTest = await browser.newPage();
  await liveLinkTest.route("**/*", route=>route.request().url().startsWith(root) ? route.continue() : route.abort());
  await liveLinkTest.goto(hub);
  await liveLinkTest.getByRole("link",{name:/Browse counsellor directory/i}).click();
  await liveLinkTest.waitForURL(root+"experts/");
  await liveLinkTest.getByRole("heading",{name:"No verified counselors are listed yet."}).waitFor();
  assert.equal(await liveLinkTest.locator(".expert-card").count(),0);
  await liveLinkTest.goto(hub);
  await liveLinkTest.getByRole("link",{name:/open the Class 10 guide/i}).click();
  await liveLinkTest.waitForURL(url=>url.pathname.endsWith("/auth/student-guide-login.html"));
  assert.equal(new URL(liveLinkTest.url()).searchParams.get("next"),privateGuide);
  assert.equal(await liveLinkTest.getByLabel("Email ID").isEnabled(),false,"Pages placeholder must not accept real credentials");
  console.log("Verified isolated Pages hand-off to the protected Class 10 guide");
} finally {
  await browser.close();
}

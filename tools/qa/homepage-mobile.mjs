import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';

const base = process.env.SCHOLYN_TEST_URL || 'http://127.0.0.1:4173/';
const evidence = process.env.SCHOLYN_MOBILE_EVIDENCE;
if (evidence) await mkdir(evidence, {recursive:true});
const projects = [
  [chromium, [{ width: 320, height: 568 }, { width: 375, height: 667 }, { width: 430, height: 932 },
    { width: 768, height: 900 }, { width: 1024, height: 800 }, { width: 1440, height: 900 }]],
  ...(process.env.SCHOLYN_TEST_WEBKIT === '1' ? [[webkit, [{ width: 390, height: 844 }]]] : []),
];
for (const [engine, sizes] of projects) {
  const browser = await engine.launch();
  try {
    for (const viewport of sizes) {
      const mobile = viewport.width <= 620;
      const page = await browser.newPage({ viewport, isMobile:mobile, hasTouch:mobile });
      const errors = [];
      page.on('pageerror', e => errors.push(String(e)));
      // Exercise the isolated static homepage without contacting any live provider.
      await page.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
      assert.equal((await page.goto(base)).status(), 200);
      await page.waitForSelector('.hm-journey.is-moving');
      await page.waitForFunction(() => document.fonts.status === 'loaded');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      if (evidence) await page.screenshot({path:`${evidence}/${engine.name()}-${viewport.width}-hero.png`});
      const pagePosition = () => page.evaluate(() => {
        const j = document.querySelector('.hm-journey');
        const distance = parseFloat(j.style.getPropertyValue('--distance'));
        return {start:j.getBoundingClientRect().top + window.scrollY - parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--top')), step:distance / (j.querySelectorAll('.hm-slide').length - 1)};
      });
      const scrollScene = async (index) => {
        const {start,step} = await pagePosition();
        await page.evaluate(top => window.scrollTo({top,behavior:'instant'}), start + index * step);
        await page.waitForFunction(i => !document.querySelectorAll('.hm-slide')[i].inert, Math.floor(index));
      };
      await scrollScene(2); // native scrolling, not Play
      await scrollScene(6.25);
      await page.waitForFunction(() => {
        const plane = document.querySelector('.hm-journey .plane');
        const clouds = document.querySelector('.hm-journey .cloud-pass');
        return !!plane.style.transform && Number(clouds.style.opacity) > 0;
      });
      await scrollScene(7);
      await page.waitForFunction(() => Number(document.querySelector('.hm-journey .graduate').style.opacity) > .95);
      await scrollScene(3);
      if (mobile) {
        await page.setViewportSize({width:viewport.width,height:viewport.height + 55});
        await page.waitForFunction(() => !document.querySelectorAll('.hm-slide')[3].inert);
        const skills = page.locator('#stats');
        const track = skills.locator('.hm-plan-accordion');
        const controls = skills.locator('.hm-plan-controls');
        await skills.scrollIntoViewIfNeeded();
        assert.ok(await skills.evaluate(el => el.classList.contains('is-touch-carousel')));
        assert.match(await skills.locator('.hm-plan-progress').innerText(), /01 \/ 06/);
        assert.ok(await controls.locator('[data-plan-next]').evaluate(el => el.offsetHeight >= 44));
        await controls.locator('[data-plan-next]').click();
        await page.waitForFunction(() => document.querySelector('#stats').dataset.planActive === '1');
        await track.evaluate(el => el.scrollTo({left:el.scrollWidth,behavior:'instant'}));
        await page.waitForFunction(() => document.querySelector('#stats').dataset.planActive === '5');
        assert.equal(await track.locator('.hm-plan-panel[href*="category="]').count(),6);
        assert.match(await track.locator('[aria-current="step"]').getAttribute('href'), /career-practical/);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        if (evidence) await controls.screenshot({path:`${evidence}/${engine.name()}-${viewport.width}-skills-controls.png`});
        await page.emulateMedia({reducedMotion:'reduce'});
        await page.waitForFunction(() => !document.querySelector('.hm-journey').classList.contains('is-moving'));
        await skills.scrollIntoViewIfNeeded();
        await controls.locator('[data-plan-prev]').click();
        await page.waitForFunction(() => document.querySelector('#stats').dataset.planActive === '4');
      } else if (viewport.width >= 1024) {
        assert.equal(await page.locator('#stats.is-touch-carousel').count(),0);
        assert.ok(await page.locator('#stats').evaluate(el => el.classList.contains('is-scroll-stage')));
      }
      assert.deepEqual(errors, []);
      console.log(`${engine.name()} ${viewport.width}×${viewport.height}: layout, native journey, and applicable Skills controls passed`);
      await page.close();
    }
  } finally {
    await browser.close();
  }
}

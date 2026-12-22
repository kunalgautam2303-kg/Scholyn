import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = 'http://127.0.0.1:4173/';
const browser = await chromium.launch();
try {
  for (const width of [320, 375, 768, 1024, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 850 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.clock.setFixedTime(new Date('2026-12-21T12:00:00Z'));
    await page.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
    await page.goto(base + 'universities/');
    const search = page.getByRole('textbox', { name: 'Search colleges and universities' });
    await search.fill('Noida International University');
    const niu = page.locator('article').filter({ has: page.getByRole('heading', { name: 'Noida International University', exact: true }) });
    const niuFee = niu.locator('[data-university-fee]');
    await niuFee.waitFor();
    assert.match(await niuFee.innerText(), /₹6,76,500/);
    assert.match(await niuFee.innerText(), /BPT · domestic total · 2026–27/);
    assert.equal(await niuFee.getByRole('link').getAttribute('href'), 'https://niu.edu.in/courses-fee-structure-for-2026-27/');
    assert.equal(await niuFee.evaluate(el => el.scrollWidth <= el.clientWidth), true);
    await niu.getByRole('button', { name: 'Compare', exact: true }).click();
    await search.fill('AIIMS Delhi');
    const fallback = page.locator('article').filter({ has: page.getByRole('heading', { name: /All India Institute of Medical Sciences, New Delhi|AIIMS New Delhi/ }) }).first();
    await fallback.locator('[data-university-fee]').waitFor();
    const unverified = fallback.locator('[data-university-fee]');
    assert.equal((await unverified.innerText()).trim(), 'Check official site');
    assert.equal(await unverified.getByRole('link').getAttribute('href'), 'https://www.aiims.edu/');
    await fallback.getByRole('button', { name: 'Compare', exact: true }).click();
    await page.locator('#dockCompareNowBtn').click();
    const compare = page.locator('#compareBody');
    assert.match(await compare.innerText(), /₹6,76,500/);
    assert.match(await compare.innerText(), /Check official site/);
    if (width === 1440) {
      await page.goto(base + 'universities/?q=Noida%20International%20University&fee=10l-plus');
      await page.getByText('No matching colleges found.').waitFor();
    }
    await page.goto(base + 'universities/?reviewedFees=1');
    await page.locator('[data-university-fee]').first().waitFor();
    assert.equal(await page.locator('#reviewedFeeToggle').isChecked(), true);
    assert.equal(await page.locator('#cardsGrid article').count(), 2);
    assert.equal(await page.locator('#cardsGrid [data-university-fee]').filter({ hasText: 'Check official site' }).count(), 0);
    await page.locator('[data-clear-chip="reviewedFees"]').click();
    assert.equal(await page.locator('#reviewedFeeToggle').isChecked(), false);
    assert.equal(new URL(page.url()).searchParams.has('reviewedFees'), false);
    if (!(await page.locator('#reviewedFeeToggle').isVisible())) await page.locator('#toggleMobileFiltersBtn').click();
    await page.locator('#reviewedFeeToggle').check();
    assert.equal(await page.locator('#cardsGrid article').count(), 2);
    await page.locator('[data-clear-chip="reviewedFees"]').click();
    await page.goto(base + 'courses-after-12th/');
    const fields = page.getByRole('region', { name: 'Explore 12 fields of study' });
    await fields.waitFor();
    assert.equal(await fields.getByRole('link').count(), 12);
    assert.ok(await fields.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    for (const href of await fields.getByRole('link').evaluateAll(links => links.map(a => a.href))) {
      assert.ok(href.startsWith(base));
      if (width === 1440) {
        const response = await page.request.get(href);
        assert.equal(response.status(), 200, href);
        assert.ok((await response.text()).includes('rel="canonical"'), href);
      }
    }
    assert.deepEqual(errors, []);
    await page.close();
    console.log('Programme fee evidence, fallback and compare at ' + width + 'px.');
  }
} finally {
  await browser.close();
}

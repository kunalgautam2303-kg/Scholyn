import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = 'http://127.0.0.1:4173/';
const browser = await chromium.launch();
try {
  for (const viewport of [{width: 390, height: 750}, {width: 1365, height: 768}]) {
    const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
    await page.route(base + 'demo-search-harness.html', route => route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>School demo harness</title><iframe title="School demo" sandbox="allow-scripts allow-modals allow-forms" src="/school-dashboard/" style="position:fixed;inset:0;width:100%;height:100%;border:none"></iframe>'
    }));
    await page.goto(base + 'demo-search-harness.html');
    const frame = page.frameLocator('iframe');
    await frame.getByRole('button', {name: 'Fill sample details'}).click();
    await frame.getByRole('button', {name: /Open Counsellor Dashboard/}).click();
    const search = frame.getByRole('searchbox', {name: 'Search the school demo'});
    const results = frame.locator('#searchResultsBanner');

    async function assertOpened(locator) {
      await locator.waitFor({state: 'visible'});
      await results.waitFor({state: 'hidden'});
      const placement = await locator.evaluate(element => {
        const box = element.getBoundingClientRect();
        const headerBottom = document.querySelector('body > header').getBoundingClientRect().bottom;
        return { focused: document.activeElement === element, unobscured: box.top >= headerBottom - 1 && box.bottom <= innerHeight };
      });
      assert.deepEqual(placement, {focused: true, unobscured: true});
      assert.equal(await search.inputValue(), '');
    }

    await search.fill('Litmus');
    await results.getByRole('button', {name: /Milestone 8/}).click();
    await assertOpened(frame.locator('.timeline-open-btn[data-mod="8"]').first());
    assert.ok((await frame.locator('.timeline-open-btn[data-mod="8"]').last().textContent()).includes('Reading'));

    await search.fill('Economics');
    await results.getByRole('button', {name: /Subject: Economics/}).click();
    const subject = frame.getByRole('button', {name: 'Economics', exact: true});
    await assertOpened(subject);
    assert.equal(await subject.getAttribute('aria-pressed'), 'true');

    await search.fill('Commercial Pilot');
    await results.locator('.s-jump[data-case="c10"]').click();
    const caseTitle = frame.getByRole('heading', {name: /PCB Student Wants to Become a Commercial Pilot/});
    await assertOpened(caseTitle);
    await frame.getByRole('button', {name: /^Uploaded/}).click();
    await search.fill('Commercial Pilot');
    await results.locator('.s-jump[data-case="c10"]').click();
    await assertOpened(caseTitle);
    assert.ok(await frame.locator('.case-pick-btn[data-cid="c10"]').isVisible());

    await search.fill('NEP 2020');
    await results.getByRole('button', {name: /Milestone 1/}).waitFor();
    await search.press('Enter');
    await assertOpened(frame.locator('.timeline-open-btn[data-mod="1"]').first());

    await search.fill('2 < 3 & 4 > 1');
    const message = results.getByRole('status');
    assert.ok((await message.textContent()).includes('2 < 3 & 4 > 1'));
    await search.press('Escape');
    await results.waitFor({state: 'hidden'});
    assert.equal(await search.inputValue(), '');
    assert.deepEqual(errors, []);
    console.log('School demo search opened milestones, subjects and cases at ' + viewport.width + 'px.');
    await page.close();
  }
} finally {
  await browser.close();
}

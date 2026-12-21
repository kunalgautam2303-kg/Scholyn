import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const base = 'http://127.0.0.1:4173/';
const guide = base + 'careers/stream-guide.html';
const login = base + 'auth/student-guide-login.html';
const browser = await chromium.launch();
await mkdir('artifacts/student-guide-qa', {recursive:true});
const fakeBackend = `
  window.ScholynFirebase = {
    async getCurrentSession() {
      const status = sessionStorage.getItem("qa-status");
      return status ? { uid:"qa-student", role:"student", profile:{
        accountStatus:"active", mobileVerified:true, entitlementActive:status === "allowed"
      }} : null;
    },
    async signIn(credentials) {
      const {email,password} = credentials;
      if (Object.keys(credentials).sort().join(",") !== "email,password") throw new Error("Unexpected sign-in payload.");
      sessionStorage.setItem("qa-signin-attempted","yes");
      if (email !== "student@example.invalid" || password !== "fixture-password") throw new Error("Check your email or password.");
      sessionStorage.setItem("qa-status","allowed");
      return this.getCurrentSession();
    },
    async signOut() { sessionStorage.removeItem("qa-status"); }
  };
`;
try {
  for (const width of [320, 375, 768, 1024, 1280, 1440]) {
    const page = await browser.newPage({viewport:{width,height:width===1280?720:900},reducedMotion:'reduce'});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', async route => {
      const url = route.request().url();
      if (!url.startsWith(base)) return route.abort();
      if (url === base + 'assets/js/firebase-config.js') return route.fulfill({contentType:'application/javascript',body:fakeBackend});
      if (/\/assets\/js\/(firebase-service|auth-persistence)\.js$/.test(url)) return route.fulfill({contentType:'application/javascript',body:''});
      return route.continue();
    });
    await page.goto(base);
    const streamLink = page.getByRole('link',{name:/Read the Class 10 guide/i});
    assert.equal(await streamLink.getAttribute('href'),'careers/stream-guide.html');
    // Reduced motion exposes every real journey link in the static layout.
    await streamLink.click();
    await page.waitForURL(url => url.href.startsWith(login));
    assert.equal(new URL(page.url()).searchParams.get('next'),guide);
    await page.getByRole('heading',{name:'Sign in to choose your stream'}).waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.screenshot({path:`artifacts/student-guide-qa/sign-in-${width}.png`,fullPage:true});
    await page.getByLabel('Email ID').fill('student@example.invalid');
    await page.getByLabel('Password',{exact:true}).fill('wrong-password');
    const submit = page.getByRole('button',{name:'Sign in',exact:true});
    const name = page.getByLabel('Student name');
    const studentClass = page.getByLabel('Class',{exact:true});
    const phone = page.getByLabel('Phone number');
    for (const field of [name, studentClass, phone]) {
      assert.equal(await field.evaluate(el => el.validity.valueMissing),true);
    }
    await submit.click();
    assert.equal(await page.evaluate(() => sessionStorage.getItem('qa-signin-attempted')),null);
    await name.fill('Fictional Student');
    await studentClass.selectOption('10');
    await phone.fill('123');
    assert.equal(await phone.evaluate(el => el.validity.patternMismatch),true);
    await submit.click();
    assert.equal(await page.evaluate(() => sessionStorage.getItem('qa-signin-attempted')),null);
    await phone.fill('+91 6000000000');
    assert.equal(await phone.evaluate(el => el.checkValidity()),true);
    await submit.click();
    await page.getByText('Check your email or password.').waitFor();
    await page.getByLabel('Password',{exact:true}).fill('fixture-password');
    await page.getByRole('button',{name:'Sign in',exact:true}).click();
    await page.waitForURL(guide);
    assert.equal(await page.evaluate(() => JSON.stringify({...localStorage,...sessionStorage}).includes('6000000000')),false);
    await page.locator('#streamWorkspace').waitFor({state:'visible'});
    assert.equal(await page.locator('button[data-stage="secondary"]').getAttribute('aria-pressed'),'true');
    await page.screenshot({path:`artifacts/student-guide-qa/stream-guide-${width}.png`,fullPage:true});
    await page.locator('button[data-stage="senior"]').click();
    assert.equal(await page.locator('button[data-stage="senior"]').getAttribute('aria-pressed'),'true');
    await page.locator('button[data-stage="secondary"]').click();
    await page.locator('#faq-search').fill('unmatched test text');
    await page.locator('#faq-list').getByText(/no .*match/i).waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.getByRole('button',{name:'Log out',exact:true}).click();
    await page.waitForURL(base+'auth/login.html');
    assert.deepEqual(errors,[]);
    await page.close();
    console.log('Stream guide verified at width',width);
  }
  // Existing sessions and the existing paid-tool rules still govern access.
  const page = await browser.newPage();
  await page.route('**/*', async route => {
    const url = route.request().url();
    if (!url.startsWith(base)) return route.abort();
    if (url === base+'assets/js/firebase-config.js') return route.fulfill({contentType:'application/javascript',body:fakeBackend});
    if (/\/assets\/js\/(firebase-service|auth-persistence)\.js$/.test(url)) return route.fulfill({contentType:'application/javascript',body:''});
    return route.continue();
  });
  await page.goto(base);
  await page.evaluate(() => sessionStorage.setItem('qa-status','not-entitled'));
  await page.goto(guide);
  await page.waitForURL(base+'student/dashboard.html');
  await page.evaluate(() => sessionStorage.setItem('qa-status','allowed'));
  await page.goto(base+'careers/guide.html#guide=choose-after-class-10');
  await page.waitForURL(guide);
  await page.locator('#streamWorkspace').waitFor({state:'visible'});
  await page.goto(base+'careers/guide.html?guide=choose-after-class-10');
  await page.waitForURL(guide);
  await page.locator('#streamWorkspace').waitFor({state:'visible'});
  await page.goto(login);
  await page.waitForURL(guide);
  await page.locator('#streamWorkspace').waitFor({state:'visible'});

  const preview = await browser.newPage();
  await preview.goto(base+'Scholyn/auth/student-guide-login.html');
  for (const label of ['Student name','Class','Phone number','Email ID','Password']) {
    assert.equal(await preview.getByLabel(label,{exact:true}).isEnabled(),false,label);
  }
  await preview.getByText(/Preview only. Sign-in is disabled here./).waitFor();
  console.log('Entitlement, existing-session return, and disabled Pages sign-in verified');
} finally {
  await browser.close();
}

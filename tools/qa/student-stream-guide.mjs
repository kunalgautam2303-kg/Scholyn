import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const base = 'http://127.0.0.1:4173/';
const guide = base + 'careers/stream-guide.html';
const login = base + 'auth/student-guide-login.html';
const signup = base + 'auth/student-guide-signup.html';
const browser = await chromium.launch({headless:true,args:["--no-sandbox"],...(process.env.SCHOLYN_CHROMIUM?{executablePath:process.env.SCHOLYN_CHROMIUM}:{})});
await mkdir('artifacts/student-guide-qa', {recursive:true});
const fakeBackend = `
  window.ScholynFirebase = {
    mode: "firebase",
    async registerCareerGuide(details) {
      if (Object.keys(details).sort().join(",") !== "classLevel,email,mobile,name,password"
          || details.classLevel !== "10" || details.mobile !== "+91 6000000000"
          || details.name !== "Fictional Student" || details.email !== "guide@example.invalid") throw new Error("Unexpected registration payload.");
      if (sessionStorage.getItem("qa-guide-email") !== "verified") {
        sessionStorage.removeItem("qa-status");
        return {emailVerified:false};
      }
      sessionStorage.setItem("qa-guide-profile","saved");
      sessionStorage.setItem("qa-status","independent");
      return {emailVerified:true};
    },
    async removeCareerGuideProfile({email,password}) {
      if (email !== "guide@example.invalid" || password !== "fixture-password") throw new Error("Unexpected removal request.");
      sessionStorage.removeItem("qa-guide-profile");
      sessionStorage.removeItem("qa-status");
    },
    async getCareerGuideSession() {
      if (sessionStorage.getItem("qa-status") !== "independent") return null;
      if (sessionStorage.getItem("qa-guide-email") !== "verified") return {emailPending:true};
      return sessionStorage.getItem("qa-guide-profile") === "saved"
        ? {uid:"qa-independent",role:"career-guide",provider:"firebase"} : null;
    },
    async getCurrentSession() {
      const status = sessionStorage.getItem("qa-status");
      if (status === "independent") return {uid:"qa-independent",role:""};
      return status ? { uid:"qa-student", role:"student", profile:{
        accountStatus:"active", mobileVerified:true, entitlementActive:status === "allowed"
      }} : null;
    },
    async signIn(credentials) {
      const {email,password} = credentials;
      if (Object.keys(credentials).sort().join(",") !== "email,password") throw new Error("Unexpected sign-in payload.");
      sessionStorage.setItem("qa-signin-attempted","yes");
      if (password !== "fixture-password"
          || !["student@example.invalid","guide@example.invalid"].includes(email)) {
        throw Object.assign(new Error("Check your email or password."), {code:"auth/invalid-credential"});
      }
      if (email === "guide@example.invalid") {
        sessionStorage.setItem("qa-status","independent");
        return this.getCurrentSession();
      }
      sessionStorage.setItem("qa-status","allowed");
      return this.getCurrentSession();
    },
    async signOut() { sessionStorage.removeItem("qa-status"); }
  };
`;
try {
  for (const [width,height] of [[320,568],[375,667],[390,700],[768,768],[1024,600],[1280,720],[1366,650],[1440,900]]) {
    const page = await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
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
    const create = page.getByRole('link',{name:'Create a student account'});
    await create.click();
    await page.waitForURL(signup);
    await page.getByRole('heading',{name:'Create your account'}).waitFor();
    assert.equal(await page.getByLabel(/school (code|name)/i).count(),0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.evaluate(()=>document.fonts.ready);
    const viewport = await page.evaluate(() => ({
      viewport: innerHeight,
      page: document.documentElement.scrollHeight,
      submit: document.querySelector('.guide-login-submit').getBoundingClientRect().bottom
    }));
    assert.ok(viewport.page <= height + 1 && viewport.submit <= height, `Signup should fit ${width}×${height}: ${JSON.stringify(viewport)}`);
    await page.screenshot({path:`artifacts/student-guide-qa/signup-${width}.png`,fullPage:true});
    if (width === 390) {
      await page.setViewportSize({width,height:330});
      await page.getByLabel('Create a password').focus();
      await page.getByRole('button',{name:'Create account'}).scrollIntoViewIfNeeded();
      assert.ok(await page.evaluate(() => scrollY > 0), 'Keyboard-height screens can scroll to submit');
      await page.setViewportSize({width,height});
    }
    await page.getByLabel('Email ID').fill('guide@example.invalid');
    await page.getByLabel('Create a password').fill('fixture-password');
    const register = page.getByRole('button',{name:'Create account',exact:true});
    const name = page.getByLabel('Student name');
    const studentClass = page.getByLabel('Class',{exact:true});
    const phone = page.getByLabel('Phone number');
    for (const field of [name, studentClass, phone]) {
      assert.equal(await field.evaluate(el => el.validity.valueMissing),true);
    }
    await register.click();
    assert.equal(await page.evaluate(() => sessionStorage.getItem('qa-guide-profile')),null);
    await name.fill('Fictional Student');
    await studentClass.selectOption('10');
    await phone.fill('123');
    assert.equal(await phone.evaluate(el => el.validity.patternMismatch),true);
    await register.click();
    assert.equal(await page.evaluate(() => sessionStorage.getItem('qa-guide-profile')),null);
    await phone.fill('+91 6000000000');
    await register.click();
    await page.getByText(/check your inbox/i).waitFor();
    await page.getByRole('link',{name:'Sign in',exact:true}).click();
    await page.waitForURL(url => url.href.startsWith(login));
    assert.equal(await page.getByLabel('Phone number').count(),0);
    await page.getByLabel('Email ID').fill('guide@example.invalid');
    await page.getByLabel('Password',{exact:true}).fill('wrong-password');
    const submit = page.getByRole('button',{name:'Sign in',exact:true});
    await submit.click();
    await page.getByText('Check your email or password.').waitFor();
    await page.getByLabel('Password',{exact:true}).fill('fixture-password');
    await submit.click();
    await page.getByText(/verify your email first/i).waitFor();
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('qa-guide-profile')),null);
    // The fixture simulates a verified Firebase identity; no real mail is sent.
    await page.evaluate(() => sessionStorage.setItem('qa-guide-email','verified'));
    await page.getByRole('link',{name:'Create a student account'}).click();
    await page.waitForURL(signup);
    await page.getByLabel('Student name').fill('Fictional Student');
    await page.getByLabel('Class',{exact:true}).selectOption('10');
    await page.getByLabel('Phone number').fill('+91 6000000000');
    await page.getByLabel('Email ID').fill('guide@example.invalid');
    await page.getByLabel('Create a password').fill('fixture-password');
    await page.getByRole('button',{name:'Create account'}).click();
    await page.waitForURL(guide);
    assert.equal(await page.evaluate(() => JSON.stringify({...localStorage,...sessionStorage}).includes('6000000000')),false);
    await page.locator('#streamWorkspace').waitFor({state:'visible'});
    assert.equal(await page.locator('button[data-stage="secondary"]').getAttribute('aria-pressed'),'true');
    const counselorCard=page.getByRole('complementary',{name:'Connect with our Certified Career Counsellor'});
    await counselorCard.waitFor({state:'visible'});
    assert.equal(await counselorCard.getByRole('link',{name:'Browse counsellor directory'}).getAttribute('href'),'../experts/');
    assert.equal(await counselorCard.getByRole('link',{name:'Contact Scholyn'}).getAttribute('href'),'../about/#contact');
    assert.ok(await counselorCard.getByText('Kunal Gautam',{exact:true}).isVisible());
    assert.ok(await counselorCard.locator('img').evaluate(img=>img.complete && img.naturalWidth>0));
    assert.equal(new URL(await counselorCard.getByRole('link',{name:'Connect on WhatsApp'}).getAttribute('href')).pathname,'/918791062303');
    const placement=await page.evaluate(()=>{
      const c=document.querySelector('#stream-counsellor-card').getBoundingClientRect();
      const h=document.querySelector('main h1').getBoundingClientRect();
      const tabs=document.querySelector('[aria-label="Education stages"]').getBoundingClientRect();
      return {left:c.left,right:c.right,top:c.top,bottom:c.bottom,headlineRight:h.right,tabsBottom:tabs.bottom,wide:innerWidth>=1024,viewport:innerWidth};
    });
    assert.ok(placement.left>=0 && placement.right<=placement.viewport+1, 'Counsellor card must fit viewport');
    if(placement.wide) assert.ok(placement.left>=placement.headlineRight-2,'Card must be to the right of the headline on desktop');
    else assert.ok(placement.top>=placement.tabsBottom-2,'Card must be below stage controls on mobile');
    assert.equal(await page.locator('#compass-needle').count(),0);
    assert.equal(await page.locator('a[href*="/assessment/"],a[href*="career-assessment"],#preview-info').count(),0);
    assert.equal(await page.getByRole('button',{name:/full assessment/i}).count(),0);
    await page.screenshot({path:`artifacts/student-guide-qa/counsellor-card-${width}.png`,fullPage:false});
    await counselorCard.getByRole('link',{name:'Browse counsellor directory'}).click();
    await page.waitForURL(base+'experts/');
    await page.getByRole('heading',{name:'Kunal Gautam'}).waitFor();
    assert.equal(await page.getByRole('link',{name:'Contact Scholyn'}).getAttribute('href'),'../about/#contact');
    assert.equal(await page.locator('.adviser-profile').count(),1);
    assert.match(await page.getByRole('link',{name:/Connect on WhatsApp/}).getAttribute('href'),/^https:\/\/wa\.me\/\d+\?/);
    assert.equal(await page.getByRole('button',{name:'Book Appointment'}).count(),0);
    await page.getByRole('link',{name:'Return to your signed-in career planner'}).click();
    await page.waitForURL(guide);
    await page.locator('#streamWorkspace').waitFor({state:'visible'});
    assert(await counselorCard.isVisible());
    await page.screenshot({path:`artifacts/student-guide-qa/stream-guide-${width}.png`,fullPage:true});
    await page.locator('button[data-stage="senior"]').click();
    assert.equal(await page.locator('button[data-stage="senior"]').getAttribute('aria-pressed'),'true');
    await page.locator('button[data-stage="secondary"]').click();
    await page.locator('#faq-search').fill('unmatched test text');
    await page.locator('#faq-list').getByText(/no .*match/i).waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.goto(base+'student/dashboard.html');
    await page.waitForURL(url => url.href.startsWith(base+'auth/login.html'));
    await page.goto(guide);
    await page.locator('#streamWorkspace').waitFor({state:'visible'});
    await page.getByRole('button',{name:'Log out',exact:true}).click();
    await page.waitForURL(base+'auth/login.html');
    if (width === 390) {
      await page.goto(base+'auth/student-guide-privacy.html');
      await page.getByLabel('Email ID').fill('guide@example.invalid');
      await page.getByLabel('Password',{exact:true}).fill('fixture-password');
      await page.getByRole('button',{name:'Remove my Career Guidance details'}).click();
      await page.getByText(/your career guidance details have been removed/i).waitFor();
      assert.equal(await page.evaluate(()=>sessionStorage.getItem('qa-guide-profile')),null);
    }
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

  await page.route(base+'data/counselors.json', route => route.fulfill({json:{counselors:[]}}), {times:1});
  await page.goto(base+'experts/');
  await page.getByRole('heading',{name:'No verified counselors are listed yet.'}).waitFor();
  assert.equal(await page.locator('.adviser-profile,.expert-card').count(),0);

  // Only the fictional verified profile is shown. Never submit an inquiry.
  await page.route(base+'data/counselors.json', route => route.fulfill({contentType:'application/json',body:JSON.stringify({counselors:[
    {id:'qa-verified',verified:true,name:'Fictional Verified Counsellor',title:'Test profile',organization:'Fictional School',bio:'QA only',specializations:['Class 10'],languages:['English'],rating:'—',sessions:'—',nextSlot:'Confirm availability'},
    {id:'qa-unverified',verified:false,name:'Fictional Unverified Counsellor',specializations:['Class 10'],languages:[]}
  ]})}));
  await page.goto(base+'experts/');
  await page.getByRole('heading',{name:'Fictional Verified Counsellor'}).waitFor();
  assert.equal(await page.getByRole('heading',{name:'Fictional Unverified Counsellor'}).count(),0);
  await page.getByRole('button',{name:'Book Career Guidance Session'}).click();
  await page.getByRole('heading',{name:'Book a career guidance session with Fictional Verified Counsellor'}).waitFor();
  await page.getByRole('button',{name:'Close',exact:true}).click();
  assert.equal(await page.locator('#expertModal').isVisible(),false);
  console.log('Verified-only directory and request dialog verified without submission');
  const preview = await browser.newPage();
  await preview.goto(base+'Scholyn/auth/student-guide-login.html');
  for (const label of ['Email ID','Password']) {
    assert.equal(await preview.getByLabel(label,{exact:true}).isEnabled(),false,label);
  }
  await preview.getByText(/Preview only. Sign-in is disabled here./).waitFor();
  await preview.getByRole('link',{name:'Create a student account'}).click();
  for (const label of ['Student name','Class','Phone number','Email ID','Create a password']) {
    assert.equal(await preview.getByLabel(label,{exact:true}).isEnabled(),false,label);
  }
  assert.equal(await preview.getByRole('button',{name:'Create account'}).isEnabled(),false);
  await preview.getByText(/Preview only. Account creation is disabled here./).waitFor();
  await preview.goto(base+'Scholyn/auth/register-student.html');
  assert.equal(await preview.locator('#schoolCode').count(),1);
  console.log('Entitlement, existing-session return, isolated signup, and separate school enrolment verified');
} finally {
  await browser.close();
}

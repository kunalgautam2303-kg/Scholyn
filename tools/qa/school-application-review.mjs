import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const origin = "http://127.0.0.1:4173";
const dashboard = origin + "/school/dashboard.html";
const register = origin + "/auth/register-school.html";
const browser = await chromium.launch();
const shots = "artifacts/school-application-review-qa";
await mkdir(shots, { recursive: true });
try {
  for (const width of [320, 375, 768, 1024, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 800 }, reducedMotion: "reduce" });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (/\/firebase-(?:service|config)\.js$|\/auth-persistence\.js$/.test(url.pathname)) {
        return route.fulfill({ contentType: "text/javascript", body: "" });
      }
      return route.continue();
    });
    await page.addInitScript(() => {
      const fixtureKey = "qaFictionalSchoolSession";
      const read = () => JSON.parse(localStorage.getItem(fixtureKey) || "null");
      window.qaBackendCalls = [];
      window.ScholynFirebase = {
        async registerUser({ role, email, profile }) {
          window.qaRegistration = { role, email, profile };
          const session = { uid: "fixture-school", role, email, provider: "fixture-firebase", profile: { ...profile, schoolCode: "SCH-TEST0001" } };
          localStorage.setItem(fixtureKey, JSON.stringify(session));
          return session;
        },
        async getCurrentSession() { return read(); },
        async listSchoolMemberships() { window.qaBackendCalls.push("memberships"); return []; },
        async listCounselorInvitations() { window.qaBackendCalls.push("invitations"); return []; },
        async reviewSchoolMembership() { throw new Error("The smoke test must not submit reviews"); },
        async createCounselorInvitation() { throw new Error("The smoke test must not create invitations"); },
        async signOut() { localStorage.removeItem(fixtureKey); }
      };
    });

    let application = page;
    if (width === 375) {
      // Take the same embedded path as a counsellor applying for a new school.
      await page.goto(origin + "/schools/");
      const panel = page.locator("#panel-counsellor");
      assert.equal(await panel.getByRole("link", { name: "Join a school" }).getAttribute("href"), "../auth/register-counselor.html");
      await panel.getByRole("link", { name: "Register a school" }).click();
      application = panel.frameLocator('iframe[title="Register a school application"]');
    } else {
      await page.goto(register);
    }
    for (const [id, value] of Object.entries({
      schoolName: "Fictional QA School", city: "Test City", state: "Test State",
      contactPerson: "Sample Counsellor", board: "CBSE",
      principalName: "Sample Principal", careerCounselorName: "Sample Counsellor",
      email: "test-counsellor@example.test", mobile: "9000000000",
      password: "QA-fictional-password1", confirmPassword: "QA-fictional-password1"
    })) await application.locator("#" + id).fill(value);
    await application.locator("#schoolRegisterForm button[type=submit]").click();
    await page.waitForURL(dashboard);
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("qaFictionalSchoolSession")).role), "school");
    const title = page.getByRole("heading", { level: 1, name: "Your school application is under review" });
    await title.waitFor();
    assert.equal(await title.evaluate(el => document.activeElement === el), true);
    assert.ok(Number(await title.evaluate(el => getComputedStyle(el).fontWeight)) >= 700);
    assert.equal(await page.locator(".role-shell, .code-box, .role-grid, #schoolMembershipManager, #counselorInvitationManager, #phase4Workspace").count(), 0);
    assert.deepEqual(await page.evaluate(() => window.qaBackendCalls), []);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    assert.equal(await page.getByRole("link", { name: "Back to Scholyn home" }).getAttribute("href"), "../index.html");
    await page.keyboard.press("Tab");
    assert.equal(await page.getByRole("link", { name: "Back to Scholyn home" }).evaluate(el => document.activeElement === el), true);
    await page.screenshot({ path: shots + "/school-application-" + width + ".png" });
    console.log("Fictional school application kept off its dashboard at", width);

    if (width === 375) {
      await page.reload();
      await title.waitFor();
      // Let the workspace recovery watchdog pass its expiry to catch false error screens.
      await page.waitForTimeout(8200);
      assert.equal(await title.isVisible(), true);
      assert.equal(await page.getByText("Workspace did not finish loading").count(), 0);
      assert.deepEqual(await page.evaluate(() => window.qaBackendCalls), []);
      await page.getByRole("link", { name: "Back to Scholyn home" }).click();
      await page.waitForURL(origin + "/index.html");
      await page.goto(dashboard);
      await title.waitFor();
      await page.evaluate(() => {
        const key = "qaFictionalSchoolSession";
        const session = JSON.parse(localStorage.getItem(key));
        Object.assign(session.profile, { approvalStatus: "approved", accountStatus: "active", subscriptionStatus: "inactive", entitlementActive: false });
        localStorage.setItem(key, JSON.stringify(session));
      });
      await page.reload();
      await page.getByRole("heading", { level: 1, name: "School Dashboard" }).waitFor();
      await page.locator("#roleDashboard[data-workspace-ready=true]").waitFor();
      assert.equal(await page.locator("#counselorInviteForm").count(), 0, "approval alone must not activate the annual subscription");
      assert.deepEqual((await page.evaluate(() => window.qaBackendCalls)).sort(), ["invitations", "memberships"]);
      await page.evaluate(() => {
        const key = "qaFictionalSchoolSession";
        const session = JSON.parse(localStorage.getItem(key));
        Object.assign(session.profile, { subscriptionStatus: "active", entitlementActive: true, subscriptionEndsAt: "2027-12-21" });
        localStorage.setItem(key, JSON.stringify(session));
      });
      await page.reload();
      await page.locator("#counselorInviteForm").waitFor();
      await page.getByText("Active Student Enrolment Code").waitFor();
    }
    if (width === 320) {
      await page.getByRole("button", { name: "Log out", exact: true }).click();
      await page.waitForURL(origin + "/auth/login.html");
      assert.equal(await page.evaluate(() => localStorage.getItem("qaFictionalSchoolSession")), null);
      await page.goto(dashboard);
      await page.waitForURL(url => url.pathname.endsWith("/auth/login.html"));
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}

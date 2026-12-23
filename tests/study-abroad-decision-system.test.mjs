import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = path => fs.readFileSync(path, "utf8");

const runtimeJs = read("assets/js/study-abroad-decision-system.js");
const sourceJs = read("src/pages/study-abroad/study-abroad-decision-system.js");
const cloudJs = read("assets/js/study-abroad-cloud-sync.js");
const cloudSourceJs = read("src/pages/study-abroad/study-abroad-cloud-sync.js");
const runtimeCss = read("assets/css/study-abroad-decision-system.css");
const sourceCss = read("src/styles/pages/study-abroad-decision-system.css");
const runtimeData = read("data/study-abroad-decision-system.json");
const sourceData = read("content/study-abroad/decision-system/decision-system.json");
const decision = JSON.parse(runtimeData);

const pages = [
  ["study-abroad/index.html", "src/pages/study-abroad/programmes/study-abroad/index.source.html"],
  ["study-abroad/courses/index.html", "src/pages/study-abroad/programmes/study-abroad/courses/index.source.html"],
  ["study-abroad/universities/index.html", "src/pages/study-abroad/programmes/study-abroad/universities/index.source.html"],
  ["study-abroad/scholarships/index.html", "src/pages/study-abroad/programmes/study-abroad/scholarships/index.source.html"],
  ["study-abroad/cost-calculator/index.html", "src/pages/study-abroad/programmes/study-abroad/cost-calculator/index.source.html"],
  ["study-abroad/country-comparison/index.html", "src/pages/study-abroad/programmes/study-abroad/country-comparison/index.source.html"],
  ["study-abroad/university-comparison/index.html", "src/pages/study-abroad/programmes/study-abroad/university-comparison/index.source.html"],
  ["study-abroad/eligibility-checker/index.html", "src/pages/study-abroad/programmes/study-abroad/eligibility-checker/index.source.html"],
  ["study-abroad/application-planner/index.html", "src/pages/study-abroad/programmes/study-abroad/application-planner/index.source.html"]
];

test("Study Abroad decision-system runtime/source mirrors are identical", () => {
  assert.equal(runtimeJs, sourceJs);
  assert.equal(cloudJs, cloudSourceJs);
  assert.equal(runtimeCss, sourceCss);
  assert.equal(runtimeData, sourceData);
  for (const [runtime, source] of pages) assert.equal(read(runtime), read(source), `${runtime} must match ${source}`);
});

test("decision system preserves the official-source renderer and adds account-aware decision layers", () => {
  for (const [runtime] of pages) {
    const html = read(runtime);
    if (runtime === "study-abroad/index.html") {
      assert.match(html, /study-abroad-v4\.js/);
      assert.match(html, /href="\.\/application-planner\/"/);
      assert.doesNotMatch(html, /googletagmanager|cdn\.tailwindcss/);
      continue;
    }
    assert.match(html, /firebase-config\.js/);
    assert.match(html, /firebase-service\.js/);
    assert.match(html, /study-abroad-library\.js/);
    assert.match(html, /study-abroad-decision-system\.js/);
    assert.match(html, /study-abroad-cloud-sync\.js/);
    assert.match(html, /study-abroad-decision-system\.css/);
    assert.match(html, /<link rel="canonical"/);
    assert.ok(html.indexOf("study-abroad-library.js") < html.indexOf("study-abroad-decision-system.js"), `${runtime} must load verified base before decision layer`);
  }
});

test("programme discovery depth is expanded without inventing exact admission rules", () => {
  assert.ok(decision.programmeFamilies.length >= 30);
  const ids = new Set(decision.programmeFamilies.map(item => item.id));
  for (const required of ["artificial-intelligence","cybersecurity","architecture","psychology","law","public-health","research-phd"]) {
    assert.ok(ids.has(required), `missing programme family ${required}`);
  }
  assert.match(runtimeJs, /Programme Finder/);
  assert.match(runtimeJs, /decisionCourseIntake/);
  assert.match(runtimeJs, /country-level planning signal/i);
});

test("eligibility is replaced by multidimensional readiness rather than admission prediction", () => {
  assert.match(runtimeJs, /Study Abroad Readiness/);
  assert.match(runtimeJs, /academic.*prerequisite.*English.*budget.*document.*timing.*visa/is);
  assert.doesNotMatch(runtimeJs, /Strong\/Possible\/Ambitious/);
  assert.doesNotMatch(runtimeJs, /guarantee(?:d)? admission/i);
  assert.match(runtimeJs, /not an admission, scholarship or visa prediction/i);
});

test("federated search spans the major Study Abroad entities", () => {
  assert.match(runtimeJs, /federatedSearch/);
  for (const term of ["Countries","Universities","Programmes","Scholarships","Exams","Visa routes"]) {
    assert.match(runtimeJs, new RegExp(term.replace(" ", "\\s*"), "i"));
  }
});

test("university search and cards use actual official names and retain the selected route", () => {
  const base = JSON.parse(read("data/study-abroad.json"));
  const context = vm.createContext({ document: { addEventListener() {} }, URLSearchParams });
  vm.runInContext(runtimeJs, context);
  const waterloo = base.universities.find(university => university.id === "university-of-waterloo");
  assert.ok(waterloo);
  assert.equal(waterloo.name, undefined, 'the real schema must exercise officialName, not an invented alias');
  const results = context.federatedSearch(base, decision, waterloo.officialName.toLowerCase()).Universities;
  assert.equal(results.length, 1);
  assert.equal(results[0].title, waterloo.officialName);
  const destination = new URL(results[0].href, 'https://scholyn.in');
  assert.equal(destination.pathname, '/study-abroad/universities/');
  assert.equal(destination.searchParams.get('country'), 'canada');
  assert.equal(destination.searchParams.get('search'), waterloo.officialName);
  const countryResults = context.federatedSearch(base, decision, 'canada').Universities;
  assert.ok(countryResults.length > 1);
  assert.ok(countryResults.every(item => item.title?.trim()));
  for (const university of base.universities) {
    const card = context.universityDecisionCard(base, university);
    assert.ok(card.includes(`<h3>${context.escapeHTML(university.officialName)}</h3>`), university.id);
    assert.ok(card.includes(`data-title="${context.attr(university.officialName)}"`), university.id);
    assert.ok(card.includes(context.attr(context.decisionUniversityUrl(university))), university.id);
  }
});

test("university comparison displays real catalogue names in selectors and column headings", () => {
  const base = JSON.parse(read("data/study-abroad.json"));
  const selected = base.universities.slice(0, 3);
  const controls = Object.fromEntries(selected.map((university, index) => [`#compareUniversityV2${index + 1}`, { value: university.id }]));
  controls['#runUniversityCompareV2'] = { addEventListener() {} };
  controls['#universityCompareV2'] = { innerHTML: '' };
  const context = vm.createContext({
    document: { addEventListener() {}, getElementById: id => controls[`#${id}`] },
    localStorage: { getItem: () => null },
    URLSearchParams
  });
  vm.runInContext(runtimeJs, context);
  const root = { innerHTML: '', querySelector: selector => controls[selector] };
  context.renderDecisionUniversityCompare(root, base);
  for (const university of selected) {
    const name = context.escapeHTML(university.officialName);
    assert.ok(root.innerHTML.includes(name), university.id);
    assert.ok(controls['#universityCompareV2'].innerHTML.includes(`<th>${name}</th>`), university.id);
  }
});

test("shortlist and application tracker persist student planning state", () => {
  assert.match(runtimeJs, /scholynStudyAbroadShortlist\.v1/);
  assert.match(runtimeJs, /scholynStudyAbroadApplications\.v1/);
  assert.match(runtimeJs, /Application Planner & Tracker/);
  assert.match(runtimeJs, /Conditional offer/);
  assert.match(runtimeJs, /Deposit paid/);
  assert.match(cloudJs, /saveDashboardStore/);
  assert.match(cloudJs, /getDashboardStore/);
  assert.match(cloudJs, /studyAbroadPlan/);
});

test("advanced cost model includes the full affordability components", () => {
  for (const term of ["mandatory","deposit","living","health","visa","travel","books","contingency","inflation","funding gap"]) {
    assert.match(runtimeJs, new RegExp(term, "i"));
  }
});

test("university and country comparison expose decision evidence", () => {
  assert.match(runtimeJs, /Verified programme-fee highlights/);
  assert.match(runtimeJs, /India applicant boundary/);
  assert.match(runtimeJs, /Best-fit signals/);
  assert.match(runtimeJs, /Cautions/);
});

test("scholarship matching has source-backed routes for every priority destination", () => {
  assert.equal(decision.scholarshipRoutes.length, 12);
  assert.equal(new Set(decision.scholarshipRoutes.map(item => item.countryId)).size, 12);
  assert.ok(decision.scholarshipRoutes.every(item => item.officialSourceId && item.indiaBoundary));
  assert.match(runtimeJs, /not that you qualify or will receive funding/i);
});

test("freshness policy explicitly distinguishes volatile evidence", () => {
  const policy = decision.sourcePolicy.freshness;
  assert.ok(policy.governmentImmigrationDays <= 30);
  assert.ok(policy.universityDeadlineDays <= 30);
  assert.ok(policy.scholarshipDays <= 30);
});

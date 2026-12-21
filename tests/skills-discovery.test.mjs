import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { pendingReviews } from "../scripts/skills-review.mjs";
const read = file => fs.readFileSync(new URL("../"+file,import.meta.url),"utf8");
const model = JSON.parse(read("assets/skills.json"));
const registry = JSON.parse(read("data/staging/skills-source-registry-draft.json"));
const routes = new Set(JSON.parse(read("assets/discovery.json")).map(row=>row[2]));
const {categories,skills,resources} = model;
test("home preserves the journey, six categories resolve, and source matches",()=>{
  const home=read("index.html");
  assert.equal(home,read("src/pages/public/home/index.source.html"));
  assert.equal(categories.length,6);
  for (const c of categories) {
    assert.ok(home.includes('href="./skills/?category='+c.id+'"'));
    assert.equal(skills.filter(s=>s.category===c.id).length,4);
  }
  for(const marker of ['id="journey"','./pathways/','careers/guides.html','./faq/','data-auth-gate="home"']) assert.ok(home.includes(marker));
  assert.match(read("skills/index.html"),/name="robots" content="index,follow"/);
  assert.doesNotMatch(read("assets/js/skills-explorer.js"),/innerHTML|data\/staging|firebase/);
});
test("activities are unique, bilingual and cross-linked to existing guides",()=>{
  assert.equal(new Set(skills.map(s=>s.practice)).size,24);
  assert.equal(new Set(skills.map(s=>s.id)).size,24);
  assert.ok(skills.filter(s=>s.practical).length>=6);
  for (const s of skills) {
    assert.match(s.hindi,/\p{Script=Devanagari}/u);
    assert.equal(new Set(s.careers).size,5);
    for (const route of [...s.careers.map(c=>"careers/"+c+"/"),"courses/"+s.program+"/","exams/"+s.exam+"/"]) {
      assert.ok(routes.has(route),route);
      assert.match(read(route+"index.html"),/<main\b/);
    }
    assert.ok(resources.filter(r=>r.kind==="course"&&r.skills.includes(s.id)).length>=2);
  }
});
test("resource identity, course cost separation and editorial review",()=>{
  assert.equal(new Set(resources.map(r=>r.url)).size,100);
  assert.equal(resources.filter(r=>r.kind==="course").length,60);
  for(const r of resources) {
    for(const id of r.skills) assert.ok(skills.some(s=>s.id===id));
    if (r.kind==="course") for(const k of ["learning","certificate","exam","subscription","checked"]) assert.ok(Object.hasOwn(r,k));
  }
  const queue=pendingReviews(model,registry,"2026-12-17");
  const coded=skills.flatMap(s=>s.careers).filter(role=>model.occupations[role]);
  assert.equal(coded.length,120);
  const groups=coded.filter(k=>model.occupations[k].kind==="family");
  assert.equal(groups.length,8);
  assert.equal(model.occupations["electronics-engineer"].code, "2152.0200");
  assert.equal(model.occupations["data-scientist"].name, "Statistician, Applied");
  assert.match(model.occupations["data-scientist"].scope, /applied statistics/);
  assert.equal(model.occupations["brand-manager"].code, "3339.0200");
  assert.equal(queue.filter(item=>item.reason==="family_reference").length, 0);
  assert.ok(groups.every(k=>model.occupations[k].profile?.label));
  for (const checked of [null, "2024-01-01", "2030-01-01"]) {
    const partial = structuredClone(model);
    const role = partial.occupations[groups[0]];
    if (checked) role.profile.checked = checked;
    else delete role.profile;
    const item = pendingReviews(partial,registry,"2026-12-17").find(i=>i.reason==="family_reference");
    assert.equal(item.career,groups[0]);
    assert.equal(item.nco,null);
    assert.equal(item.family,role.code);
  }
  const spoof = structuredClone(model);
  spoof.occupations[groups[0]].profile.url = "https://www.niti.gov.in.example.org/";
  assert.throws(()=>pendingReviews(spoof,registry,"2026-12-17"),/Invalid role source/);
  const badGroup=structuredClone(model);
  badGroup.occupations[groups[0]].kind="occupation";
  assert.throws(()=>pendingReviews(badGroup,registry,"2026-12-16"),/Invalid NCO/);
  const gapInReference=structuredClone(model);
  delete gapInReference.occupations.economist;
  assert.ok(pendingReviews(gapInReference,registry,"2026-12-16").some(r=>r.reason==="india_mapping_review" && r.career==="economist"));
  assert.equal(queue.filter(r=>r.reason==="india_mapping_review").length,120-coded.length);
  const invalid=structuredClone(model);
  invalid.occupations.economist.code="123";
  assert.throws(()=>pendingReviews(invalid,registry,"2026-12-16"),/Invalid NCO/);
  assert.equal(queue.filter(r=>r.reason==="missing_fields").length,0);
  assert.equal(queue.filter(r=>r.reason==="optional_price").length,0);
  assert.equal(resources.filter(r=>r.priceSource && /^US\$\d+$/.test(r.upgradePrice)).length,9);
  assert.equal(resources.filter(r=>r.credential==="statement").length,51);
  for(const r of resources.filter(r=>r.source==="cs50")) assert.equal(r.terms,r.url+"faqs/");
  for (const s of skills) {
    assert.ok(s.qualification.validUntil>"2026-12-16");
    assert.match(s.qualification.url,/nqr\.gov\.in\/qualifications\/\d+$/);
  }
  const gap=structuredClone(model);
  gap.resources[0].exam=null;
  gap.skills[0].qualification.validUntil="2026-12-19";
  const followup=pendingReviews(gap,registry,"2026-12-20");
  assert.ok(followup.some(x=>x.reason==="missing_fields"&&x.unknown.includes("exam")));
  assert.ok(followup.some(x=>x.reason==="qualification_review"&&x.skill===skills[0].id));
  const broken=structuredClone(model);
  broken.resources[0].url="https://example.org/";
  assert.throws(()=>pendingReviews(broken,registry,"2026-12-16"),/mismatch/);
  assert.ok(pendingReviews(model,registry,"2030-01-01").some(r=>r.reason==="review_due"));
});
test("weekly checks and closed enrolment appear in the editorial queue",()=>{
  const expired=structuredClone(model);
  expired.resources[0].closesOn="2026-12-15";
  const queue=pendingReviews(expired,registry,"2026-12-23");
  assert.ok(queue.some(x=>x.reason==="enrolment_ended"&&x.url===expired.resources[0].url));
  assert.ok(queue.some(x=>x.reason==="review_due"&&x.url===expired.resources[1].url));
  assert.ok(resources.every(r=>r.checked && (r.kind!=="course"||r.duration)));
});

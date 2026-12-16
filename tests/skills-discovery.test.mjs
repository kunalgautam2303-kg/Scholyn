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
  assert.match(read("skills/index.html"),/noindex,follow/);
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
  const queue=pendingReviews(model,registry,"2026-12-16");
  assert.equal(queue.filter(r=>r.reason==="india_mapping_review").length,120);
  assert.equal(queue.filter(r=>r.reason==="missing_fields").length,60);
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

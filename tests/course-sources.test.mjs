import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {validateCourseEvidenceReview} from "../scripts/course-review-evidence.mjs";
test("Research covers the held courses without releasing unapproved guides",()=>{
  const read = path=>fs.readFileSync(new URL("../"+path,import.meta.url),"utf8");
  const {reviews,authorities,checked}=JSON.parse(read("assets/course-sources.json"));
  const queue=read("docs/course-review-queue.csv").trim().split(/\r?\n/).slice(1).map(row=>row.split(",")[0]);
  const published=new Set(JSON.parse(read("assets/discovery.json")).map(row=>row[2]));
  const catalog=new Map(JSON.parse(read("data/courses.json")).courses.map(r=>[r.id,r.name]));
  const byId=new Map(reviews.map(row=>[row.courseId,row]));
  assert.equal(byId.size,reviews.length);
  for(const id of queue) {
    assert.ok(byId.has(id),id);
    assert.ok(!published.has("courses/"+id+"/"));
  }
  for(const row of reviews) {
    assert.equal(catalog.get(row.courseId),row.title);
    assert.ok(row.finding.length>40 && row.check.length>30);
    validateCourseEvidenceReview({courseId:row.courseId,attemptedAt:checked,status:"research-in-progress",
      evidenceScope:row.finding,missingEvidence:[row.check],sourcesChecked:row.sources.map(id=>{
        const [name,url]=authorities[id];
        return {id,name,url,checkedAt:checked,scope:row.title,claims:["source guidance"]};
      })});
  }
});

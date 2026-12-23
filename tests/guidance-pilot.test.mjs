import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { assess } from "../scripts/pilot-scorecard.mjs";
const read = (f) => fs.readFileSync(f, "utf8");
const rows = JSON.parse(read("assets/discovery.json"));
const empty = JSON.parse(read("docs/pilot-counts.example.json"));
test("The preview includes only mapped guide files and no repeated destinations", () => {
  assert.equal(rows.length, new Set(rows.map((r) => r[2])).size);
  for (const [, title, path] of rows) {
    assert.ok(title.trim());
    assert.match(
      path,
      /^(?:(?:careers|courses|exams|universities)\/[\w-]+\/|counselor-library\/#module-[IVX]+|pathways\/)$/,
    );
    if (/^(courses|exams)\/(study|route)-/.test(path)) {
      const [folder,id]=path.split("/");
      const entry=JSON.parse(read("assets/directory-"+folder+".json")).find(r=>r.id===id);
      assert.ok(entry?.supplement && entry.url.startsWith("https://"),path);
      assert.ok(fs.existsSync("discover/index.html"));
    } else assert.ok(fs.existsSync(path.split("#")[0] + "index.html"), path);
  }
});
test("Every course has one disposition with the original review date", () => {
  const queue = new Map(
    read("docs/course-review-queue.csv")
      .trim()
      .split("\n")
      .slice(1)
      .map((line) => line.split(",")),
  );
  const courses = new Map(
    rows.filter((r) => r[2].startsWith("courses/") && r[4]).map((r) => [r[2].split("/")[1], r[4]]),
  );
  const catalogue = JSON.parse(read("data/courses.json")).courses;
  for(const row of JSON.parse(read("assets/directory-courses.json"))){
    for(const alias of row.aliases||[]){
      assert.ok(!courses.has(alias));
      assert.ok(courses.has(row.id));
      courses.set(alias, catalogue.find(c=>c.id===alias).nextReviewAt);
    }
  }
  assert.equal(courses.size + queue.size, catalogue.length);
  for (const record of catalogue) {
    assert.notEqual(courses.has(record.id), queue.has(record.id));
    assert.equal(courses.get(record.id) || queue.get(record.id), record.nextReviewAt);
  }
});
test("Empty evidence cannot pass or authorise a pilot", () => {
  const result = assess(empty);
  assert.equal(result.safety, "Untested");
  assert.equal(result.letters, "Insufficient evidence");
  assert.throws(() => assess({ ...empty, name: "not a count" }));
  assert.throws(() => assess({ ...empty, active: 1, briefs: 2 }));
  assert.throws(() => assess({ ...empty, noPhone: -1 }));
});
test("Pilot thresholds use measured denominators, with a hard stop for errors", () => {
  const data = {
    ...empty,
    studentTasks: 10,
    studentSuccess: 8,
    parentTasks: 20,
    parentSuccess: 15,
    principalMeetings: 20,
    letters: 8,
    phoneSurvey: 100,
    noPhone: 35,
    invited: 100,
    active: 80,
    completed: 70,
    briefs: 40,
    criticalErrors: 1,
  };
  const result = assess(data);
  for (const key of ["studentSuccess", "parentSuccess", "letters", "completed", "briefs"])
    assert.equal(result[key], "Target reached");
  assert.match(result.safety, /STOP/);
  assert.match(assess({ ...data, noPhone: 36 }).access, /supervised/);
  assert.match(assess({ ...data, studentTasks: 9 }).studentSuccess, /Insufficient/);
});

test("Dedicated directories retain all published guide IDs and isolate campus links", () => {
  for (const name of ["careers", "courses", "exams"]) {
    const entries = JSON.parse(read("assets/directory-" + name + ".json"));
    const prefix = name + "/";
    const approved = new Set(rows.filter(r => r[2].startsWith(prefix)).map(r => r[2].split("/")[1]));
    const ids = new Set();
    for (const entry of entries) {
      assert.ok(!ids.has(entry.id), entry.id);
      ids.add(entry.id);
      assert.ok(approved.delete(entry.id), entry.id);
      for(const alias of entry.aliases||[]) {
        assert.ok(!rows.some(r=>r[2]===prefix+alias+"/"),alias);
        assert.ok(fs.existsSync(prefix+alias+"/index.html"),alias);
      }
      if (entry.url) assert.match(new URL(entry.url).protocol, /^https?:$/);
      if (name === "courses") assert.ok(entry.degree && entry.level);
      if (name === "exams") assert.ok(entry.stages.length && entry.url);
    }
    assert.equal(approved.size, 0, name);
    for (const field of ["Design", "Engineering"]) assert.ok(entries.some(e => e.fields.includes(field)));
  }
});

test("Expanded names stay separate from guide publication and do not duplicate existing IDs", async () => {
  const {runInNewContext}=await import("node:vm");
  const window={};
  runInNewContext(read("assets/js/directory-data.js"),{window,fetch:async path=>({
    ok:true,json:()=>JSON.parse(read(path.slice(3)))
  })});
  for(const [type,name] of [["Course","courses"],["Career","careers"],["Exam","exams"]]) {
    const list=JSON.parse(read("assets/directory-"+name+".json"));
    const initial=list.length;
    assert.equal(await window.scholynDirectoryData.expand(type,list),false);
    assert.equal(new Set(list.map(r=>r.id)).size,list.length);
    assert.ok(list.length>initial);
    for(const r of list.slice(initial)){
      assert.match(r.id,/^[a-z0-9-]+$/);
      assert.ok(r.supplement && r.fields.length && r.title.trim() && r.kind);
      if(r.url) assert.equal(new URL(r.url).protocol,"https:");
      assert.doesNotMatch(r.title,/details will be added|merit list|cut off|booklet|syllabus/i);
    }
    if(type==="Course"){
      const msc=list.filter(r=>r.degree==="M.Sc.");
      assert.ok(msc.length>=100);
      for (const subject of ["Physics","Chemistry","Botany","Mathematics","Computer Science","Statistics","Nursing"]) {
        const matches=msc.filter(r=>r.title==="M.Sc. "+subject);
        assert.equal(matches.length,1,subject);
        assert.ok(matches[0].url && matches[0].summary);
      }
      assert.equal(list.filter(r=>r.kind==="Source note" || r.evidence?.kind==="Source note").length,JSON.parse(read("assets/course-sources.json")).reviews.length);
      assert.ok(list.some(r=>r.degree==="B.Des" && r.title.includes("Product Design")));
    } else if (type==="Career") {
      assert.ok(list.some(r=>r.title==="Cloud Solutions Architect" && r.code==="2511.9300"));
    } else {
      assert.ok(list.some(r=>r.title==="TANCET" && r.stages.includes("Postgraduate")));
      assert.ok(list.some(r=>r.title==="IBPS CSA" && r.stages.includes("Recruitment")));
    }
  }
});

test("Every supplementary detail has sections, source checks and useful tasks", async()=>{
  const {runInNewContext}=await import("node:vm");
  const {examGuide,hasRoute,routeGuide}=await import("../assets/js/exam-guide.js");
  const {careerGuide}=await import("../assets/js/career-guide.js");
  const {courseGuide}=await import("../assets/js/course-guide.js");
  const json=file=>JSON.parse(read("assets/"+file+".json"));
  const window={};
  runInNewContext(read("assets/js/directory-data.js"),{window,fetch:async path=>({
    ok:true,json:()=>JSON.parse(read(path.slice(3)))
  })});
  const refs=json("programme-references"), subjects=json("study-activities");
  const pages=json("nco-pages"), work=json("work-activities");
  const create={
    Course:r=>courseGuide(r,refs,subjects),
    Career:r=>careerGuide(r,pages,work),
    Exam:examGuide
  };
  for(const [type,createGuide] of Object.entries(create)){
    const rows=json("directory-"+type.toLowerCase()+"s");
    const original=rows.map(r=>r.id);
    assert.equal(await window.scholynDirectoryData.expand(type,rows),false);
    const paths=rows.flatMap(r=>[r.id,...(r.aliases||[])]);
    assert.equal(paths.length,new Set(paths).size);
    for(const id of original)assert.ok(paths.includes(id));
    if(type==="Exam"){
      const specific=rows.filter(hasRoute);
      assert.ok(specific.length>=27);
      for(const route of specific){
        const guide=routeGuide(route);
        assert.equal(guide.sections.length,5);
        assert.ok(guide.lead && guide.links.length && guide.tasks.length===3);
      }
      const icar=rows.find(r=>r.id==="icar-aieea");
      assert.equal(icar.level,"Postgraduate");
      assert.match(routeGuide(icar).lead,/agriculture/);
      assert.doesNotMatch(JSON.stringify(routeGuide(icar)),/architecture|engineering/i);
      assert.ok(rows.find(r=>r.id==="neet-ug").aliases.includes("neet"));
      assert.equal(rows.find(r=>r.id==="gpat").url,"https://natboard.edu.in/viewnbeexam?exam=gpat");
    }
    if(type==="Career")assert.equal(rows.filter(r=>r.code==="2511.9600").length,3);
    for(const r of rows.filter(r=>r.supplement)){
      const guide=createGuide(r);
      const message=type+" "+r.id;
      assert.ok(guide.lead?.trim() && guide.sections.length>=5,message);
      assert.ok(guide.sections.every(section=>section.length>=2 && section.every(s=>s?.trim())),message);
      assert.ok(guide.links.length>0 && guide.links.every(([text,url])=>text && new URL(url).protocol==="https:"),message);
      assert.equal(new Set(guide.tasks).size,3);
      assert.doesNotMatch(JSON.stringify(guide),/undefined|full Scholyn guide is pending|\[object Object\]/i,message);
      if(r.id==="subject-b-des-product-design"){
        assert.match(JSON.stringify(guide),/bottle cap/);
        assert.match(JSON.stringify(guide),/integrated master/);
      }
    }
  }
});

test("One college feed supplies unique entries, detail records and official links", () => {
  const entries = JSON.parse(read("assets/directory-institutions.json"));
  assert.ok(!rows.some(row=>row[2].startsWith("universities/")));
  assert.ok(entries.length >= 1809);
  assert.equal(new Set(entries.map(r=>r.id)).size,entries.length);
  assert.equal(new Set(entries.map(r=>r.name.toLowerCase().trim())).size,entries.length);
  const buckets = new Map();
  for (const r of entries) {
    if (!buckets.has(r.bucket)) buckets.set(r.bucket,JSON.parse(read("universities/data/"+r.bucket+".json")));
    assert.ok(buckets.get(r.bucket)[r.id],r.id);
    for (const cutoff of r.v3.numericCutoffs) {
      assert.ok(Object.keys(cutoff.categories).length);
      for (const cell of Object.values(cutoff.categories)) {
        assert.ok(cell.value>0);
        if (cell.type==='percentile') {
          assert.equal(cutoff.exam,'CAT');
          assert.ok(cell.value<=100);
          assert.ok(![7.5,10,15,27].includes(cell.value),'Quota cannot be used as a cutoff');
        }
        if (cell.type==='score') {
          const scale=cutoff.program.match(/out of (1000|250)/);
          assert.ok(scale && cell.value<=Number(scale[1]),cutoff.program);
        }
      }
    }
    for (const link of [r.officialWebsite,r.admissionsUrl]) assert.match(new URL(link).protocol,/^https?:$/);
  }
  assert.equal([...buckets.values()].reduce((n,b)=>n+Object.keys(b).length,0),entries.length);
  for (const field of ["Design","Engineering"]) assert.ok(entries.some(r=>r.streams.includes(field)));
});

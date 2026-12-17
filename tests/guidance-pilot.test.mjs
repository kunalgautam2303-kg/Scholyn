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
    assert.ok(fs.existsSync(path.split("#")[0] + "index.html"), path);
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
    rows.filter((r) => r[2].startsWith("courses/")).map((r) => [r[2].split("/")[1], r[4]]),
  );
  const catalogue = JSON.parse(read("data/courses.json")).courses;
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
  for (const name of ["careers", "courses", "exams", "institutions"]) {
    const entries = JSON.parse(read("assets/directory-" + name + ".json"));
    const prefix = (name === "institutions" ? "universities" : name) + "/";
    const approved = new Set(rows.filter(r => r[2].startsWith(prefix)).map(r => r[2].split("/")[1]));
    const ids = new Set();
    for (const entry of entries) {
      assert.ok(!ids.has(entry.id), entry.id);
      ids.add(entry.id);
      if (entry.campus) {
        assert.equal(name, "institutions");
        assert.match(new URL(entry.url).hostname, /^(www\.)?(nid\.edu|nid(mp|h|j)?\.ac\.in|nift\.ac\.in)$/);
      } else {
        for (const id of [entry.id, ...(entry.aliases || [])]) assert.ok(approved.delete(id), id);
      }
      if (entry.url) assert.match(new URL(entry.url).protocol, /^https?:$/);
      if (name === "courses") assert.ok(entry.degree && entry.level);
      if (name === "exams") assert.ok(entry.stages.length && entry.url);
    }
    assert.equal(approved.size, 0, name);
    for (const field of ["Design", "Engineering"]) assert.ok(entries.some(e => e.fields.includes(field)));
  }
});

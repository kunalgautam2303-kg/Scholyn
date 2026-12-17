import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {libraryCounts} from "../scripts/library-counts.mjs";

test("Discover tab totals and review windows match the expanded feeds",async()=>{
  assert.deepEqual(JSON.parse(readFileSync("assets/library-counts.json","utf8")), await libraryCounts());
});

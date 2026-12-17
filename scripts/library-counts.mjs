// Mirror the public directory merges without shipping all three catalogues on first paint.
import { readFileSync, writeFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

export async function libraryCounts() {
  const read = path => JSON.parse(readFileSync(path, "utf8"));
  const window = {};
  runInNewContext(readFileSync("assets/js/directory-data.js", "utf8"), {
    window, fetch: async file => ({ok:true, json: () => read(file.slice(3))})
  });
  const counts = {};
  for (const type of ["Exam","Course","Career"]) {
    const rows = read("assets/directory-" + type.toLowerCase() + "s.json");
    if (await window.scholynDirectoryData.expand(type, rows)) throw Error("Missing " + type + " data");
    const expiry = {};
    for (const {due} of rows) if (due) expiry[due] = (expiry[due] || 0) + 1;
    counts[type] = {total:rows.length, expiry};
  }
  return counts;
}

export async function writeLibraryCounts() {
  writeFileSync("assets/library-counts.json", JSON.stringify(await libraryCounts()) + "\n");
}

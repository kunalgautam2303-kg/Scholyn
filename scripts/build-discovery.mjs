// Generate from the same publication decisions as the SEO build, never from candidate files.
import { writeLibraryCounts } from "./library-counts.mjs";
import { writeCatalogues } from "./discovery-catalogues.mjs";
import { writeProgrammes } from "./programme-listings.mjs";
import fs from "node:fs";
import { SEO_CONFIG } from "./scholyn-seo/config.mjs";
import { loadCollections } from "./scholyn-seo/data-loader.mjs";
import { buildPublicationReports } from "./scholyn-seo/publication-quality.mjs";
import { isGovernmentPublicExam } from "./public-education-policy.mjs";
import { buildPublicSearchIndex } from "./scholyn-seo/public-search-index.mjs";

const records = await loadCollections();
const approved = {};
const dates = new Map();
const researchData = JSON.parse(fs.readFileSync("assets/course-sources.json", "utf8"));
const research = new Map(researchData.reviews.map(r => [r.courseId, r]));
const csv = value => /[,"\n\r]/.test(value) ? '"' + value.replaceAll('"', '""') + '"' : value;
const queue = ["Course ID,Review due,Owner,Action,Programme evidence,Source date,Review link"];
const rows = [];
for (const type of ["careers", "courses", "exams", "universities"]) {
  const sitemap = fs.readFileSync("sitemap-" + type + ".xml", "utf8");
  const reports = buildPublicationReports(type, records[type], SEO_CONFIG.collections[type]);
  approved[type] = records[type].filter((record, i) => {
    const { slug, title, publishable, errors } = reports[i];
    if (!publishable) {
      if (type === "courses") {
        if (errors.some((e) => !e.startsWith("Freshness review is overdue")))
          throw Error(slug + " " + errors.join(", "));
        const review = research.get(slug);
        const action = review
          ? (review.evidence.access === "recheck" ? "Recheck source access. " : "") + review.check + " Obtain editorial signoff."
          : "Check primary sources and obtain editorial signoff.";
        queue.push(
          [
            slug,
            record.nextReviewAt,
            "Content lead",
            action,
            review?.evidence.url || "",
            review ? review.evidence.checked || researchData.checked : "",
            review ? "https://kunalgautam2303-kg.github.io/Scholyn/course-sources/?q=" + encodeURIComponent(slug) : "",
          ].map(csv).join(","),
        );
      }
      return false;
    }
    if (type === "exams" && !isGovernmentPublicExam(record)) return false;
    const route = type + "/" + slug + "/";
    if (!sitemap.includes("https://scholyn.in/" + route + "</loc>") || !fs.existsSync(route + "index.html")) {
      if (type === "courses") throw Error("Missing published route " + route);
      return false;
    }
    if (type === "universities") {
      const kind = /college/i.test(record.type)
        ? "College"
        : /university|national importance/i.test(record.type)
          ? "University"
          : "Institute";
      rows.push([
        kind,
        title,
        route,
        [record.city, record.state, record.type].filter(Boolean).join(" · "),
        record.nextReviewAt,
      ]);
    }
    dates.set("/" + route, record.nextReviewAt);
    return true;
  });
}
for (const item of buildPublicSearchIndex(approved).records) {
  const terms = [item.domainName, ...item.aliases];
  if (item.href === "/exams/nata/") terms.push("architecture barch");
  if (item.href === "/careers/architect/") terms.push("architecture buildings barch");
  rows.push([item.kind, item.name, item.href.slice(1), terms.join(" "), dates.get(item.href)]);
}
for (const { number, title, summary } of JSON.parse(fs.readFileSync("data/counselor-library.json")).modules)
  rows.push(["Guide", title, "counselor-library/#module-" + number, summary]);
rows.push([
  "Course",
  "B.Arch · subject check",
  "pathways/",
  "architecture buildings NATA GGSIPU 2026",
  "2027-01-01",
]);
rows.sort((a, b) => (a[2] < b[2] ? -1 : a[2] === b[2] ? 0 : 1));
console.log(
  Object.fromEntries(
    [...new Set(rows.map((r) => r[0]))].map((k) => [k, rows.filter((r) => r[0] === k).length]),
  ),
  queue.length - 1,
  "pending",
);
fs.writeFileSync("assets/discovery.json", JSON.stringify(rows) + "\n");
fs.writeFileSync("docs/course-review-queue.csv", queue.join("\n") + "\n");
writeCatalogues(approved);
writeProgrammes(JSON.parse(fs.readFileSync("assets/directory-courses.json","utf8")));
await writeLibraryCounts();

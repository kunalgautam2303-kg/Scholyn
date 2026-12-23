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

    return true;
  });
}
const catalogues = writeCatalogues(approved);
const publicIndex = buildPublicSearchIndex(approved);
const canonical = new Map(publicIndex.records.map(r=>[r.href,r]));
publicIndex.records=[];
for (const [folder,entries] of Object.entries(catalogues)) {
  for(const row of entries) {
    const route = folder+"/"+row.id+"/";
    const kind = {careers:"Career",courses:"Course",exams:"Exam"}[folder];
    const item = row.supplement
      ? {name:row.title,kind,href:"/discover/?read="+route,domainName:row.fields[0],aliases:[],directory:true}
      : canonical.get("/"+route);
    if(!item) throw Error("Published directory entry missing from search: "+route);
    item.aliases=[...new Set([...item.aliases,row.keywords,...row.fields].filter(Boolean))];
    publicIndex.records.push(item);
    rows.push([kind,item.name,route,item.aliases.join(" "),row.due||null]);
  }
}
function guide(name,route,terms){
  rows.push(["Guide",name,route,terms]);
  publicIndex.records.push({name,kind:"Guide",href:"/"+route,domainName:"Guidance",aliases:[terms]});
}
for(const {number,title,summary} of JSON.parse(fs.readFileSync("data/counselor-library.json")).modules)
  guide(title,"counselor-library/#module-"+number,summary);
guide("B.Arch · subject check","pathways/","architecture buildings NATA GGSIPU");
publicIndex.records.sort((a,b)=>a.name.localeCompare(b.name,"en")||a.href.localeCompare(b.href));
fs.mkdirSync("data/generated",{recursive:true});
fs.writeFileSync("data/generated/public-search-index.json", JSON.stringify(publicIndex,null,2)+"\n");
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
writeProgrammes(JSON.parse(fs.readFileSync("assets/directory-courses.json","utf8")));
await writeLibraryCounts();

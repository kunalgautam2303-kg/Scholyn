const fs = require("fs");
const path = require("path");

const ROOT = "https://scholyn.in";
const dataDir = path.join(__dirname, "..", "data");
const outFile = path.join(__dirname, "..", "sitemap.xml");
const staticCourses = ["bba", "btech-computer-science", "bdes"];
const staticComparisons = ["jee-main-vs-jee-advanced", "bba-vs-bcom"];

const readJSON = (fileName) => {
  const filePath = path.join(dataDir, fileName);
  if (!fs.existsSync(filePath)) return null;
  const raw = fs.readFileSync(filePath, "utf8").trim();
  return raw ? JSON.parse(raw) : null;
};

const escapeXml = (value) => String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const slugify = (value = "") => String(value).toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const urls = new Map();
const add = (loc, priority = "0.70") => {
  if (!loc || urls.has(loc)) return;
  urls.set(loc, priority);
};

add(`${ROOT}/`, "1.00");
add(`${ROOT}/careers/index.html`, "0.95");
add(`${ROOT}/careers/exams.html`, "0.95");
add(`${ROOT}/universities/index.html`, "0.95");
add(`${ROOT}/faq/`, "0.94");
add(`${ROOT}/faq/index.html`, "0.94");
add(`${ROOT}/faq/how-to-choose-college.html`, "0.84");
add(`${ROOT}/campus/index.html`, "0.70");

const careersIndex = readJSON("careers.json");
(careersIndex?.domains || []).forEach(domain => {
  if (!domain.id) return;
  add(`${ROOT}/careers/index.html?domain=${encodeURIComponent(domain.id)}`, "0.70");
  const files = [domain.file, domain.file?.replace(".json", "-details.json")].filter(Boolean);
  const seen = new Set();
  files.forEach(file => {
    const data = readJSON(file);
    (data?.careers || []).forEach(career => {
      const id = career.id || slugify(career.name);
      if (!id || seen.has(id)) return;
      seen.add(id);
      add(`${ROOT}/careers/${encodeURIComponent(id)}/`, "0.86");
      add(`${ROOT}/careers/details.html?domain=${encodeURIComponent(domain.id)}&career=${encodeURIComponent(id)}`, "0.58");
    });
  });
});

(readJSON("exams.json")?.exams || []).forEach(exam => {
  const id = exam.id || slugify(exam.name);
  if (!id) return;
  add(`${ROOT}/exams/${encodeURIComponent(id)}/`, "0.84");
  add(`${ROOT}/careers/exam.html?exam=${encodeURIComponent(id)}`, "0.58");
});

(readJSON("faqs.json")?.faqs || []).forEach(faq => {
  const id = faq.id || slugify(faq.question);
  if (!id) return;
  add(`${ROOT}/questions/${encodeURIComponent(id)}/`, "0.82");
  add(`${ROOT}/faq/answer.html?id=${encodeURIComponent(id)}`, "0.56");
});

staticCourses.forEach(id => add(`${ROOT}/courses/${encodeURIComponent(id)}/`, "0.80"));
staticComparisons.forEach(id => add(`${ROOT}/compare/${encodeURIComponent(id)}/`, "0.78"));

["universities.json", "university-index.json", "university-details.json"].forEach(file => {
  const data = readJSON(file);
  const records = data?.universities || data?.institutions || data?.colleges || [];
  records.forEach(item => {
    const id = item.id || slugify(item.name || item.institutionName || item.universityName);
    if (!id) return;
    add(`${ROOT}/universities/${encodeURIComponent(id)}/`, "0.80");
    add(`${ROOT}/colleges/${encodeURIComponent(id)}/`, "0.78");
    add(`${ROOT}/universities/details.html?id=${encodeURIComponent(id)}`, "0.56");
  });
});

const body = [...urls.entries()].map(([loc, priority]) => `  <url><loc>${escapeXml(loc)}</loc><priority>${priority}</priority></url>`).join("\n");
const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
fs.writeFileSync(outFile, xml, "utf8");
console.log(`Generated ${urls.size} public URLs in sitemap.xml`);

const fs = require("fs");
const path = require("path");

const ROOT_URL = "https://scholyn.in";
const repoRoot = path.join(__dirname, "..");
const dataDir = path.join(repoRoot, "data");

const readJSON = file => {
  const full = path.join(dataDir, file);
  if (!fs.existsSync(full)) return null;
  const raw = fs.readFileSync(full, "utf8").trim();
  return raw ? JSON.parse(raw) : null;
};

const write = (filePath, content) => {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
};

const esc = value => String(value || "")
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;");

const slug = value => String(value || "")
  .toLowerCase()
  .replace(/&/g, "and")
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-|-$/g, "");

const page = ({ title, description, canonical, h1, lead, sections, ctaLinks }) => `<!DOCTYPE html>
<html lang="en-IN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
<link rel="canonical" href="${esc(canonical)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/css/variables.css">
<link rel="stylesheet" href="/assets/css/base.css">
<style>
.public-clean{background:#f6f8fc}.clean-header{padding:16px 0;background:#fff;border-bottom:1px solid #dbe5f3}.clean-logo{display:flex;align-items:center;gap:10px;font-weight:800}.clean-logo img{width:38px;height:38px}.clean-hero{padding:42px 0 26px}.clean-kicker{display:inline-flex;padding:7px 12px;border-radius:999px;background:#eaf1ff;color:#2457e6;font-size:11px;font-weight:800;text-transform:uppercase}.clean-hero h1{max-width:850px;margin:14px 0 12px;font-size:clamp(34px,5vw,58px);line-height:1.05}.clean-hero p{max-width:780px;font-size:16px;line-height:1.75}.clean-grid{display:grid;grid-template-columns:minmax(0,1fr) 290px;gap:24px;padding-bottom:54px}.clean-card{padding:24px;border:1px solid #dbe5f3;border-radius:22px;background:#fff;box-shadow:0 10px 24px rgba(15,23,42,.055);margin-bottom:16px}.clean-card h2{font-size:22px;margin-bottom:10px}.clean-card p,.clean-card li{font-size:14px;line-height:1.75;color:#475569}.clean-card ul{list-style:disc;padding-left:20px}.clean-side a,.clean-link{display:block;margin-top:10px;padding:12px 14px;border:1px solid #dbe5f3;border-radius:14px;background:#fff;color:#2457e6;font-weight:800;font-size:13px}.clean-footer{padding:22px 0;background:#07111f;color:#cbd5e1;font-size:12px}@media(max-width:700px){.clean-hero{padding:24px 0 16px}.clean-hero h1{font-size:29px}.clean-hero p{font-size:13px;line-height:1.55}.clean-grid{display:block;padding-bottom:28px}.clean-card{padding:16px;border-radius:16px}.clean-card h2{font-size:17px}.clean-card p,.clean-card li{font-size:12px;line-height:1.55}}
</style>
<script type="application/ld+json">{"@context":"https://schema.org","@type":"WebPage","name":"${esc(title)}","description":"${esc(description)}","url":"${esc(canonical)}","isPartOf":{"@type":"WebSite","name":"Scholyn","url":"https://scholyn.in/"}}</script>
</head>
<body class="public-clean">
<header class="clean-header"><div class="container"><a class="clean-logo" href="/"><img src="/assets/images/logo.png" alt="Scholyn logo"><span>Scholyn</span></a></div></header>
<main>
<section class="clean-hero"><div class="container"><span class="clean-kicker">Public Scholyn Guide</span><h1>${esc(h1)}</h1><p>${esc(lead)}</p></div></section>
<section><div class="container clean-grid"><article>${sections.map(s => `<div class="clean-card"><h2>${esc(s.heading)}</h2>${s.html}</div>`).join("")}</article><aside class="clean-side"><div class="clean-card"><h2>Explore more</h2>${ctaLinks.map(link => `<a href="${esc(link.href)}">${esc(link.label)}</a>`).join("")}</div></aside></div></section>
</main>
<footer class="clean-footer"><div class="container">© 2026 Scholyn. Public career, college, course and exam discovery.</div></footer>
</body>
</html>`;

function careerPage(career, domain) {
  const id = career.id || slug(career.name);
  const out = path.join(repoRoot, "careers", id, "index.html");
  const canonical = `${ROOT_URL}/careers/${id}/`;
  write(out, page({
    title: `${career.name} Career Guide | Scholyn`,
    description: `Explore ${career.name} as a career: eligibility, skills, education pathway, future scope and related exams on Scholyn.`,
    canonical,
    h1: `${career.name} Career Guide`,
    lead: career.overview || career.description || `Explore the ${career.name} career pathway with education options, skills, eligibility and related planning guidance.`,
    sections: [
      { heading: "What this career includes", html: `<p>${esc(career.overview || career.description || domain.description || "This Scholyn career page explains the pathway, eligibility, skills and future options for students.")}</p>` },
      { heading: "Eligibility and pathway", html: `<p>${esc(career.eligibility || career.education || "Students should review class subjects, undergraduate options, entrance exams and institute requirements before selecting this pathway.")}</p>` },
      { heading: "Skills and future scope", html: `<p>${esc(career.skills || career.futureScope || "Build subject knowledge, communication, problem-solving ability, portfolio or project experience depending on the career path.")}</p>` }
    ],
    ctaLinks: [
      { href: `/careers/details.html?domain=${encodeURIComponent(domain.id)}&career=${encodeURIComponent(id)}`, label: "Open detailed career profile" },
      { href: `/careers/index.html?domain=${encodeURIComponent(domain.id)}`, label: `${domain.name} careers` },
      { href: "/careers/exams.html", label: "Explore entrance exams" }
    ]
  }));
}

function examPage(exam) {
  const id = exam.id || slug(exam.name);
  write(path.join(repoRoot, "exams", id, "index.html"), page({
    title: `${exam.name} Exam Guide | Scholyn`,
    description: `Understand ${exam.name}: eligibility, level, mode, official website and preparation direction on Scholyn.`,
    canonical: `${ROOT_URL}/exams/${id}/`,
    h1: `${exam.name} Exam Guide`,
    lead: exam.description || `${exam.name} is an entrance or admission-related examination. Use this page to understand the exam and related study decisions.`,
    sections: [
      { heading: "Exam overview", html: `<p>${esc(exam.fullName || exam.name)} is linked with ${esc(exam.domain || "education and admissions")}.</p>` },
      { heading: "Level and mode", html: `<p><strong>Level:</strong> ${esc(exam.level || "Varies by programme")}<br><strong>Mode:</strong> ${esc(exam.mode || "Check the official notification")}</p>` },
      { heading: "Official source", html: `<p>Students should verify current dates, fees, eligibility and application details from the official website before applying.</p>${exam.officialWebsite ? `<a class="clean-link" href="${esc(exam.officialWebsite)}" rel="nofollow">Official website</a>` : ""}` }
    ],
    ctaLinks: [
      { href: `/careers/exam.html?exam=${encodeURIComponent(id)}`, label: "Open detailed exam page" },
      { href: "/careers/exams.html", label: "All exams" },
      { href: "/faq/", label: "Student FAQs" }
    ]
  }));
}

const careersIndex = readJSON("careers.json");
(careersIndex?.domains || []).forEach(domain => {
  const list = readJSON(domain.file);
  const details = readJSON(domain.file.replace(".json", "-details.json"));
  const records = [...(list?.careers || []), ...(details?.careers || [])];
  const seen = new Set();
  records.forEach(career => {
    const id = career.id || slug(career.name);
    if (!id || seen.has(id)) return;
    seen.add(id);
    careerPage(career, domain);
  });
});

const exams = readJSON("exams.json");
(exams?.exams || []).forEach(examPage);

console.log("Generated clean public career and exam URL pages.");

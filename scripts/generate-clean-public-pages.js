const fs = require("fs");
const path = require("path");

const ROOT_URL = "https://scholyn.in";
const repoRoot = path.join(__dirname, "..");
const dataDir = path.join(repoRoot, "data");

const staticCourses = [
  {
    id: "bba",
    name: "BBA",
    fullName: "Bachelor of Business Administration",
    summary: "BBA is an undergraduate management course for students interested in business, marketing, finance, entrepreneurship, operations or management careers.",
    eligibility: "Class 12 from a recognised board. Some institutions use merit, interview, CUET or institute entrance routes.",
    links: ["/careers/index.html?domain=management", "/exams/cuet-ug/", "/universities/index.html"]
  },
  {
    id: "btech-computer-science",
    name: "B.Tech Computer Science",
    fullName: "Bachelor of Technology in Computer Science",
    summary: "B.Tech Computer Science is a technical undergraduate pathway for students interested in software, systems, data, AI, cybersecurity and computing careers.",
    eligibility: "Class 12 PCM is the common route. Admission may use JEE Main, state engineering entrance exams or institute criteria.",
    links: ["/careers/software-engineer/", "/exams/jee-main/", "/careers/index.html?domain=engineering"]
  },
  {
    id: "bdes",
    name: "B.Des",
    fullName: "Bachelor of Design",
    summary: "B.Des is an undergraduate design degree for students interested in product, communication, UX, fashion, interior, animation or design innovation careers.",
    eligibility: "Class 12 from a recognised board. Many institutes use design aptitude tests, portfolio, situation test or interview rounds.",
    links: ["/careers/index.html?domain=design", "/careers/exams.html", "/questions/how-to-choose-college/"]
  }
];

const staticComparisons = [
  {
    id: "jee-main-vs-jee-advanced",
    title: "JEE Main vs JEE Advanced",
    summary: "JEE Main is used for many engineering admissions and as the qualifying route for JEE Advanced. JEE Advanced is the entrance route for IIT undergraduate admission.",
    a: "JEE Main",
    b: "JEE Advanced",
    links: ["/exams/jee-main/", "/careers/exam.html?exam=jee-advanced", "/careers/index.html?domain=engineering"]
  },
  {
    id: "bba-vs-bcom",
    title: "BBA vs B.Com",
    summary: "BBA is more management and business-function oriented, while B.Com is more commerce, accounting, finance and economics oriented.",
    a: "BBA",
    b: "B.Com",
    links: ["/courses/bba/", "/careers/index.html?domain=commerce-accounts", "/careers/index.html?domain=management"]
  }
];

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

const list = items => `<ul>${items.filter(Boolean).map(item => `<li>${esc(item)}</li>`).join("")}</ul>`;

const page = ({ title, description, canonical, h1, label = "Public Scholyn Guide", lead, sections, ctaLinks }) => `<!DOCTYPE html>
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
.public-clean{background:#f6f8fc}.clean-header{padding:16px 0;background:#fff;border-bottom:1px solid #dbe5f3}.clean-logo{display:flex;align-items:center;gap:10px;font-weight:800}.clean-logo img{width:38px;height:38px}.clean-hero{padding:42px 0 26px}.clean-kicker{display:inline-flex;padding:7px 12px;border-radius:999px;background:#eaf1ff;color:#2457e6;font-size:11px;font-weight:800;text-transform:uppercase}.clean-hero h1{max-width:850px;margin:14px 0 12px;font-size:clamp(34px,5vw,58px);line-height:1.05}.clean-hero p{max-width:780px;font-size:16px;line-height:1.75}.clean-grid{display:grid;grid-template-columns:minmax(0,1fr) 290px;gap:24px;padding-bottom:54px}.clean-card{padding:24px;border:1px solid #dbe5f3;border-radius:22px;background:#fff;box-shadow:0 10px 24px rgba(15,23,42,.055);margin-bottom:16px}.clean-card h2{font-size:22px;margin-bottom:10px}.clean-card p,.clean-card li{font-size:14px;line-height:1.75;color:#475569}.clean-card ul,.clean-card ol{padding-left:20px}.clean-side a,.clean-link{display:block;margin-top:10px;padding:12px 14px;border:1px solid #dbe5f3;border-radius:14px;background:#fff;color:#2457e6;font-weight:800;font-size:13px}.clean-footer{padding:22px 0;background:#07111f;color:#cbd5e1;font-size:12px}@media(max-width:700px){.clean-hero{padding:24px 0 16px}.clean-hero h1{font-size:29px}.clean-hero p{font-size:13px;line-height:1.55}.clean-grid{display:block;padding-bottom:28px}.clean-card{padding:16px;border-radius:16px}.clean-card h2{font-size:17px}.clean-card p,.clean-card li{font-size:12px;line-height:1.55}}
</style>
<script type="application/ld+json">{"@context":"https://schema.org","@type":"WebPage","name":"${esc(title)}","description":"${esc(description)}","url":"${esc(canonical)}","isPartOf":{"@type":"WebSite","name":"Scholyn","url":"https://scholyn.in/"}}</script>
</head>
<body class="public-clean">
<header class="clean-header"><div class="container"><a class="clean-logo" href="/"><img src="/assets/images/logo.png" alt="Scholyn logo"><span>Scholyn</span></a></div></header>
<main>
<section class="clean-hero"><div class="container"><span class="clean-kicker">${esc(label)}</span><h1>${esc(h1)}</h1><p>${esc(lead)}</p></div></section>
<section><div class="container clean-grid"><article>${sections.map(s => `<div class="clean-card"><h2>${esc(s.heading)}</h2>${s.html}</div>`).join("")}</article><aside class="clean-side"><div class="clean-card"><h2>Explore more</h2>${ctaLinks.map(link => `<a href="${esc(link.href)}">${esc(link.label)}</a>`).join("")}</div></aside></div></section>
</main>
<footer class="clean-footer"><div class="container">© 2026 Scholyn. Public career, college, course and exam discovery.</div></footer>
</body>
</html>`;

function careerPage(career, domain) {
  const id = career.id || slug(career.name);
  write(path.join(repoRoot, "careers", id, "index.html"), page({
    title: `${career.name} Career Guide | Scholyn`,
    description: `Explore ${career.name} as a career: eligibility, skills, education pathway, future scope and related exams on Scholyn.`,
    canonical: `${ROOT_URL}/careers/${id}/`,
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
    label: "Exam Guide",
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

function questionPage(faq) {
  const id = faq.id || slug(faq.question);
  write(path.join(repoRoot, "questions", id, "index.html"), page({
    title: `${faq.question} | Scholyn`,
    description: faq.answer.slice(0, 155),
    canonical: `${ROOT_URL}/questions/${id}/`,
    h1: faq.question,
    label: "Student Question",
    lead: faq.answer,
    sections: [
      { heading: "Direct answer", html: `<p>${esc(faq.answer)}</p>` },
      { heading: "How to use this answer", html: `<p>Use this guidance as a starting point, then compare eligibility, subjects, entrance exams, course fit, college quality and personal interest before making a final decision.</p>` },
      { heading: "Next step", html: `<p>Open related Scholyn pages below and shortlist options that match your class, stream, budget, location and long-term goal.</p>` }
    ],
    ctaLinks: (faq.links || ["/careers/index.html", "/universities/index.html", "/careers/exams.html"]).slice(0, 4).map(link => ({ href: link, label: link.includes("universit") ? "College library" : link.includes("exam") ? "Exam guide" : "Related guide" }))
  }));
}

function coursePage(course) {
  write(path.join(repoRoot, "courses", course.id, "index.html"), page({
    title: `${course.name} Course Guide | Scholyn`,
    description: `Explore ${course.fullName || course.name}: eligibility, pathway, career options and college selection points on Scholyn.`,
    canonical: `${ROOT_URL}/courses/${course.id}/`,
    h1: `${course.name} Course Guide`,
    label: "Course Guide",
    lead: course.summary,
    sections: [
      { heading: "Course overview", html: `<p>${esc(course.summary)}</p>` },
      { heading: "Eligibility", html: `<p>${esc(course.eligibility)}</p>` },
      { heading: "What to compare before admission", html: list(["Course curriculum and specialization options", "Admission route and entrance requirements", "Fees, scholarships and total cost", "Internship, project and placement support"]) }
    ],
    ctaLinks: course.links.map(link => ({ href: link, label: link.includes("exam") ? "Related exam" : link.includes("universit") ? "College library" : "Related career" }))
  }));
}

function comparisonPage(item) {
  write(path.join(repoRoot, "compare", item.id, "index.html"), page({
    title: `${item.title} | Scholyn Comparison`,
    description: item.summary,
    canonical: `${ROOT_URL}/compare/${item.id}/`,
    h1: item.title,
    label: "Comparison Guide",
    lead: item.summary,
    sections: [
      { heading: "Direct comparison", html: `<p>${esc(item.summary)}</p>` },
      { heading: `When ${item.a} may fit`, html: `<p>Choose this option when its eligibility, learning style, admission route and career outcome match your strengths and goals.</p>` },
      { heading: `When ${item.b} may fit`, html: `<p>Choose this option when its structure, depth, future pathway and required preparation are more suitable for your plan.</p>` }
    ],
    ctaLinks: item.links.map(link => ({ href: link, label: link.includes("exam") ? "Exam guide" : link.includes("course") ? "Course guide" : "Related page" }))
  }));
}

function universityPage(item, type = "universities") {
  const id = item.id || slug(item.name || item.institutionName || item.universityName);
  const name = item.name || item.institutionName || item.universityName || id;
  write(path.join(repoRoot, type, id, "index.html"), page({
    title: `${name} Guide | Scholyn`,
    description: `Explore ${name}: courses, streams, admission routes and official links on Scholyn.`,
    canonical: `${ROOT_URL}/${type}/${id}/`,
    h1: name,
    label: type === "colleges" ? "College Guide" : "University Guide",
    lead: item.description || `Explore ${name} with Scholyn's public college and university discovery pages.`,
    sections: [
      { heading: "Institution overview", html: `<p>${esc(item.description || `${name} is listed in the Scholyn college and university directory.`)}</p>` },
      { heading: "Location and type", html: `<p><strong>Location:</strong> ${esc([item.city, item.state].filter(Boolean).join(", ") || "Check official website")}<br><strong>Type:</strong> ${esc(item.type || "Institution")}</p>` },
      { heading: "Before applying", html: list(["Check official admission page", "Verify course eligibility", "Compare fees and scholarship options", "Review entrance exam or merit route"]) }
    ],
    ctaLinks: [
      { href: `/universities/details.html?id=${encodeURIComponent(id)}`, label: "Detailed institution page" },
      { href: "/universities/index.html", label: "College library" },
      { href: "/questions/how-to-choose-college/", label: "How to choose college" }
    ]
  }));
}

const careersIndex = readJSON("careers.json");
(careersIndex?.domains || []).forEach(domain => {
  const listData = readJSON(domain.file);
  const detailData = readJSON(domain.file.replace(".json", "-details.json"));
  const records = [...(listData?.careers || []), ...(detailData?.careers || [])];
  const seen = new Set();
  records.forEach(career => {
    const id = career.id || slug(career.name);
    if (!id || seen.has(id)) return;
    seen.add(id);
    careerPage(career, domain);
  });
});

(readJSON("exams.json")?.exams || []).forEach(examPage);
(readJSON("faqs.json")?.faqs || []).forEach(questionPage);
staticCourses.forEach(coursePage);
staticComparisons.forEach(comparisonPage);

["universities.json", "university-index.json", "university-details.json"].forEach(file => {
  const data = readJSON(file);
  const records = data?.universities || data?.institutions || data?.colleges || [];
  records.forEach(item => {
    if (!item) return;
    universityPage(item, "universities");
    universityPage(item, "colleges");
  });
});

console.log("Generated clean public pages for careers, exams, questions, courses, comparisons and available institutions.");

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const robotsPath = path.join(rootDir, "robots.txt");
const sitemapPath = path.join(rootDir, "sitemap.xml");

const errors = [];
const warnings = [];

const requiredRobotsAllows = [
  "Allow: /careers/",
  "Allow: /exams/",
  "Allow: /universities/",
  "Allow: /colleges/",
  "Allow: /courses/",
  "Allow: /questions/",
  "Allow: /compare/",
  "Allow: /faq/",
  "Allow: /careers/details.html?*",
  "Allow: /careers/exam.html?*",
  "Allow: /universities/details.html?*"
];

const requiredRobotsDisallows = [
  "Disallow: /auth/",
  "Disallow: /login/",
  "Disallow: /signup/",
  "Disallow: /dashboard/",
  "Disallow: /dashboards/",
  "Disallow: /student-dashboard/",
  "Disallow: /school-dashboard/",
  "Disallow: /tools/",
  "Disallow: /saved/",
  "Disallow: /profile/",
  "Disallow: /api/"
];

const requiredSitemapUrls = [
  "https://scholyn.in/",
  "https://scholyn.in/careers/index.html",
  "https://scholyn.in/careers/exams.html",
  "https://scholyn.in/universities/index.html"
];

if (!existsSync(robotsPath)) {
  errors.push("robots.txt is missing.");
} else {
  const robots = readFileSync(robotsPath, "utf8");
  requiredRobotsAllows.forEach(rule => {
    if (!robots.includes(rule)) errors.push(`robots.txt missing public allow rule: ${rule}`);
  });
  requiredRobotsDisallows.forEach(rule => {
    if (!robots.includes(rule)) errors.push(`robots.txt missing private disallow rule: ${rule}`);
  });
  if (robots.includes("Disallow: /*?*")) {
    errors.push("robots.txt must not block all query-string URLs because public detail pages use query parameters.");
  }
  if (!robots.includes("Sitemap: https://scholyn.in/sitemap.xml")) {
    errors.push("robots.txt missing sitemap.xml reference.");
  }
}

if (!existsSync(sitemapPath)) {
  warnings.push("sitemap.xml is missing before build output is generated.");
} else {
  const sitemap = readFileSync(sitemapPath, "utf8");
  requiredSitemapUrls.forEach(url => {
    if (!sitemap.includes(url)) errors.push(`sitemap.xml missing required public URL: ${url}`);
  });
}

if (warnings.length) {
  console.log("Crawl-access warnings:");
  warnings.forEach(warning => console.log(`- ${warning}`));
}

if (errors.length) {
  console.error("Crawl-access validation failed:");
  errors.forEach(error => console.error(`- ${error}`));
  process.exit(1);
}

console.log("Crawl-access validation passed.");

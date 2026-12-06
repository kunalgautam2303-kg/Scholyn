#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import {
  ROOT_DIR,
  STAGING_DIR
} from "./institution-domain-config.mjs";

const AUDIT_PATH = process.env.SCHOLYN_UNIVERSITY_PROGRAM_FEE_AUDIT_INPUT
  || path.join(STAGING_DIR, "university-program-fee-coverage.json");
const OUTPUT_PATH = process.env.SCHOLYN_UNIVERSITY_PROGRAM_FEE_DISCOVERY_OUTPUT
  || path.join(STAGING_DIR, "university-program-fee-official-discovery.json");
const LIMIT = numberFromEnv("SCHOLYN_UNIVERSITY_PROGRAM_FEE_DISCOVERY_LIMIT", 1420);
const CONCURRENCY = numberFromEnv("SCHOLYN_UNIVERSITY_PROGRAM_FEE_DISCOVERY_CONCURRENCY", 8);
const MAX_PAGES_PER_RECORD = numberFromEnv("SCHOLYN_UNIVERSITY_PROGRAM_FEE_DISCOVERY_MAX_PAGES", 10);
const FETCH_TIMEOUT_MS = numberFromEnv("SCHOLYN_UNIVERSITY_PROGRAM_FEE_DISCOVERY_TIMEOUT_MS", 8000);
const INCLUDE_COMPLETE = process.env.SCHOLYN_UNIVERSITY_PROGRAM_FEE_DISCOVERY_INCLUDE_COMPLETE === "1";
const INCLUDE_NO_WEBSITE = process.env.SCHOLYN_UNIVERSITY_PROGRAM_FEE_DISCOVERY_INCLUDE_NO_WEBSITE === "1";
const REVIEW_DATE = process.env.SCHOLYN_UNIVERSITY_PROGRAM_FEE_DISCOVERY_DATE || "2026-08-15";

const COMMON_PATHS = [
  "/",
  "/academics",
  "/academic",
  "/courses",
  "/course",
  "/programmes",
  "/programs",
  "/schools",
  "/departments",
  "/admission",
  "/admissions",
  "/admissions/ug-admissions",
  "/admissions/pg-admissions",
  "/fee",
  "/fees",
  "/fee-structure",
  "/fees-structure",
  "/fee_structure",
  "/fee-details",
  "/prospectus",
  "/downloads",
  "/student-corner",
  "/mandatory-disclosure",
  "/mandatory-disclosures"
];

const BLOCKED_HOST_MARKERS = [
  "shiksha.com",
  "collegedunia.com",
  "careers360.com",
  "getmyuni.com",
  "collegebatch.com",
  "collegepravesh.com",
  "wikipedia.org",
  "facebook.com",
  "instagram.com",
  "linkedin.com",
  "youtube.com",
  "youtu.be",
  "x.com",
  "twitter.com"
];

const PROGRAMME_PATTERNS = [
  /\bprogram(?:me)?s?\b/i,
  /\bcourses?\b/i,
  /\bacademics?\b/i,
  /\bschools?\b/i,
  /\bdepartments?\b/i,
  /\bcurriculum\b/i,
  /\bintake\b/i,
  /\beligibility\b/i,
  /\bduration\b/i,
  /\bB\.?\s*Tech\b/i,
  /\bM\.?\s*Tech\b/i,
  /\bB\.?\s*Sc\b/i,
  /\bM\.?\s*Sc\b/i,
  /\bB\.?\s*A\b/i,
  /\bM\.?\s*A\b/i,
  /\bB\.?\s*Com\b/i,
  /\bM\.?\s*Com\b/i,
  /\bBBA\b/i,
  /\bMBA\b/i,
  /\bBCA\b/i,
  /\bMCA\b/i,
  /\bMBBS\b/i,
  /\bBDS\b/i,
  /\bLL\.?\s*B\b/i,
  /\bLL\.?\s*M\b/i,
  /\bB\.?\s*Des\b/i,
  /\bM\.?\s*Des\b/i,
  /\bB\.?\s*Arch\b/i,
  /\bM\.?\s*Arch\b/i,
  /\bPh\.?\s*D\b/i,
  /\bDiploma\b/i,
  /\bCertificate\b/i
];

const FEE_PATTERNS = [
  /\bfees?\b/i,
  /\bfee[-_\s]?structure\b/i,
  /\btuition\b/i,
  /\bprospectus\b/i,
  /\badmission[-_\s]?fee\b/i,
  /\bhostel[-_\s]?fee\b/i,
  /\bpayment\b/i,
  /\brefund\b/i,
  /\bdeposit\b/i,
  /\bRs\.?\b/i,
  /\bINR\b/i,
  /\u20b9/
];

const AMOUNT_PATTERN = /(?:\u20b9|Rs\.?|INR)\s*[0-9][0-9,]*(?:\.[0-9]{1,2})?|\b[0-9]{1,3}(?:,[0-9]{2,3}){1,3}(?:\.[0-9]{1,2})?\b/g;

const audit = await readJson(AUDIT_PATH);
const selected = (audit.rows || [])
  .filter(row => INCLUDE_COMPLETE || row.completionStatus !== "complete")
  .filter(row => INCLUDE_NO_WEBSITE || safeUrl(row.officialWebsite))
  .slice(0, LIMIT);

const rows = await mapWithConcurrency(selected, CONCURRENCY, async (row, index) => ({
  order: index,
  aisheCode: row.aisheCode,
  institutionId: row.institutionId,
  name: row.name,
  state: row.state,
  district: row.district,
  institutionType: row.institutionType,
  officialWebsite: row.officialWebsite,
  missing: row.missing || [],
  countsBeforeDiscovery: row.counts || {},
  ...await discoverRecord(row)
}));

const summary = summarize(rows);
const output = {
  schemaVersion: 1,
  status: "official-university-programme-fee-source-discovery",
  generatedAt: REVIEW_DATE,
  generatedBy: "scripts/discover-university-program-fee-official-sources.mjs",
  inputs: {
    audit: relative(AUDIT_PATH),
    limit: LIMIT,
    concurrency: CONCURRENCY,
    maxPagesPerRecord: MAX_PAGES_PER_RECORD,
    fetchTimeoutMs: FETCH_TIMEOUT_MS
  },
  sourcePolicy: {
    officialHostsOnly: true,
    blockedAggregatorsExcluded: true,
    discoveryOnly: true,
    noClaimsPromotedByThisScript: true,
    feeAmountsRequireManualOfficialReviewBeforePublication: true
  },
  summary,
  rows
};

await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
await writeJsonIfChanged(OUTPUT_PATH, output);

console.log(`University programme/fee discovery wrote ${rows.length} rows to ${relative(OUTPUT_PATH)}.`);
console.log(`Programme candidates: ${summary.programmePageFound}; fee candidates: ${summary.feePageFound}; amount-like text detected: ${summary.feeAmountDetected}.`);

async function discoverRecord(row) {
  const website = safeUrl(row.officialWebsite);
  if (!website) {
    return {
      fetchStatus: "no-official-website",
      pagesFetched: 0,
      pagesTried: 0,
      programmePages: [],
      feePages: [],
      amountMatches: []
    };
  }

  const homepage = await fetchPage(website.href, website);
  const candidates = uniqueUrls([
    website.href,
    ...COMMON_PATHS.map(commonPath => new URL(commonPath, website).href),
    ...anchorCandidates(homepage, website)
  ], website).slice(0, MAX_PAGES_PER_RECORD);

  const fetched = [];
  if (homepage.ok) fetched.push(homepage);
  for (const url of candidates) {
    if (sameUrl(url, homepage.url)) continue;
    const page = await fetchPage(url, website);
    if (page.ok) fetched.push(page);
  }

  const scored = fetched.map(page => scorePage(page)).sort((first, second) => second.combinedScore - first.combinedScore);
  const programmePages = scored
    .filter(page => page.programmeScore > 0)
    .sort((first, second) => second.programmeScore - first.programmeScore)
    .slice(0, 5)
    .map(publicPageResult);
  const feePages = scored
    .filter(page => page.feeScore > 0)
    .sort((first, second) => second.feeScore - first.feeScore)
    .slice(0, 5)
    .map(publicPageResult);
  const amountMatches = unique(scored.flatMap(page => page.amountMatches)).slice(0, 20);

  return {
    fetchStatus: fetched.length ? "fetched" : homepage.status || "no-readable-official-page",
    pagesFetched: fetched.length,
    pagesTried: candidates.length,
    programmePages,
    feePages,
    amountMatches,
    coverageFlags: {
      programmePageFound: programmePages.length > 0,
      feePageFound: feePages.length > 0,
      feeAmountDetected: amountMatches.length > 0
    }
  };
}

function anchorCandidates(homepage, base) {
  if (!homepage.ok || !homepage.html) return [];
  const links = [];
  const anchorPattern = /<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match;
  while ((match = anchorPattern.exec(homepage.html))) {
    const href = clean(match[1]);
    const text = stripHtml(match[2]);
    const score = scoreText(`${href} ${text}`, [...PROGRAMME_PATTERNS, ...FEE_PATTERNS]);
    if (score <= 0) continue;
    const url = safeUrl(href, base);
    if (!url || !isAllowedOfficialHost(url, base)) continue;
    links.push({ url: url.href, score });
  }
  return links
    .sort((first, second) => second.score - first.score || first.url.localeCompare(second.url))
    .map(item => item.url);
}

async function fetchPage(url, base) {
  const target = safeUrl(url, base);
  if (!target || !isAllowedOfficialHost(target, base)) return { ok: false, url, status: "blocked-host" };
  try {
    const response = await fetch(target, {
      redirect: "follow",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        "user-agent": "Scholyn official-source enrichment crawler (+https://scholyn.in)",
        "accept": "text/html,application/xhtml+xml,application/pdf;q=0.8,*/*;q=0.5"
      }
    });
    const finalUrl = safeUrl(response.url || target.href, base);
    if (!finalUrl || !isAllowedOfficialHost(finalUrl, base)) {
      return { ok: false, url: target.href, finalUrl: response.url, status: "redirected-outside-official-host" };
    }
    const contentType = response.headers.get("content-type") || "";
    if (!response.ok) return { ok: false, url: target.href, finalUrl: finalUrl.href, status: `http-${response.status}` };
    if (/application\/pdf/i.test(contentType) || /\.pdf(?:$|\?)/i.test(finalUrl.pathname)) {
      return {
        ok: true,
        url: finalUrl.href,
        title: fileTitle(finalUrl),
        html: "",
        text: `${fileTitle(finalUrl)} PDF official document`,
        contentType
      };
    }
    if (contentType && !/text\/html|application\/xhtml\+xml|text\/plain/i.test(contentType)) {
      return { ok: false, url: target.href, finalUrl: finalUrl.href, status: `unsupported-${contentType.split(";")[0]}` };
    }
    const html = await response.text();
    return {
      ok: true,
      url: finalUrl.href,
      title: extractTitle(html),
      html,
      text: stripHtml(html),
      contentType
    };
  } catch (error) {
    return { ok: false, url: target.href, status: clean(error?.name || error?.code || "fetch-error") };
  }
}

function scorePage(page) {
  const haystack = `${page.url} ${page.title || ""} ${page.text || ""}`;
  const programmeScore = scoreText(haystack, PROGRAMME_PATTERNS);
  const feeScore = scoreText(haystack, FEE_PATTERNS);
  const amountMatches = unique((haystack.match(AMOUNT_PATTERN) || []).map(value => value.trim()).filter(value => /\d/.test(value)));
  const pathBoost = /fee|fees|course|program|programme|admission|prospectus|academics/i.test(page.url) ? 4 : 0;
  return {
    url: page.url,
    title: page.title || "",
    programmeScore,
    feeScore,
    amountMatches,
    excerpt: excerpt(page.text || "", [...PROGRAMME_PATTERNS, ...FEE_PATTERNS]),
    combinedScore: programmeScore + feeScore + pathBoost + Math.min(10, amountMatches.length)
  };
}

function scoreText(value, patterns) {
  let score = 0;
  for (const pattern of patterns) {
    const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
    const matches = String(value || "").match(new RegExp(pattern.source, flags));
    if (matches) score += Math.min(12, matches.length);
  }
  return score;
}

function publicPageResult(page) {
  return {
    url: page.url,
    title: page.title,
    programmeScore: page.programmeScore,
    feeScore: page.feeScore,
    amountMatches: page.amountMatches.slice(0, 8),
    excerpt: page.excerpt
  };
}

function summarize(rows) {
  return {
    recordsScanned: rows.length,
    fetched: rows.filter(row => row.fetchStatus === "fetched").length,
    programmePageFound: rows.filter(row => row.coverageFlags?.programmePageFound).length,
    feePageFound: rows.filter(row => row.coverageFlags?.feePageFound).length,
    feeAmountDetected: rows.filter(row => row.coverageFlags?.feeAmountDetected).length,
    bothProgrammeAndFeePageFound: rows.filter(row => row.coverageFlags?.programmePageFound && row.coverageFlags?.feePageFound).length,
    byInstitutionType: countBy(rows, row => row.institutionType || "Type not listed"),
    fetchStatus: countBy(rows, row => row.fetchStatus || "unknown")
  };
}

async function mapWithConcurrency(values, concurrency, mapper) {
  const results = new Array(values.length);
  let next = 0;
  const workers = Array.from({ length: Math.max(1, concurrency) }, async () => {
    while (next < values.length) {
      const index = next++;
      results[index] = await mapper(values[index], index);
    }
  });
  await Promise.all(workers);
  return results;
}

function uniqueUrls(values, base) {
  const result = [];
  const seen = new Set();
  for (const value of values) {
    const url = safeUrl(value, base);
    if (!url || !isAllowedOfficialHost(url, base)) continue;
    url.hash = "";
    const key = url.href.replace(/\/$/, "");
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(url.href);
  }
  return result;
}

function isAllowedOfficialHost(url, base) {
  if (!["http:", "https:"].includes(url.protocol)) return false;
  if (isBlockedHost(url.hostname)) return false;
  const host = normalizedHost(url.hostname);
  const baseHost = normalizedHost(base.hostname);
  return host === baseHost || host.endsWith(`.${baseHost}`) || baseHost.endsWith(`.${host}`);
}

function isBlockedHost(hostname) {
  const host = normalizedHost(hostname);
  return BLOCKED_HOST_MARKERS.some(marker => host === marker || host.endsWith(`.${marker}`));
}

function safeUrl(value, base) {
  try {
    return new URL(String(value || ""), base instanceof URL ? base : undefined);
  } catch {
    return null;
  }
}

function sameUrl(first, second) {
  return String(first || "").replace(/\/$/, "") === String(second || "").replace(/\/$/, "");
}

function extractTitle(html) {
  const match = String(html || "").match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return clean(stripHtml(match?.[1] || ""));
}

function fileTitle(url) {
  return decodeURIComponent(url.pathname.split("/").filter(Boolean).pop() || "official document");
}

function stripHtml(html) {
  return clean(String(html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " "));
}

function excerpt(text, patterns) {
  const source = clean(text);
  const lower = source.toLowerCase();
  const firstIndex = patterns
    .map(pattern => lower.search(new RegExp(pattern.source, pattern.flags.replace("i", ""))))
    .filter(index => index >= 0)
    .sort((a, b) => a - b)[0] ?? 0;
  const start = Math.max(0, firstIndex - 120);
  return source.slice(start, start + 360);
}

function normalizedHost(value) {
  return clean(value).toLowerCase().replace(/^www\./, "");
}

function countBy(values, makeKey) {
  const counts = {};
  for (const value of values) {
    const key = makeKey(value);
    counts[key] = (counts[key] || 0) + 1;
  }
  return Object.fromEntries(Object.entries(counts).sort((first, second) => second[1] - first[1] || first[0].localeCompare(second[0])));
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function numberFromEnv(name, fallback) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function clean(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function relative(filePath) {
  return path.relative(ROOT_DIR, filePath).replaceAll(path.sep, "/");
}

async function readJson(filePath) {
  return JSON.parse(await fs.readFile(filePath, "utf8"));
}

async function writeJsonIfChanged(filePath, value) {
  const content = `${JSON.stringify(value, null, 2)}\n`;
  let previous = "";
  try {
    previous = await fs.readFile(filePath, "utf8");
  } catch {
    // New report.
  }
  if (previous !== content) await fs.writeFile(filePath, content, "utf8");
}

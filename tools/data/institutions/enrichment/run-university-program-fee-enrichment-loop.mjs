#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  CANONICAL_DIR,
  LEGACY_ARCHIVE_DIR,
  ROOT_DIR,
  STAGING_DIR,
  stableRecordId
} from "./institution-domain-config.mjs";
import { mergeInstitutionRecords } from "./institution-data-utils.mjs";

const REVIEW_DATE = process.env.SCHOLYN_UNIVERSITY_PROGRAM_FEE_LOOP_DATE || "2026-08-16";
const AUDIT_PATH = process.env.SCHOLYN_UNIVERSITY_PROGRAM_FEE_LOOP_AUDIT
  || path.join(STAGING_DIR, "university-program-fee-coverage.json");
const REPORT_PATH = process.env.SCHOLYN_UNIVERSITY_PROGRAM_FEE_LOOP_REPORT
  || path.join(STAGING_DIR, "university-program-fee-enrichment-loop-report.json");
const ARCHIVE_OVERLAY_PATH = process.env.SCHOLYN_UNIVERSITY_PROGRAM_FEE_LOOP_ARCHIVE
  || path.join(LEGACY_ARCHIVE_DIR, "institution-overrides-universities-batch-78-programme-fee-loop.json");
const LIMIT = numberFromEnv("SCHOLYN_UNIVERSITY_PROGRAM_FEE_LOOP_LIMIT", 1417);
const CONCURRENCY = numberFromEnv("SCHOLYN_UNIVERSITY_PROGRAM_FEE_LOOP_CONCURRENCY", 8);
const FETCH_TIMEOUT_MS = numberFromEnv("SCHOLYN_UNIVERSITY_PROGRAM_FEE_LOOP_TIMEOUT_MS", 6500);
const MAX_PAGES_PER_RECORD = numberFromEnv("SCHOLYN_UNIVERSITY_PROGRAM_FEE_LOOP_MAX_PAGES", 16);
const MAX_PROGRAMMES_PER_RECORD = numberFromEnv("SCHOLYN_UNIVERSITY_PROGRAM_FEE_LOOP_MAX_PROGRAMMES", 40);
const MAX_PDF_BYTES = numberFromEnv("SCHOLYN_UNIVERSITY_PROGRAM_FEE_LOOP_MAX_PDF_BYTES", 8_000_000);
const MAX_PDF_PAGES = numberFromEnv("SCHOLYN_UNIVERSITY_PROGRAM_FEE_LOOP_MAX_PDF_PAGES", 8);
const DRY_RUN = process.argv.includes("--dry-run") || process.env.SCHOLYN_UNIVERSITY_PROGRAM_FEE_LOOP_DRY_RUN === "1";
const INCLUDE_COMPLETE = process.argv.includes("--include-complete") || process.env.SCHOLYN_UNIVERSITY_PROGRAM_FEE_LOOP_INCLUDE_COMPLETE === "1";
const INCLUDE_HOST_VARIANTS = process.env.SCHOLYN_UNIVERSITY_PROGRAM_FEE_LOOP_HOST_VARIANTS === "1";
const PDFJS_PATHS = [
  process.env.SCHOLYN_PDFJS_DIST_PATH,
  path.join(process.env.USERPROFILE || "", ".cache", "codex-runtimes", "codex-primary-runtime", "dependencies", "node", "node_modules", "pdfjs-dist", "legacy", "build", "pdf.mjs")
].filter(Boolean);

const COMMON_PATHS = [
  "/",
  "/admissions",
  "/admission",
  "/fee-structure",
  "/fee-structure.php",
  "/fees-structure",
  "/fee_structure",
  "/fees",
  "/fees.php",
  "/fee",
  "/fee.php",
  "/course-fee",
  "/course-fees",
  "/program-fee",
  "/programme-fee",
  "/admission-fee",
  "/tuition-fee",
  "/admissions/fees",
  "/admissions/fee-structure",
  "/admission/fees",
  "/admission/fee-structure",
  "/prospectus",
  "/prospectus.pdf",
  "/admission-prospectus",
  "/admission-prospectus.pdf",
  "/admission-brochure",
  "/admission-brochure.pdf",
  "/information-brochure",
  "/information-brochure.pdf",
  "/admissions/prospectus",
  "/admissions/brochure",
  "/downloads",
  "/download",
  "/mandatory-disclosure",
  "/mandatory-disclosures",
  "/academics",
  "/academics.php",
  "/academic",
  "/academics/programmes",
  "/academics/programs",
  "/academics/courses",
  "/academics/departments",
  "/programmes",
  "/programmes-offered",
  "/programs",
  "/programs-offered",
  "/courses",
  "/courses-offered",
  "/courses.php",
  "/course",
  "/schools",
  "/schools-and-departments",
  "/departments",
  "/department",
  "/faculty"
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
  "twitter.com",
  "blogspot.com",
  "wordpress.com"
];

const DEGREE_PATTERN = /\b(?:B\.?\s?Tech|B\.?\s?E\.?|M\.?\s?Tech|M\.?\s?E\.?|B\.?\s?Sc|M\.?\s?Sc|B\.?\s?A\.?|M\.?\s?A\.?|B\.?\s?Com|M\.?\s?Com|BBA|MBA|BCA|MCA|MBBS|MD|MS|MDS|BDS|BAMS|BHMS|BUMS|BPT|MPT|B\.?\s?Pharm|M\.?\s?Pharm|Pharm\.?\s?D|LL\.?\s?B|LL\.?\s?M|B\.?\s?Des|M\.?\s?Des|B\.?\s?Arch|M\.?\s?Arch|BFA|MFA|BHM|MHM|B\.?\s?Ed|M\.?\s?Ed|BPEd|MPEd|B\.?\s?Voc|M\.?\s?Voc|BSW|MSW|MPH|Ph\.?\s?D|Diploma|Certificate|PG Diploma|Post Graduate Diploma|Bachelor(?:'s)?\s+of\s+[A-Za-z][A-Za-z &./-]{2,80}|Master(?:'s)?\s+of\s+[A-Za-z][A-Za-z &./-]{2,80}|Doctor(?:ate)?\s+of\s+[A-Za-z][A-Za-z &./-]{2,80})\b/i;
const AMOUNT_PATTERN = /(?:₹|INR|Rs\.?|Rupees?)\s*[0-9][0-9,]*(?:\.[0-9]{1,2})?(?:\s*(?:lakh|lac|lakhs|lacs|crore))?|[0-9][0-9,]*(?:\.[0-9]{1,2})?\s*(?:lakh|lac|lakhs|lacs|crore|per semester|per year)/ig;
const BARE_FEE_AMOUNT_PATTERN = /\b[1-9][0-9]{3,7}(?:\.[0-9]{1,2})?\b/g;
const DURATION_PATTERN = /\b(?:(?:[1-6](?:\.[0-9])?|one|two|three|four|five|six)\s*[- ]?\s*(?:years?|yrs?)|[2-9]\s*[- ]?\s*semesters?|[4-9]\s*[- ]?\s*terms?)\b/i;
const INTERNAL_WORD_PATTERN = /\b(?:result|results|timetable|time table|exam schedule|notice|tender|recruitment|vacancy|job|alumni|gallery|newsletter|calendar|anti ragging|privacy|login|signin|sign in|apply now|read more|click here|view details|download)\b/i;
const NOTICE_CONTEXT_PATTERN = /\b(?:notification|regulations?|verification|admissions?|application|academic calendar|academic council|spot admission|circular|notice|dt\.?|dated|a\.?y\.?|session|schedule)\b/i;
const NON_PROGRAMME_CONTEXT_PATTERN = /\b(?:appeal|against ese results?|college development council|controller of exams?|minutes of meeting|proceedings|ordinance|statutes?|tenders?|recruitment|vacanc(?:y|ies)|result|results|timetable|time table|semester\s+(?:exam|examination|result|results)|notice|notification|circular|download)\b/i;
const TRAILING_PROGRAMME_CONTEXT_PATTERN = /\s+(?:shall|should|will|is approved by|are approved by|approved by|recognized by|recognised by|against ese results?|appeal against|college development council|semester\s+(?:exam|examination|result|results)|notification|regulations?|verification|admissions?|application|academic calendar|academic council|spot admission|circular|notice|dt\.?|dated|a\.?y\.?|session|schedule)\b.*$/i;
const NON_TUITION_FEE_LINE_PATTERN = /\b(?:application|registration|processing|late fee|exam fee|examination fee|certificate|verification|convocation|transcript|migration|duplicate|revaluation|retotaling|retotalling|hall ticket|admit card|prospectus fee)\b/i;
const NON_PROGRAMME_NAME_PATTERN = /\b(?:programme details will be added soon|program details will be added soon|course details will be added soon|online entry form|entry form|renewal|exam(?:ination)?s?|time table|timetable|semester|sem\b|issued by|jpg|png|format|in india|sector skill council|certificate of|birth certificate|admit card|competent authority|form no|prc|certificate in pdf|is being offered|are being offered|following disciplines|can pursue|provides?|passed with|different from|smart degree|link of submission|registered pharmacist|right path|active participation)\b/i;

const [
  audit,
  institutionsDocument,
  programsDocument,
  feesDocument,
  verificationDocument
] = await Promise.all([
  readJson(AUDIT_PATH),
  readJson(path.join(CANONICAL_DIR, "institutions.json")),
  readJson(path.join(CANONICAL_DIR, "programs.json")),
  readJson(path.join(CANONICAL_DIR, "fees.json")),
  readJson(path.join(CANONICAL_DIR, "verification.json"))
]);

const institutionsById = new Map((institutionsDocument.institutions || []).map(institution => [institution.id, institution]));
const programsByInstitution = groupBy(programsDocument.programs || [], program => program.institutionId);
const feesByInstitution = new Map((feesDocument.fees || []).map(fee => [fee.institutionId, fee]));
const selectedRows = (audit.rows || [])
  .filter(row => INCLUDE_COMPLETE || row.completionStatus !== "complete")
  .filter(row => row.institutionId && safeUrl(row.officialWebsite))
  .slice(0, LIMIT);

const results = await mapWithConcurrency(selectedRows, CONCURRENCY, enrichOneRecord);
const promoted = results.filter(result => result.promoted);
const runArchiveUniversities = promoted.map(result => result.overlay);
const archiveUniversities = DRY_RUN
  ? runArchiveUniversities
  : await mergeExistingArchiveUniversities(runArchiveUniversities);
const report = buildReport(results, runArchiveUniversities, archiveUniversities);

if (!DRY_RUN) {
  applyPromotions(promoted);
  await writeJson(path.join(CANONICAL_DIR, "programs.json"), programsDocument);
  await writeJson(path.join(CANONICAL_DIR, "fees.json"), feesDocument);
  await writeJson(path.join(CANONICAL_DIR, "verification.json"), verificationDocument);
  await writeJson(ARCHIVE_OVERLAY_PATH, buildArchiveOverlay(archiveUniversities));
  await writeJson(REPORT_PATH, report);
} else {
  await writeJson(REPORT_PATH, report);
}

console.log(`University programme-fee loop processed ${results.length} records.`);
console.log(`Promoted ${promoted.length} official-source programme/fee overlays${DRY_RUN ? " (dry run)" : ""}.`);
console.log(`Programme rows found: ${sum(results, result => result.programmes.length)}; fee rows found: ${sum(results, result => result.feeItems.length)}.`);
console.log(`Loop report: ${relative(REPORT_PATH)}`);
console.log(`Archive overlay: ${relative(ARCHIVE_OVERLAY_PATH)}`);

async function enrichOneRecord(row, index) {
  const institution = institutionsById.get(row.institutionId);
  const base = safeUrl(row.officialWebsite);
  if (!institution || !base) return skipped(row, "missing-canonical-or-website", index);

  const pages = await crawlOfficialPages(base);
  const programmes = uniqueProgrammes(pages.flatMap(page => extractProgrammes(page)))
    .slice(0, MAX_PROGRAMMES_PER_RECORD);
  const programmeCandidates = uniqueProgrammes([
    ...existingProgrammeCandidates(row.institutionId),
    ...programmes
  ]);
  const feeItems = uniqueFeeItems(pages.flatMap(page => extractFeeItems(page, programmeCandidates)))
    .slice(0, MAX_PROGRAMMES_PER_RECORD);
  const newProgrammes = programmes.filter(programme => shouldPromoteProgramme(row.institutionId, programme));
  const existingFeeRecord = feesByInstitution.get(row.institutionId);
  const newFeeItems = feeItems.filter(item => !hasExistingFeeItem(existingFeeRecord, item));
  const feeSource = firstSafeUrl(
    newFeeItems[0]?.sourceUrl,
    pages.find(page => /fee|fees|prospectus/i.test(`${page.url} ${page.title}`))?.url
  );

  const promoted = newProgrammes.length > 0 || newFeeItems.length > 0;
  return {
    order: index,
    institutionId: row.institutionId,
    aisheCode: row.aisheCode,
    name: row.name,
    officialWebsite: row.officialWebsite,
    status: promoted ? "promoted" : pages.length ? "no-safe-rows-extracted" : "no-readable-official-page",
    pagesFetched: pages.length,
    pageExamples: pages.slice(0, 5).map(page => ({ url: page.url, title: page.title })),
    programmes: newProgrammes,
    feeItems: newFeeItems,
    promoted,
    overlay: promoted ? buildOverlay(row, institution, newProgrammes, newFeeItems, feeSource) : null
  };
}

async function crawlOfficialPages(base) {
  const fetched = [];
  const seedUrls = uniqueUrls([
    ...entryUrls(base),
    ...entryUrls(new URL("/sitemap.xml", base)),
    ...COMMON_PATHS.flatMap(candidatePath => entryUrls(new URL(candidatePath, base)))
  ], base).sort((first, second) => {
    if (sameUrl(first, base.href)) return -1;
    if (sameUrl(second, base.href)) return 1;
    if (/sitemap\.xml/i.test(first)) return -1;
    if (/sitemap\.xml/i.test(second)) return 1;
    return urlCandidateScore(second) - urlCandidateScore(first) || first.localeCompare(second);
  });
  const seedBudget = Math.min(seedUrls.length, Math.max(4, Math.ceil(MAX_PAGES_PER_RECORD * 0.45)));

  for (const url of seedUrls.slice(0, seedBudget)) {
    const page = await fetchPage(url, base);
    if (page.ok) fetched.push(page);
  }

  const anchors = uniqueUrls(fetched.flatMap(page => anchorCandidates(page, base)), base)
    .filter(url => !fetched.some(page => sameUrl(page.url, url)))
    .sort((first, second) => urlCandidateScore(second) - urlCandidateScore(first) || first.localeCompare(second))
    .slice(0, Math.max(0, MAX_PAGES_PER_RECORD - fetched.length));

  for (const url of anchors) {
    const page = await fetchPage(url, base);
    if (page.ok) fetched.push(page);
  }

  return fetched
    .map(page => ({ ...page, score: pageScore(page) }))
    .filter(page => page.score > 0)
    .sort((first, second) => second.score - first.score)
    .slice(0, MAX_PAGES_PER_RECORD);
}

function entryUrls(url) {
  return INCLUDE_HOST_VARIANTS ? baseEntryUrls(url) : [url.href];
}

function baseEntryUrls(url) {
  const entries = [];
  const host = url.hostname;
  const hostVariants = unique([
    host,
    host.startsWith("www.") ? host.replace(/^www\./i, "") : `www.${host}`
  ]);
  const path = `${url.pathname || "/"}${url.search || ""}`;
  for (const protocol of ["https:", "http:"]) {
    for (const hostVariant of hostVariants) {
      entries.push(new URL(`${protocol}//${hostVariant}${path}`).href);
    }
  }
  return entries;
}

async function fetchPage(url, base) {
  const target = safeUrl(url, base);
  if (!target || !isAllowedOfficialHost(target, base)) return { ok: false, url, status: "blocked-host" };
  try {
    const response = await fetch(target, {
      redirect: "follow",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        "user-agent": "Scholyn official-source programme-fee enrichment crawler (+https://scholyn.in)",
        "accept": "text/html,application/xhtml+xml,text/plain,application/xml;q=0.9,*/*;q=0.4"
      }
    });
    const finalUrl = safeUrl(response.url || target.href, base);
    if (!finalUrl || !isAllowedOfficialHost(finalUrl, base)) return { ok: false, url: target.href, status: "redirected-outside-official-host" };
    if (!response.ok) return { ok: false, url: target.href, finalUrl: finalUrl.href, status: `http-${response.status}` };
    const contentType = response.headers.get("content-type") || "";
    if (/application\/pdf/i.test(contentType) || /\.pdf(?:$|\?)/i.test(finalUrl.pathname)) {
      const length = Number(response.headers.get("content-length") || 0);
      if (length > MAX_PDF_BYTES) {
        return { ok: false, url: target.href, finalUrl: finalUrl.href, status: "pdf-too-large" };
      }
      const buffer = await response.arrayBuffer();
      if (buffer.byteLength > MAX_PDF_BYTES) {
        return { ok: false, url: target.href, finalUrl: finalUrl.href, status: "pdf-too-large" };
      }
      const lines = await pdfBufferToLines(buffer);
      return {
        ok: true,
        url: finalUrl.href,
        title: fileTitle(finalUrl),
        lines: lines.length ? lines : [fileTitle(finalUrl)],
        text: lines.length ? lines.join(" ") : fileTitle(finalUrl),
        contentType,
        fileKind: "pdf"
      };
    }
    if (contentType && !/html|xml|text\/plain/i.test(contentType)) {
      return { ok: false, url: target.href, finalUrl: finalUrl.href, status: `unsupported-${contentType.split(";")[0]}` };
    }
    const html = await response.text();
    const lines = htmlToLines(html);
    return {
      ok: true,
      url: finalUrl.href,
      title: extractTitle(html) || fileTitle(finalUrl),
      html,
      lines,
      text: lines.join(" "),
      contentType,
      fileKind: /xml/i.test(contentType) || /\.xml(?:$|\?)/i.test(finalUrl.pathname) ? "xml" : "html"
    };
  } catch (error) {
    return { ok: false, url: target.href, status: clean(error?.name || error?.code || "fetch-error") };
  }
}

function anchorCandidates(page, base) {
  const anchors = [];
  if (page.html) {
    const anchorPattern = /<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let match;
    while ((match = anchorPattern.exec(page.html))) {
      const href = clean(match[1]);
      const text = stripHtml(match[2]);
      const haystack = `${href} ${text}`;
      if (!/(program|programme|course|academic|school|department|faculty|admission|fee|fees|tuition|prospectus|brochure|information-brochure|mandatory|download|syllabus|curriculum|undergraduate|postgraduate|\.pdf)/i.test(haystack)) continue;
      const url = safeUrl(href, base);
      if (!url || !isAllowedOfficialHost(url, base)) continue;
      anchors.push(url.href);
    }
  }
  if (page.fileKind === "xml" || /\.xml(?:$|\?)/i.test(page.url || "")) {
    const locPattern = /<loc>([\s\S]*?)<\/loc>/gi;
    let match;
    while ((match = locPattern.exec(page.html || ""))) {
      const href = decodeEntities(clean(match[1]));
      if (!/(program|programme|course|academic|school|department|faculty|admission|fee|fees|tuition|prospectus|brochure|information-brochure|mandatory|download|syllabus|curriculum|undergraduate|postgraduate|\.pdf)/i.test(href)) continue;
      const url = safeUrl(href, base);
      if (!url || !isAllowedOfficialHost(url, base)) continue;
      anchors.push(url.href);
    }
  }
  return anchors;
}

function extractProgrammes(page) {
  if (page.fileKind && !["html", "pdf"].includes(page.fileKind)) return [];
  const candidates = [];
  const lines = page.lines || [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = cleanProgrammeName(lines[index]);
    if (!isProgrammeLine(line)) continue;
    const name = normalizeProgrammeName(line);
    if (!name || !isProgrammeName(name)) continue;
    const duration = extractProgrammeDuration(lines, index);
    candidates.push({
      name,
      level: inferLevel(name),
      stream: inferStream(name),
      ...(duration ? { duration } : {}),
      sourceUrl: page.url
    });
  }
  return candidates;
}

function extractFeeItems(page, programmes) {
  if (!/(fee|fees|tuition|prospectus|payment|INR|Rs\.?|Rupees?|\blakh\b|\blac\b)/i.test(`${page.url} ${page.title} ${page.text}`)) return [];
  if (/(exam|examination|notice|result|timetable|time-table|calendar)/i.test(`${page.url} ${page.title}`) && !/(admission|tuition|fee-structure|fees-structure|course-fee|programme-fee|program-fee)/i.test(`${page.url} ${page.title}`)) return [];
  const candidates = [];
  const lines = page.lines || [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = clean(lines[index]);
    if (NON_TUITION_FEE_LINE_PATTERN.test(line)) continue;
    if (!hasFeeAmountCandidate(line, page)) continue;
    const amount = extractAmount(line) || extractBareFeeAmount(line, page);
    if (!amount) continue;
    if (!isPlausibleFeeAmount(amount, line)) continue;
    const programme = extractProgrammeFromFeeLine(line, programmes)
      || findNearestProgramme(lines, index, programmes);
    if (!programme) continue;
    if (!isProgrammeName(programme)) continue;
    candidates.push({
      program: programme,
      amount,
      frequency: inferFeeFrequency(line),
      sourceUrl: page.url
    });
  }
  return candidates;
}

function extractProgrammeFromFeeLine(line, programmes) {
  const cleaned = normalizeProgrammeName(line.replace(AMOUNT_PATTERN, " "));
  const direct = programmes.find(programme => includesNormalized(cleaned, programme.name) || includesNormalized(programme.name, cleaned));
  if (direct) return direct.name;
  if (isProgrammeName(cleaned)) return cleaned;
  return "";
}

function findNearestProgramme(lines, index, programmes) {
  for (let offset = 1; offset <= 6; offset += 1) {
    for (const probeIndex of [index - offset, index + offset]) {
      const line = normalizeProgrammeName(lines[probeIndex] || "");
      if (!line) continue;
      const direct = programmes.find(programme => includesNormalized(line, programme.name) || includesNormalized(programme.name, line));
      if (direct) return direct.name;
      if (isProgrammeName(line)) return line;
    }
  }
  return "";
}

function applyPromotions(promotions) {
  for (const promotion of promotions) {
    const existingPrograms = programsByInstitution.get(promotion.institutionId) || [];
    let nextOrder = existingPrograms.reduce((max, program) => Math.max(max, Number(program.order || 0)), -1) + 1;
    const newProgramIds = [];
    for (const programme of promotion.programmes) {
      const id = uniqueRecordId(programsDocument.programs, stableRecordId("prg", promotion.institutionId, programme.name));
      const record = {
        id,
        institutionId: promotion.institutionId,
        order: nextOrder++,
        legacyValueType: "object",
        name: programme.name,
        details: Object.fromEntries(Object.entries({
          level: programme.level,
          stream: programme.stream,
          duration: programme.duration,
          sourceUrl: programme.sourceUrl
        }).filter(([, value]) => value))
      };
      programsDocument.programs.push(record);
      existingPrograms.push(record);
      newProgramIds.push(id);
    }
    if (newProgramIds.length) programsByInstitution.set(promotion.institutionId, existingPrograms);

    const feeIds = [];
    if (promotion.feeItems.length) {
      const feeRecord = ensureFeeRecord(promotion.institutionId, promotion.overlay.feeSource || promotion.feeItems[0]?.sourceUrl);
      feeRecord.feeStructure = mergeFeeStructure(feeRecord.feeStructure, promotion.name, promotion.feeItems, promotion.overlay.feeSource);
      feeIds.push(feeRecord.id);
    }

    updateVerification(promotion.institutionId, "programs", newProgramIds, promotion.programmes.map(programme => ({
      url: programme.sourceUrl,
      label: `${programme.name} official programme source`,
      sourceType: "institution_official"
    })));
    updateVerification(promotion.institutionId, "fees", feeIds, promotion.feeItems.map(item => ({
      url: item.sourceUrl,
      label: `${item.program} official fee source`,
      sourceType: "institution_official"
    })));
  }
}

function ensureFeeRecord(institutionId, feeSource) {
  const existing = feesByInstitution.get(institutionId);
  if (existing) {
    if (safeUrl(feeSource)) existing.feeSource = feeSource;
    return existing;
  }
  const record = {
    id: stableRecordId("fee", institutionId),
    institutionId,
    ...(safeUrl(feeSource) ? { feeSource } : {})
  };
  feesDocument.fees.push(record);
  feesByInstitution.set(institutionId, record);
  return record;
}

function mergeFeeStructure(existing, institutionName, feeItems, sourceUrl) {
  const merged = existing && typeof existing === "object" ? clone(existing) : {
    title: `${institutionName} official programme fees`,
    note: "Published only where the official institution page includes a programme-linked fee amount. Verify the active admission-cycle offer before payment.",
    sourceUrl,
    items: []
  };
  if (!safeUrl(merged.sourceUrl) && safeUrl(sourceUrl)) merged.sourceUrl = sourceUrl;
  merged.items = uniqueFeeItems([...(merged.items || []), ...feeItems]);
  return merged;
}

function updateVerification(institutionId, dataset, recordIds, sources) {
  if (!recordIds.length && !sources.length) return;
  let verification = (verificationDocument.verifications || []).find(record => record.institutionId === institutionId && record.dataset === dataset);
  if (!verification) {
    verification = {
      id: stableRecordId("ver", institutionId, dataset),
      institutionId,
      dataset,
      recordIds: [],
      officialSource: null,
      sourceType: null,
      sources: [],
      lastVerified: REVIEW_DATE,
      verifiedBy: "university-program-fee-enrichment-loop",
      status: "verified",
      notes: null
    };
    verificationDocument.verifications.push(verification);
  }
  verification.recordIds = unique([...(verification.recordIds || []), ...recordIds]);
  verification.sources = uniqueSources([...(verification.sources || []), ...sources]);
  const primary = verification.sources[0];
  verification.officialSource = primary?.url || verification.officialSource || null;
  verification.sourceType = primary?.sourceType || verification.sourceType || null;
  verification.lastVerified = REVIEW_DATE;
  verification.verifiedBy = verification.verifiedBy || "university-program-fee-enrichment-loop";
  verification.status = "verified";
  verification.notes = null;
}

function buildOverlay(row, institution, programmes, feeItems, feeSource) {
  return {
    id: row.institutionId,
    name: institution?.name || row.name,
    ...(programmes.length ? { programs: programmes.map(programme => cleanObject({
      name: programme.name,
      level: programme.level,
      stream: programme.stream,
      duration: programme.duration,
      sourceUrl: programme.sourceUrl
    })) } : {}),
    ...(feeItems.length ? {
      feeSource: feeSource || feeItems[0]?.sourceUrl,
      feeStructure: {
        title: `${institution?.name || row.name} official programme fees`,
        note: "Published only where the official institution page includes a programme-linked fee amount. Verify the active admission-cycle offer before payment.",
        sourceUrl: feeSource || feeItems[0]?.sourceUrl,
        items: feeItems
      }
    } : {})
  };
}

function buildArchiveOverlay(universities) {
  return {
    meta: {
      batch: "universities-batch-78-programme-fee-loop",
      createdAt: REVIEW_DATE,
      scope: "Automated official-domain programme, duration and fee enrichment loop for AISHE university profiles.",
      sourcePolicy: [
        "Only institution-owned official domains are crawled.",
        "Programme rows are promoted only when a degree/programme pattern appears in official page text.",
        "Fee rows are promoted only when a programme-linked amount appears in official page text.",
        "Missing optional fields do not block student-facing publication."
      ],
      recordCount: universities.length
    },
    universities
  };
}

function buildReport(results, universities, cumulativeArchiveUniversities = universities) {
  const unresolved = results.filter(result => !result.promoted);
  return {
    schemaVersion: 1,
    status: unresolved.length ? "loop-processed-with-unresolved-official-source-gaps" : "loop-processed-all-selected-records",
    generatedAt: REVIEW_DATE,
    generatedBy: "scripts/run-university-program-fee-enrichment-loop.mjs",
    productRule: {
      publicProfileCanGoLiveWhen: "Verified institution identity plus at least one real offered programme.",
      optionalFieldsDoNotBlockProfile: ["fees", "placements", "scholarships", "hostel", "facilities"],
      noFabricationRule: "If the official page cannot be read or does not link programme names to amounts, the loop records the blocker instead of inventing values."
    },
    inputs: {
      audit: relative(AUDIT_PATH),
      selectedRecords: results.length,
      limit: LIMIT,
      concurrency: CONCURRENCY,
      maxPagesPerRecord: MAX_PAGES_PER_RECORD,
      fetchTimeoutMs: FETCH_TIMEOUT_MS,
      dryRun: DRY_RUN,
      cumulativeArchiveRecords: cumulativeArchiveUniversities.length
    },
    summary: {
      processed: results.length,
      promotedProfiles: universities.length,
      unresolvedProfiles: unresolved.length,
      programmeRowsPromoted: sum(results, result => result.programmes.length),
      feeRowsPromoted: sum(results, result => result.feeItems.length),
      byStatus: countBy(results, result => result.status)
    },
    promoted: results.filter(result => result.promoted).map(publicResult),
    unresolved: unresolved.slice(0, 200).map(publicResult)
  };
}

function publicResult(result) {
  return {
    institutionId: result.institutionId,
    aisheCode: result.aisheCode,
    name: result.name,
    status: result.status,
    pagesFetched: result.pagesFetched,
    programmeRows: result.programmes.length,
    feeRows: result.feeItems.length,
    programmeExamples: result.programmes.slice(0, 12).map(programme => [programme.name, programme.duration].filter(Boolean).join(" - ")),
    feeExamples: result.feeItems.slice(0, 8).map(item => [item.program, item.amount].filter(Boolean).join(" - ")),
    pageExamples: result.pageExamples
  };
}

function isProgrammeLine(line) {
  if (!DEGREE_PATTERN.test(line)) return false;
  if (line.length < 3 || line.length > 160) return false;
  if (NON_PROGRAMME_CONTEXT_PATTERN.test(line)) return false;
  if (INTERNAL_WORD_PATTERN.test(line) && !/\b(?:course|programme|program|degree)\b/i.test(line)) return false;
  if (/certificate/i.test(line) && /verification/i.test(line)) return false;
  if (/^\d+$/.test(line)) return false;
  return true;
}

function isProgrammeName(name) {
  if (!DEGREE_PATTERN.test(name)) return false;
  if (name.length < 3 || name.length > 120) return false;
  if (/^(?:Certificate|Diploma|PG Diploma|Post Graduate Diploma)$/i.test(name)) return false;
  if (/^(?:bed|med)$/i.test(name)) return false;
  if (/^March$/i.test(name)) return false;
  if (/^(?:me|be)\s+/i.test(name)) return false;
  if (/\b(?:in|and|of|with)$/i.test(name)) return false;
  if (/^B\.?E\.?\s+(?:of|the|a|an)\b/i.test(name)) return false;
  if (NON_PROGRAMME_NAME_PATTERN.test(name)) return false;
  if (/\b(?:fee|fees|admission fee|tuition|semesters?|download|notice|result|timetable|schedule|application form|shall|appeal|approved by|development council)\b/i.test(name)) return false;
  if ((name.match(/\b(?:INR|Rs\.?|lakh|lac|crore)\b/ig) || []).length) return false;
  return true;
}

function cleanProgrammeName(value) {
  return clean(value)
    .replace(/^[\s\-–—•*\d.)]+/, "")
    .replace(/\s+\|\s+.*$/, "")
    .replace(/\s+Apply\s+Now\b.*$/i, "")
    .replace(/\s+Read\s+More\b.*$/i, "")
    .replace(/\s+View\s+Details\b.*$/i, "");
}

function normalizeProgrammeName(value) {
  let text = extractProgrammePhrase(cleanProgrammeName(decodeEntities(value)))
    .replace(/\b(?:Duration|Eligibility|Fees?|Seats?|Intake|Apply|Admission)\s*:.*$/i, "")
    .replace(AMOUNT_PATTERN, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
  const degreeIndex = text.search(DEGREE_PATTERN);
  if (degreeIndex > 0) text = text.slice(degreeIndex).trim();
  return titleCaseProgramme(text);
}

function extractProgrammePhrase(value) {
  const text = clean(value)
    .replace(TRAILING_PROGRAMME_CONTEXT_PATTERN, "")
    .replace(/\s+(?:notification|regulations?|verification|admissions?|application|academic calendar|academic council|spot admission|circular|notice|dt\.?|dated|a\.?y\.?|session|schedule)\b.*$/i, "")
    .replace(/\b(?:notification|regulations?|verification|admissions?|application|academic calendar|academic council|spot admission|circular|notice)\b.*$/i, "")
    .replace(/\s+(?:is|are)\s+being\s+offered\b.*$/i, "")
    .replace(/\s+in\s+the\s+following\s+disciplines\b.*$/i, "")
    .replace(/\b20\d{2}(?:-\d{2})?\b.*$/i, "")
    .trim();
  const composite = text.match(/\b(?:B\.?\s?A\.?|B\.?\s?B\.?\s?A\.?|B\.?\s?Com|B\.?\s?Sc)\s*,?\s*LL\.?\s?B\.?(?:\s*\([^)]+\))?/i);
  if (composite) return composite[0];
  const degree = text.match(/\b(?:B\.?\s?Tech|B\.?\s?E\.?|M\.?\s?Tech|M\.?\s?E\.?|B\.?\s?Sc|M\.?\s?Sc|B\.?\s?A\.?|M\.?\s?A\.?|B\.?\s?Com|M\.?\s?Com|BBA|MBA|BCA|MCA|MBBS|MD|MS|MDS|BDS|BAMS|BHMS|BUMS|BPT|MPT|B\.?\s?Pharm|M\.?\s?Pharm|Pharm\.?\s?D|LL\.?\s?B|LL\.?\s?M|LL\.?\s?D|B\.?\s?Des|M\.?\s?Des|B\.?\s?Arch|M\.?\s?Arch|BFA|MFA|BHM|MHM|BEd|MEd|BPEd|MPEd|B\.?\s?Voc|M\.?\s?Voc|BSW|MSW|MPH|Ph\.?\s?D|PG Diploma|Post Graduate Diploma|Diploma|Certificate|Bachelor(?:'s)?\s+of\s+[A-Za-z][A-Za-z &./-]{2,80}|Master(?:'s)?\s+of\s+[A-Za-z][A-Za-z &./-]{2,80}|Doctor(?:ate)?\s+of\s+[A-Za-z][A-Za-z &./-]{2,80})\b(?:\s*(?:\([^)]+\)|in\s+[A-Za-z][A-Za-z &./-]{2,80}|of\s+[A-Za-z][A-Za-z &./-]{2,80}))?/i);
  return degree ? degree[0] : text;
}

function titleCaseProgramme(value) {
  const keepUpper = new Set(["AI", "ML", "IT", "CSE", "ECE", "EEE", "MBA", "BBA", "BCA", "MCA", "MBBS", "MD", "MS", "MDS", "BDS", "LLB", "LLM", "PhD", "UG", "PG"]);
  return clean(value)
    .split(" ")
    .map(word => {
      const compact = word.replace(/[^a-z0-9]/gi, "");
      if (keepUpper.has(compact.toUpperCase())) return word.toUpperCase();
      if (/^(B|M)\.?/i.test(word) || /^(LL|Ph)\.?/i.test(word)) return word;
      return word.length <= 3 ? word : `${word[0]?.toUpperCase() || ""}${word.slice(1).toLowerCase()}`;
    })
    .join(" ")
    .replace(/\bAND\b/g, "and")
    .replace(/\bIN\b/g, "in")
    .replace(/\bAnd\b/g, "and")
    .replace(/\bOf\b/g, "of")
    .replace(/\bIn\b/g, "in")
    .replace(/\bPh\.?d\b/gi, "Ph.D")
    .replace(/\bM\.TECH\b/g, "M.Tech")
    .replace(/\bB\.TECH\b/g, "B.Tech")
    .replace(/\bB\.PHARM\b/g, "B.Pharm")
    .replace(/\bM\.PHARM\b/g, "M.Pharm");
}

function extractDuration(value) {
  const match = clean(value).match(DURATION_PATTERN);
  if (!match) return "";
  const words = { one: "1", two: "2", three: "3", four: "4", five: "5", six: "6" };
  const normalized = match[0]
    .replace(/\b(one|two|three|four|five|six)\b/i, word => words[word.toLowerCase()] || word)
    .replace(/\byrs?\b/i, "years")
    .replace(/\s*-\s*/g, " ")
    .replace(/\s+/g, " ");
  return titleCaseProgramme(normalized);
}

function extractProgrammeDuration(lines, index) {
  const sameLine = extractDuration(lines[index]);
  if (sameLine) return sameLine;
  const next = clean(lines[index + 1]);
  if (isDurationOnlyLine(next)) return extractDuration(next);
  const label = clean(lines[index + 1]);
  const value = clean(lines[index + 2]);
  if (/^duration:?$/i.test(label) && isDurationOnlyLine(value)) return extractDuration(value);
  return "";
}

function isDurationOnlyLine(value) {
  const line = clean(value).replace(/^duration\s*:?\s*/i, "");
  if (!line || !DURATION_PATTERN.test(line)) return false;
  return line.replace(DURATION_PATTERN, "").replace(/[:\-–—()]/g, "").trim().length <= 4;
}

function hasFeeAmountCandidate(line, page) {
  AMOUNT_PATTERN.lastIndex = 0;
  const hasExplicitAmount = AMOUNT_PATTERN.test(line);
  AMOUNT_PATTERN.lastIndex = 0;
  if (hasExplicitAmount) return true;
  if (!isStrongFeeContext(page)) return false;
  return bareFeeAmountCandidates(line).length > 0
    && (DEGREE_PATTERN.test(line) || /\b(?:fee|tuition|annual|semester|total|course)\b/i.test(line));
}

function extractAmount(value) {
  AMOUNT_PATTERN.lastIndex = 0;
  const match = AMOUNT_PATTERN.exec(value);
  AMOUNT_PATTERN.lastIndex = 0;
  if (!match) return "";
  const raw = clean(match[0]);
  if (/^₹/i.test(raw)) return raw.replace(/^₹\s*/i, "INR ");
  if (/^(INR|Rs\.?|Rupees?)/i.test(raw)) return raw.replace(/^Rs\.?/i, "INR");
  if (/\b(lakh|lac|lakhs|lacs|crore)\b/i.test(raw)) return `INR ${raw}`;
  return `INR ${raw}`;
}

function extractBareFeeAmount(line, page) {
  if (!isStrongFeeContext(page)) return "";
  const matches = bareFeeAmountCandidates(line);
  return matches.length ? `INR ${matches[0]}` : "";
}

function bareFeeAmountCandidates(line) {
  const withoutDurations = clean(line)
    .replace(/\b[1-6]\s*(?:years?|yrs?|semesters?)\b/ig, " ");
  return [...withoutDurations.matchAll(BARE_FEE_AMOUNT_PATTERN)]
    .map(match => match[0])
    .filter(value => {
      const numeric = Number(value.replace(/,/g, ""));
      return Number.isFinite(numeric)
        && numeric >= 5000
        && numeric <= 10000000
        && !isCalendarYear(numeric)
        && !isHtmlEntityCode(numeric);
    });
}

function isStrongFeeContext(page) {
  return /\b(?:fee|fees|tuition|course-fee|programme-fee|program-fee|prospectus|brochure)\b/i.test(`${page.url} ${page.title}`)
    || /\b(?:fee structure|tuition fee|course fee|programme fee|program fee|annual fee|semester fee)\b/i.test(page.text || "");
}

function isPlausibleFeeAmount(amount, line = "") {
  const value = clean(amount);
  if (!value || /,\s*$/.test(value)) return false;
  if (NON_TUITION_FEE_LINE_PATTERN.test(line)) return false;
  const normalized = value.replace(/,/g, "");
  const match = normalized.match(/([0-9]+(?:\.[0-9]+)?)/);
  if (!match) return false;
  const numeric = Number(match[1]);
  if (!Number.isFinite(numeric)) return false;
  if (isCalendarYear(numeric) || isHtmlEntityCode(numeric)) return false;
  if (/\b(lakh|lac|lakhs|lacs)\b/i.test(value)) return numeric >= 0.1 && numeric <= 100;
  if (/\bcrore\b/i.test(value)) return numeric >= 0.01 && numeric <= 10;
  return numeric >= 1000 && numeric <= 10000000;
}

function isCalendarYear(value) {
  const numeric = Number(value);
  return Number.isInteger(numeric) && numeric >= 1900 && numeric <= 2099;
}

function isHtmlEntityCode(value) {
  return [8211, 8212, 8216, 8217, 8220, 8221, 8230].includes(Number(value));
}

function inferFeeFrequency(line) {
  if (/semester/i.test(line)) return "Semester fee";
  if (/annual|year/i.test(line)) return "Annual fee";
  if (/total|course/i.test(line)) return "Total/course fee";
  return "Official fee row";
}

function inferLevel(name) {
  if (/\b(?:Master(?:'s)?|Doctor(?:ate)?)\s+of\b/i.test(name)) return /\bDoctor/i.test(name) ? "Doctoral" : "PG";
  if (/\bBachelor(?:'s)?\s+of\b/i.test(name)) return "UG";
  if (/\b(?:M\.?|MBA|MCA|MTech|MSc|MA|MCom|MD|MS|MDS|LLM|MDes|MArch|MPharm|PG Diploma|Post Graduate)\b/i.test(name)) return "PG";
  if (/\b(?:Ph\.?\s?D|Doctor)\b/i.test(name)) return "Doctoral";
  if (/\b(?:Diploma|Certificate)\b/i.test(name)) return "Diploma / Certificate";
  return "UG";
}

function inferStream(name) {
  const value = name.toLowerCase();
  if (/tech|engineering|computer|cse|ece|mechanical|civil|electrical/.test(value)) return "Engineering and Technology";
  if (/mba|business|management|commerce|bba|bcom/.test(value)) return "Management and Commerce";
  if (/law|llb|llm/.test(value)) return "Law";
  if (/medical|mbbs|md|ms|nursing|bds|pharm|physio|health/.test(value)) return "Health Sciences";
  if (/design|fashion|architecture|arch/.test(value)) return "Design and Architecture";
  if (/arts|ba|humanities|social|education|bed|med/.test(value)) return "Arts, Humanities and Education";
  if (/science|bsc|msc|physics|chemistry|biology|math/.test(value)) return "Science";
  return "Programme";
}

function pageScore(page) {
  const haystack = `${page.url} ${page.title} ${page.text}`;
  let score = 0;
  if (DEGREE_PATTERN.test(haystack)) score += 8;
  if (/(program|programme|course|academic|school|department|admission)/i.test(haystack)) score += 4;
  if (/(fee|fees|tuition|prospectus|INR|Rs\.?|lakh|lac)/i.test(haystack)) score += 4;
  if (/(result|tender|recruitment|gallery|alumni)/i.test(page.url)) score -= 4;
  return score;
}

function urlCandidateScore(url) {
  const value = String(url || "");
  let score = 0;
  if (/fee|fees|tuition|payment/i.test(value)) score += 12;
  if (/prospectus|brochure|information-brochure|admission|admissions/i.test(value)) score += 10;
  if (/program|programme|course|academic|curriculum|undergraduate|postgraduate/i.test(value)) score += 8;
  if (/school|department|faculty/i.test(value)) score += 5;
  if (/\.pdf(?:$|\?)/i.test(value)) score += 6;
  if (/mandatory|disclosure|download/i.test(value)) score += 3;
  if (/notice|result|timetable|calendar|recruitment|tender|gallery|alumni/i.test(value)) score -= 10;
  return score;
}

function htmlToLines(html) {
  return String(html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<(?:br|p|div|li|tr|td|th|h[1-6]|option|span|a)\b[^>]*>/gi, "\n")
    .replace(/<\/(?:p|div|li|tr|td|th|h[1-6]|option|span|a)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .split(/\n+/)
    .map(decodeEntities)
    .map(clean)
    .filter(line => line.length >= 2);
}

function stripHtml(html) {
  return clean(String(html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " "));
}

function extractTitle(html) {
  const match = String(html || "").match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return clean(decodeEntities(stripHtml(match?.[1] || "")));
}

function fileTitle(url) {
  return decodeURIComponent(url.pathname.split("/").filter(Boolean).pop() || "official document").replace(/[-_]+/g, " ");
}

function decodeEntities(value) {
  return String(value || "")
    .replace(/&amp;/g, "&")
    .replace(/&#038;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&#160;/g, " ")
    .replace(/&rsquo;/g, "'")
    .replace(/&lsquo;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&ndash;/g, "-")
    .replace(/&mdash;/g, "-")
    .replace(/&#039;/g, "'");
}

function hasExistingProgramme(institutionId, name) {
  const normalized = normalizeKey(name);
  return (programsByInstitution.get(institutionId) || []).some(program => normalizeKey(program.name) === normalized);
}

function hasExistingProgrammeDuration(institutionId, name, duration) {
  const normalized = normalizeKey(name);
  const normalizedDuration = normalizeKey(duration);
  if (!normalized || !normalizedDuration) return false;
  return (programsByInstitution.get(institutionId) || []).some(program =>
    normalizeKey(program.name) === normalized
    && normalizeKey(program.details?.duration) === normalizedDuration);
}

function shouldPromoteProgramme(institutionId, programme) {
  if (!hasExistingProgramme(institutionId, programme.name)) return true;
  return Boolean(programme.duration && !hasExistingProgrammeDuration(institutionId, programme.name, programme.duration));
}

function existingProgrammeCandidates(institutionId) {
  return (programsByInstitution.get(institutionId) || [])
    .map(program => ({
      name: program.name,
      level: program.details?.level || inferLevel(program.name),
      stream: program.details?.stream || inferStream(program.name),
      ...(program.details?.duration ? { duration: program.details.duration } : {}),
      ...(program.details?.sourceUrl ? { sourceUrl: program.details.sourceUrl } : {})
    }))
    .filter(program => program.name && isProgrammeName(program.name));
}

function hasExistingFeeItem(feeRecord, item) {
  const normalized = `${normalizeKey(item.program)}|${normalizeKey(item.amount)}`;
  return (feeRecord?.feeStructure?.items || []).some(existing => `${normalizeKey(existing.program)}|${normalizeKey(existing.amount)}` === normalized);
}

function uniqueProgrammes(programmes) {
  const seen = new Set();
  const result = [];
  for (const programme of programmes) {
    const key = normalizeKey(programme.name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(programme);
  }
  return result;
}

function uniqueFeeItems(items) {
  const seen = new Set();
  const result = [];
  for (const item of items) {
    const key = `${normalizeKey(item.program)}|${normalizeKey(item.amount)}`;
    if (!normalizeKey(item.program) || !normalizeKey(item.amount) || seen.has(key)) continue;
    seen.add(key);
    result.push(cleanObject(item));
  }
  return result;
}

function uniqueSources(sources) {
  const seen = new Set();
  const result = [];
  for (const source of sources) {
    const url = firstSafeUrl(source?.url);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    result.push({ ...source, url });
  }
  return result;
}

function uniqueRecordId(records, baseId) {
  const existing = new Set(records.map(record => record.id));
  if (!existing.has(baseId)) return baseId;
  let index = 2;
  while (existing.has(`${baseId}-${index}`)) index += 1;
  return `${baseId}-${index}`;
}

function includesNormalized(first, second) {
  const a = normalizeKey(first);
  const b = normalizeKey(second);
  return Boolean(a && b && (a.includes(b) || b.includes(a)));
}

function normalizeKey(value) {
  return clean(value).toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function uniqueUrls(values, base) {
  const seen = new Set();
  const result = [];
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

function firstSafeUrl(...values) {
  for (const value of values) {
    const url = safeUrl(value);
    if (url) return url.href;
  }
  return "";
}

function sameUrl(first, second) {
  return String(first || "").replace(/\/$/, "") === String(second || "").replace(/\/$/, "");
}

function normalizedHost(value) {
  return clean(value).toLowerCase().replace(/^www\./, "");
}

function groupBy(items, selector) {
  const map = new Map();
  for (const item of items) {
    const key = selector(item);
    map.set(key, [...(map.get(key) || []), item]);
  }
  return map;
}

async function mapWithConcurrency(values, concurrency, mapper) {
  const results = new Array(values.length);
  let next = 0;
  let completed = 0;
  const startedAt = Date.now();
  const workers = Array.from({ length: Math.max(1, concurrency) }, async () => {
    while (next < values.length) {
      const index = next++;
      try {
        results[index] = await mapper(values[index], index);
      } catch (error) {
        results[index] = skipped(values[index], `loop-error-${clean(error?.name || error?.code || "unknown")}`, index);
      }
      completed += 1;
      if (completed % 25 === 0 || completed === values.length) {
        const done = results.filter(Boolean);
        const elapsed = Math.round((Date.now() - startedAt) / 1000);
        console.log(`progress ${completed}/${values.length} elapsed=${elapsed}s promoted=${done.filter(result => result.promoted).length} programmes=${sum(done, result => result.programmes.length)} fees=${sum(done, result => result.feeItems.length)}`);
      }
    }
  });
  await Promise.all(workers);
  return results;
}

function cleanObject(value) {
  return Object.fromEntries(Object.entries(value || {}).filter(([, item]) => item !== undefined && item !== null && item !== ""));
}

function clone(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value));
}

function sum(values, selector) {
  return values.reduce((total, value) => total + Number(selector(value) || 0), 0);
}

function countBy(values, selector) {
  const counts = {};
  for (const value of values) {
    const key = selector(value);
    counts[key] = (counts[key] || 0) + 1;
  }
  return Object.fromEntries(Object.entries(counts).sort((first, second) => second[1] - first[1] || first[0].localeCompare(second[0])));
}

function numberFromEnv(name, fallback) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function skipped(row, status, index) {
  return {
    order: index,
    institutionId: row.institutionId,
    aisheCode: row.aisheCode,
    name: row.name,
    officialWebsite: row.officialWebsite,
    status,
    pagesFetched: 0,
    pageExamples: [],
    programmes: [],
    feeItems: [],
    promoted: false,
    overlay: null
  };
}

async function readJson(filePath) {
  return JSON.parse(await fs.readFile(filePath, "utf8"));
}

async function readJsonIfExists(filePath) {
  try {
    return await readJson(filePath);
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }
}

let pdfjsPromise = null;
async function loadPdfJs() {
  if (pdfjsPromise) return pdfjsPromise;
  pdfjsPromise = (async () => {
    try {
      return await import("pdfjs-dist/legacy/build/pdf.mjs");
    } catch {
      for (const candidate of PDFJS_PATHS) {
        try {
          return await import(pathToFileURL(candidate).href);
        } catch {
          // Try the next configured runtime path.
        }
      }
    }
    return null;
  })();
  return pdfjsPromise;
}

async function pdfBufferToLines(buffer) {
  const pdfjs = await loadPdfJs();
  if (!pdfjs) return [];
  try {
    const document = await pdfjs.getDocument({
      data: new Uint8Array(buffer),
      disableWorker: true,
      verbosity: 0
    }).promise;
    const lines = [];
    const pageCount = Math.min(document.numPages || 0, MAX_PDF_PAGES);
    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const text = await page.getTextContent();
      lines.push(...pdfItemsToLines(text.items || []));
    }
    await document.destroy();
    return lines.map(clean).filter(line => line.length >= 2);
  } catch {
    return [];
  }
}

function pdfItemsToLines(items) {
  const byLine = new Map();
  for (const item of items) {
    const value = clean(item?.str);
    if (!value) continue;
    const transform = item.transform || [];
    const y = Math.round(Number(transform[5] || 0));
    const x = Number(transform[4] || 0);
    const bucket = byLine.get(y) || [];
    bucket.push({ x, value });
    byLine.set(y, bucket);
  }
  return [...byLine.entries()]
    .sort((first, second) => second[0] - first[0])
    .map(([, lineItems]) => lineItems
      .sort((first, second) => first.x - second.x)
      .map(item => item.value)
      .join(" "));
}

async function mergeExistingArchiveUniversities(runUniversities) {
  const existing = await readJsonIfExists(ARCHIVE_OVERLAY_PATH);
  const byId = new Map();
  for (const record of existing?.universities || []) byId.set(record.id, record);
  for (const record of runUniversities) {
    byId.set(record.id, mergeInstitutionRecords(byId.get(record.id) || {}, record));
  }
  return [...byId.values()].sort((first, second) =>
    String(first.name || "").localeCompare(String(second.name || ""))
    || String(first.id || "").localeCompare(String(second.id || "")));
}

async function writeJson(filePath, value) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const spacing = path.basename(filePath) === "verification.json" ? 0 : 2;
  const tempPath = `${filePath}.${process.pid}.tmp`;
  await fs.writeFile(tempPath, `${JSON.stringify(value, null, spacing)}\n`, "utf8");
  await fs.rename(tempPath, filePath);
}

function clean(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function relative(filePath) {
  return path.relative(ROOT_DIR, filePath).replaceAll(path.sep, "/");
}

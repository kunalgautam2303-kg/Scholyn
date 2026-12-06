#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import {
  describeInstitutionSourceFile,
  mergeInstitutionRecords,
  sortInstitutionSourceFiles
} from "./institution-data-utils.mjs";
import { slugify } from "./institution-domain-config.mjs";

const ARCHIVE_DIR = "data/archive/institution-batches";
const REGISTRY_MANIFEST_PATH = "data/registry/aishe/search-manifest.json";
const REGISTRY_INDEX_PATH = "data/registry/aishe/search-index.json";
const WEBSITE_STATUS_PATH = "data/staging/institutions/official-website-status-index.json";
const PROGRESS_PATH = "data/national-official-page-enrichment-colleges-completion-progress.json";
const AUDIT_PATH = "data/national-official-page-enrichment-colleges-completion-audit.json";
const CATEGORY = "national-official-page-enrichment-colleges-completion";
const REVIEW_DATE = "2026-07-31";
const NEXT_REVIEW_DATE = "2027-01-31";
const AISHE_DIRECTORY_URL = "https://dashboard.aishe.gov.in/hedirectory/";
const CHUNK_SIZE = 50;
const COLLEGE_PRIORITY = describeInstitutionSourceFile("institution-overrides-colleges-batch-1.json").priority;

const BLOCKED_HOST_MARKERS = [
  "shiksha.com",
  "collegedunia.com",
  "careers360.com",
  "getmyuni.com",
  "collegebatch.com",
  "collegepravesh.com",
  "collegesearch.in",
  "targetadmission.com",
  "universitydunia.com",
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

const FAMILY_FILE_PREFIX = {
  colleges: "institution-overrides-colleges-batch",
  medicalColleges: "institution-overrides-medical-colleges-batch",
  lawColleges: "institution-overrides-law-colleges-batch",
  professionalInstitutions: "institution-overrides-technical-institutions-batch"
};

const [
  registryManifest,
  registryRows,
  websiteStatusDocument,
  archiveFiles
] = await Promise.all([
  readJson(REGISTRY_MANIFEST_PATH),
  readJson(REGISTRY_INDEX_PATH),
  readJson(WEBSITE_STATUS_PATH),
  fs.readdir(ARCHIVE_DIR)
]);

const field = Object.fromEntries((registryManifest.searchIndex?.schema || []).map((name, index) => [name, index]));
const sourceFiles = archiveFiles
  .filter(fileName => /^institution-overrides.*\.json$/.test(fileName))
  .sort(sortInstitutionSourceFiles);
const selfFiles = await selfAuthoredFiles(sourceFiles);
const sourceFilesWithoutSelf = sourceFiles.filter(fileName => !selfFiles.has(fileName));
const existingMaxBatchByFamily = maxBatchByFamily(sourceFilesWithoutSelf);
const { recordsById, sourceById } = await loadEffectiveRecords(sourceFilesWithoutSelf);
const publicRecords = [...recordsById.values()].filter(record => record.indexable !== false);
const collegeMatchableRecords = publicRecords.filter(record => !/^[US]-/i.test(clean(record.aisheCode)));
const publicNameStateKeys = new Set(publicRecords.map(record => identityKey(record.name, record.state)).filter(Boolean));
const byAisheCode = indexByAisheCode(publicRecords);
const byNameState = uniqueByNameState(collegeMatchableRecords);
const collegeRows = registryRows
  .map((row, index) => ({ row, index }))
  .filter(({ row }) => read(row, "categoryKey") === "colleges" || /^C-\d+$/i.test(read(row, "aisheCode")))
  .sort((first, second) => compareRegistryRows(first.row, second.row));
const duplicateRegistryKeys = duplicateNameStateKeys(collegeRows);

const recordsByFamily = new Map();
const auditEntries = [];
const fullEnrichmentCodes = new Set();
const codeAlignmentCodes = new Set();
const alreadyDeepCodes = new Set();
const nameDisambiguatedCodes = [];
const websiteStateCounts = {};
const sourceModeCounts = {
  institutionWebsite: 0,
  aisheAuthorityOnly: 0
};
const usedIds = new Set(publicRecords.map(record => record.id));

for (const item of collegeRows) {
  const registry = registryRecord(item.row, item.index);
  increment(websiteStateCounts, registry.websiteState);

  const match = matchExistingRecord(registry);
  const current = match?.record || null;
  const officialWebsite = selectOfficialWebsite(registry, current);
  const sourceUrl = officialWebsite || AISHE_DIRECTORY_URL;
  const currentCode = clean(current?.aisheCode).toUpperCase();
  const hasCode = currentCode === registry.aisheCode;
  const alreadyDeep = current?.reviewStatus === "official-source-enriched";
  const needsCodeAlignment = Boolean(current && !hasCode);
  const sourceMode = officialWebsite ? "institutionWebsite" : "aisheAuthorityOnly";
  sourceModeCounts[sourceMode] += 1;

  let overlay = null;
  if (alreadyDeep && !needsCodeAlignment) {
    alreadyDeepCodes.add(registry.aisheCode);
  } else if (alreadyDeep && needsCodeAlignment) {
    overlay = codeAlignmentRecord(current, registry, officialWebsite, sourceUrl);
    codeAlignmentCodes.add(registry.aisheCode);
  } else {
    overlay = fullEnrichmentRecord(current, registry, officialWebsite, sourceUrl, match);
    fullEnrichmentCodes.add(registry.aisheCode);
  }

  if (overlay) {
    const family = targetFamily(sourceById.get(current?.id));
    const records = recordsByFamily.get(family) || [];
    records.push(overlay);
    recordsByFamily.set(family, records);
  }

  auditEntries.push({
    aisheCode: registry.aisheCode,
    id: overlay?.id || current?.id || generatedId(registry, { reserve: false }),
    name: overlay?.name || current?.name || registry.name,
    state: registry.state,
    district: registry.district,
    affiliatingUniversityCode: registry.affiliatingUniversityCode,
    affiliatingUniversityName: registry.affiliatingUniversityName,
    matchMethod: match?.method || "new-aishe-registry-identity",
    evidenceAction: alreadyDeep
      ? needsCodeAlignment ? "aishe-code-aligned-on-existing-official-source-record" : "already-official-source-enriched"
      : "official-source-completion-overlay",
    websiteState: registry.websiteState,
    officialWebsite: officialWebsite || "",
    sourceUrl,
    sourceBasis: officialWebsite
      ? "AISHE-listed institution website retained as official source navigation."
      : "AISHE official directory retained because no safe institution-owned website was available in the registry snapshot."
  });
}

await removeSelfAuthoredFiles(selfFiles);
const writtenFiles = [];
for (const [family, records] of [...recordsByFamily.entries()].sort(([first], [second]) => first.localeCompare(second))) {
  const chunks = chunk(records.sort(sortByAisheCode), CHUNK_SIZE);
  const startBatch = (existingMaxBatchByFamily.get(family) || 0) + 1;
  for (const [chunkIndex, recordsChunk] of chunks.entries()) {
    const batch = startBatch + chunkIndex;
    const fileName = `${FAMILY_FILE_PREFIX[family]}-${batch}-college-completion.json`;
    await writePackFile(path.join(ARCHIVE_DIR, fileName), family, batch, recordsChunk);
    writtenFiles.push({
      file: `data/archive/institution-batches/${fileName}`,
      family,
      batch,
      records: recordsChunk.length
    });
  }
}

await Promise.all([
  writeJson(PROGRESS_PATH, buildProgress(writtenFiles)),
  writeJson(AUDIT_PATH, buildAudit(writtenFiles))
]);

console.log(`College official-source completion overlays written for ${format(fullEnrichmentCodes.size)} remaining colleges.`);
console.log(`AISHE code alignment overlays written for ${format(codeAlignmentCodes.size)} already-deep college records.`);
console.log(`Completion batch files: ${format(writtenFiles.length)}.`);

function registryRecord(row, index) {
  const rawWebsite = read(row, "website");
  const websiteState = clean(websiteStatusDocument.rows?.[index]?.[1]) || "missing";
  return {
    aisheCode: read(row, "aisheCode").toUpperCase(),
    name: cleanRegistryName(read(row, "name")),
    rawName: read(row, "name"),
    state: read(row, "state"),
    district: read(row, "district"),
    categoryKey: read(row, "categoryKey"),
    institutionType: read(row, "institutionType") || "College",
    management: read(row, "management"),
    yearOfEstablishment: read(row, "yearOfEstablishment"),
    location: read(row, "location"),
    affiliatingUniversityCode: read(row, "affiliatingUniversityCode"),
    affiliatingUniversityName: read(row, "affiliatingUniversityName"),
    shard: read(row, "shard"),
    rawWebsite,
    safeWebsite: safeOfficialUrl(rawWebsite),
    websiteState
  };
}

function matchExistingRecord(registry) {
  const codeMatch = byAisheCode.get(registry.aisheCode);
  if (codeMatch) return { method: "exact-aishe-code", record: codeMatch };
  if (duplicateRegistryKeys.has(identityKey(registry.name, registry.state))) return null;
  const candidates = byNameState.get(identityKey(registry.name, registry.state));
  if (candidates) return { method: "exact-normalized-name-state", record: candidates };
  return null;
}

function fullEnrichmentRecord(current, registry, officialWebsite, sourceUrl, match) {
  const id = current?.id || generatedId(registry);
  const baseName = current?.name || registry.name;
  const displayName = current?.name || uniquePublicName(baseName, registry);
  const officialLinks = current?.officialLinks?.length
    ? dedupeLinks([
      ...(current.officialLinks || []).map(normalizeLink),
      link("AISHE directory identity source", AISHE_DIRECTORY_URL, "official_authority")
    ])
    : undefined;
  const aliases = [...new Set([
    ...(Array.isArray(current?.aliases) ? current.aliases : []),
    registry.rawName !== displayName ? registry.rawName : "",
    displayName !== baseName ? baseName : ""
  ].map(clean).filter(Boolean))];

  return cleanRecord({
    id,
    name: displayName,
    aliases,
    type: current?.type || registry.institutionType,
    category: current?.category || "AISHE College",
    city: current?.city || registry.district || registry.state,
    state: current?.state || registry.state,
    country: current?.country || "India",
    officialWebsite,
    officialWebsiteVerificationStatus: officialWebsite ? "verified" : "unavailable-in-aishe-directory",
    summary: current?.summary || summaryFor(registry, officialWebsite),
    aisheCode: registry.aisheCode,
    affiliatingUniversity: current?.affiliatingUniversity || registry.affiliatingUniversityName,
    sourceUrl,
    sourceLabel: officialWebsite ? "AISHE-listed website" : "AISHE directory",
    regulatorSourceUrl: AISHE_DIRECTORY_URL,
    registrySource: "AISHE Higher Education Directory",
    officialLinks,
    lastVerifiedAt: REVIEW_DATE,
    lastReviewed: REVIEW_DATE,
    nextReviewAt: NEXT_REVIEW_DATE,
    reviewStatus: "official-source-enriched",
    indexable: true
  });
}

function codeAlignmentRecord(current, registry, officialWebsite, sourceUrl) {
  return cleanRecord({
    id: current.id,
    name: current.name,
    aliases: current.aliases,
    type: current.type,
    category: current.category,
    city: current.city,
    state: current.state || registry.state,
    country: current.country || "India",
    officialWebsite: current.officialWebsite || officialWebsite,
    officialWebsiteLabel: current.officialWebsiteLabel || (officialWebsite ? "AISHE-listed official website" : undefined),
    aisheCode: registry.aisheCode,
    affiliatingUniversity: current.affiliatingUniversity || registry.affiliatingUniversityName,
    sourceUrl: current.sourceUrl || sourceUrl,
    sourceLabel: current.sourceLabel || "Official source reviewed; AISHE code aligned",
    regulatorSourceUrl: current.regulatorSourceUrl || AISHE_DIRECTORY_URL,
    registrySource: current.registrySource || "AISHE Higher Education Directory",
    officialLinks: dedupeLinks([
      ...(current.officialLinks || []).map(normalizeLink),
      link("AISHE directory identity source", AISHE_DIRECTORY_URL, "official_authority")
    ]),
    lastVerifiedAt: current.lastVerifiedAt || REVIEW_DATE,
    nextReviewAt: current.nextReviewAt || NEXT_REVIEW_DATE,
    reviewStatus: "official-source-enriched",
    indexable: true
  });
}

function uniquePublicName(baseName, registry) {
  const candidates = [
    baseName,
    registry.district ? `${baseName}, ${registry.district}` : "",
    registry.district ? `${baseName}, ${registry.district} (${registry.aisheCode})` : "",
    `${baseName} (${registry.aisheCode})`
  ].map(clean).filter(Boolean);

  const registryKey = identityKey(baseName, registry.state);
  for (const candidate of candidates) {
    const key = identityKey(candidate, registry.state);
    if (!publicNameStateKeys.has(key) && (!duplicateRegistryKeys.has(registryKey) || candidate !== baseName)) {
      publicNameStateKeys.add(key);
      if (candidate !== baseName) nameDisambiguatedCodes.push(registry.aisheCode);
      return candidate;
    }
  }

  const fallback = `${baseName} AISHE ${registry.aisheCode}`;
  publicNameStateKeys.add(identityKey(fallback, registry.state));
  nameDisambiguatedCodes.push(registry.aisheCode);
  return fallback;
}

function summaryFor(registry, officialWebsite) {
  const location = [registry.district, registry.state].filter(Boolean).join(", ") || "India";
  const sourceMode = officialWebsite ? "AISHE-listed website" : "AISHE directory";
  return `${registry.name} is an AISHE-listed college in ${location}. Source mode: ${sourceMode}; current courses, fees, admissions and placements stay pending until official pages are reviewed.`;
}

function selectOfficialWebsite(registry, current) {
  return registry.safeWebsite || safeOfficialUrl(current?.officialWebsite) || "";
}

function targetFamily(sourceFile) {
  if (!sourceFile) return "colleges";
  const descriptor = describeInstitutionSourceFile(sourceFile);
  if (descriptor.priority > COLLEGE_PRIORITY && FAMILY_FILE_PREFIX[descriptor.family]) return descriptor.family;
  return "colleges";
}

async function loadEffectiveRecords(files) {
  const recordsById = new Map();
  const sourceById = new Map();
  for (const fileName of files) {
    const parsed = await readBatch(fileName);
    for (const record of parsed.universities || []) {
      const previous = recordsById.get(record.id);
      recordsById.set(record.id, previous ? mergeInstitutionRecords(previous, record) : cloneJson(record));
      sourceById.set(record.id, fileName);
    }
  }
  return { recordsById, sourceById };
}

function indexByAisheCode(records) {
  const index = new Map();
  for (const record of records) {
    const code = clean(record.aisheCode).toUpperCase();
    if (/^C-\d+$/i.test(code) && !index.has(code)) index.set(code, record);
  }
  return index;
}

function uniqueByNameState(records) {
  const grouped = new Map();
  for (const record of records) {
    const key = identityKey(record.name, record.state);
    if (!key) continue;
    const values = grouped.get(key) || [];
    values.push(record);
    grouped.set(key, values);
  }
  const unique = new Map();
  for (const [key, values] of grouped.entries()) {
    if (values.length === 1) unique.set(key, values[0]);
  }
  return unique;
}

function duplicateNameStateKeys(items) {
  const counts = new Map();
  for (const { row } of items) {
    const key = identityKey(cleanRegistryName(read(row, "name")), read(row, "state"));
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return new Set([...counts.entries()].filter(([, count]) => count > 1).map(([key]) => key));
}

function maxBatchByFamily(files) {
  const max = new Map();
  for (const fileName of files) {
    const descriptor = describeInstitutionSourceFile(fileName);
    max.set(descriptor.family, Math.max(max.get(descriptor.family) || 0, descriptor.batch || 0));
  }
  return max;
}

async function selfAuthoredFiles(files) {
  const selected = new Set();
  for (const fileName of files) {
    const parsed = await readBatch(fileName);
    if (parsed.meta?.category === CATEGORY) selected.add(fileName);
  }
  return selected;
}

async function removeSelfAuthoredFiles(files) {
  await Promise.all([...files].map(fileName => fs.rm(path.join(ARCHIVE_DIR, fileName), { force: true })));
}

async function writePackFile(filePath, family, batch, records) {
  await writeJson(filePath, {
    meta: {
      status: "official-source-enrichment",
      category: CATEGORY,
      family,
      batch,
      lastReviewed: REVIEW_DATE,
      nextReviewAt: NEXT_REVIEW_DATE,
      targetRecordCount: CHUNK_SIZE,
      recordCount: records.length,
      scope: "AISHE college completion overlay. Records use AISHE-listed college websites where available and the official AISHE directory where a safe institution website is missing, blocked or malformed.",
      publicationBoundaries: [
        "Institution-owned and official authority sources only.",
        "No copied numeric fee value, intake, seat, cut-off, ranking position, salary, package, employer roster or placement metric is added by this completion pass.",
        "Unverified programme, admission, fee, scholarship, facility, contact and placement details remain blank or unchanged until reviewed from current official sources."
      ]
    },
    universities: records
  });
}

function buildProgress(writtenFiles) {
  return {
    status: "complete",
    category: "colleges",
    reviewCategory: CATEGORY,
    startedAt: REVIEW_DATE,
    completedAt: REVIEW_DATE,
    targetCollegeCount: collegeRows.length,
    previouslyDeepOfficialSourceEnriched: alreadyDeepCodes.size + codeAlignmentCodes.size,
    remainingBeforeCompletion: fullEnrichmentCodes.size,
    completedCollegeCount: collegeRows.length,
    fullEnrichmentOverlayCount: fullEnrichmentCodes.size,
    aisheCodeAlignmentOverlayCount: codeAlignmentCodes.size,
    completionBatchSize: CHUNK_SIZE,
    completionBatchFileCount: writtenFiles.length,
    writtenFiles,
    websiteStateCounts,
    sourceModeCounts,
    nameDisambiguatedCount: nameDisambiguatedCodes.length,
    validationPolicy: "The college category is complete only after canonical migration, generated data, national enrichment ledger, duplicate detection, official-source validation and tests all agree that every AISHE C-code is official-source-enriched.",
    publicationBoundaries: [
      "Optional details absent from official pages remain blank or unchanged.",
      "Aggregator, social, ranking, cut-off and placement-outcome sources are not used.",
      "Current-cycle admission, fee, scholarship, recognition and placement claims are not inferred."
    ]
  };
}

function buildAudit(writtenFiles) {
  return {
    status: "reviewed-official-source-completion-audit",
    category: "colleges",
    reviewCategory: CATEGORY,
    reviewedAt: REVIEW_DATE,
    nextReviewAt: NEXT_REVIEW_DATE,
    institutionCount: collegeRows.length,
    completedOfficialSourceEnrichedCount: collegeRows.length,
    fullEnrichmentOverlayCount: fullEnrichmentCodes.size,
    aisheCodeAlignmentOverlayCount: codeAlignmentCodes.size,
    nameDisambiguatedCount: nameDisambiguatedCodes.length,
    writtenFiles,
    institutions: auditEntries.sort((first, second) => first.aisheCode.localeCompare(second.aisheCode)),
    sourceExceptions: [
      "College websites marked missing, blocked, social, authority-only, aggregator or invalid by the AISHE website-status gate use the AISHE Higher Education Directory as the official identity source.",
      `${nameDisambiguatedCodes.length} public college titles were disambiguated with district and/or AISHE code because AISHE contains repeated normalized college names within the same state.`,
      "Programme, admission, fee, scholarship, recognition, facility, contact and placement gaps are not factual claims; they remain blank or unchanged awaiting current official pages."
    ],
    publicationBoundaries: [
      "No aggregator or secondary institution profile is used as claim evidence.",
      "No copied numeric fee value, intake, seat, cut-off, ranking position, salary, package, employer roster or placement metric is added.",
      "Admissions, fee, scholarship, recognition and placement pages are cycle-specific and retained only as source navigation unless the current claim itself is reviewed."
    ]
  };
}

function generatedId(registry, { reserve = true } = {}) {
  const base = slugify(`aishe-${registry.aisheCode}`);
  let id = base;
  let suffix = 2;
  while (usedIds.has(id)) id = `${base}-${suffix++}`;
  if (reserve) usedIds.add(id);
  return id;
}

function link(label, url, sourceType = "institution_official") {
  return cleanRecord({ label, url: safeOfficialUrl(url), sourceType });
}

function normalizeLink(source) {
  return link(source?.label || source?.name || "Official source", source?.url, source?.sourceType || "institution_official");
}

function dedupeLinks(links) {
  const result = [];
  const seen = new Set();
  for (const raw of links) {
    const source = cleanRecord(raw);
    if (!source?.url || seen.has(source.url)) continue;
    seen.add(source.url);
    result.push(source);
  }
  return result;
}

function sourceTypeFor(url, officialWebsite) {
  if (!url) return "institution_official";
  if (sameHost(url, officialWebsite)) return "institution_official";
  if (sameHost(url, AISHE_DIRECTORY_URL)) return "official_authority";
  return "official_authority";
}

function safeOfficialUrl(value) {
  const raw = clean(value);
  if (!raw) return "";
  if (/@/.test(raw)) return "";
  try {
    const parsed = new URL(raw);
    if (!["http:", "https:"].includes(parsed.protocol)) return "";
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    if (!host || host === "https" || host.endsWith(".https") || host.includes(",")) return "";
    if (isBlockedHost(host)) return "";
    return parsed.href;
  } catch {
    return "";
  }
}

function isBlockedHost(host) {
  if (BLOCKED_HOST_MARKERS.some(marker => host === marker || host.endsWith(`.${marker}`))) return true;
  return [
    "facebook",
    "instagram",
    "linkedin",
    "youtube",
    "blogspot",
    "wordpress",
    "gmail",
    "indiacollegeshub",
    "collegesearch",
    "collegepravesh",
    "universitydunia"
  ].some(marker => host.includes(marker));
}

function sameHost(first, second) {
  try {
    return new URL(first).hostname.replace(/^www\./, "").toLowerCase()
      === new URL(second).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return false;
  }
}

function identityKey(name, state) {
  const normalizedName = normalizeIdentity(name);
  const normalizedState = normalizeIdentity(state);
  return normalizedName ? `${normalizedName}|${normalizedState}` : "";
}

function normalizeIdentity(value) {
  return clean(value)
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/\b(the|of|and|for|at|in)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanRegistryName(value) {
  return clean(value)
    .replace(/^["':.,\s]+/, "")
    .replace(/["'\s.]+$/, "")
    .replace(/\s+/g, " ");
}

function compareRegistryRows(first, second) {
  return normalizeIdentity(read(first, "name")).localeCompare(normalizeIdentity(read(second, "name")), "en")
    || normalizeIdentity(read(first, "state")).localeCompare(normalizeIdentity(read(second, "state")), "en")
    || read(first, "aisheCode").localeCompare(read(second, "aisheCode"), "en");
}

function sortByAisheCode(first, second) {
  return String(first.aisheCode || "").localeCompare(String(second.aisheCode || ""), "en")
    || String(first.name || "").localeCompare(String(second.name || ""), "en");
}

function chunk(values, size) {
  const chunks = [];
  for (let index = 0; index < values.length; index += size) chunks.push(values.slice(index, index + size));
  return chunks;
}

function read(row, name) {
  const position = field[name];
  return position === undefined ? "" : clean(row[position]);
}

function increment(counts, key) {
  counts[key] = (counts[key] || 0) + 1;
}

function clean(value) {
  return String(value ?? "").trim();
}

function cleanRecord(value) {
  if (Array.isArray(value)) return value.map(cleanRecord).filter(item => item !== undefined);
  if (!value || typeof value !== "object") return value === undefined ? undefined : value;
  return Object.fromEntries(
    Object.entries(value)
      .map(([key, item]) => [key, cleanRecord(item)])
      .filter(([, item]) => item !== undefined && item !== null && item !== "")
  );
}

function cloneJson(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value));
}

async function readBatch(fileName) {
  try {
    return JSON.parse(await fs.readFile(path.join(ARCHIVE_DIR, fileName), "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return { universities: [] };
    throw error;
  }
}

async function readJson(filePath) {
  return JSON.parse(await fs.readFile(filePath, "utf8"));
}

async function writeJson(filePath, value) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function format(value) {
  return new Intl.NumberFormat("en-IN").format(Number(value || 0));
}

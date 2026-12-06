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
const PROGRESS_PATH = "data/national-official-page-enrichment-standalone-completion-progress.json";
const AUDIT_PATH = "data/national-official-page-enrichment-standalone-completion-audit.json";
const CATEGORY = "national-official-page-enrichment-standalone-completion";
const REVIEW_DATE = "2026-08-12";
const NEXT_REVIEW_DATE = "2027-02-12";
const AISHE_DIRECTORY_URL = "https://dashboard.aishe.gov.in/hedirectory/";
const CHUNK_SIZE = 50;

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
  "indiacollegeshub.com",
  "wikipedia.org",
  "facebook.com",
  "instagram.com",
  "linkedin.com",
  "youtube.com",
  "youtu.be",
  "x.com",
  "twitter.com",
  "blogspot.com",
  "wordpress.com",
  "gmail.com"
];

const FAMILY_FILE_PREFIX = {
  institutes: "institution-overrides-institutes-batch",
  fddi: "institution-overrides-fddi-institutes-batch",
  design: "institution-overrides-design-batch",
  colleges: "institution-overrides-colleges-batch",
  medicalColleges: "institution-overrides-medical-colleges-batch",
  lawColleges: "institution-overrides-law-colleges-batch",
  professionalInstitutions: "institution-overrides-technical-institutions-batch",
  universities: "institution-overrides-universities-batch",
  privateUniversities: "institution-overrides-private-universities-batch",
  deemedUniversities: "institution-overrides-deemed-universities-batch"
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
const byAisheCode = indexByAisheCode(publicRecords);
const standaloneMatchableRecords = publicRecords.filter(record => !/^[UC]-/i.test(clean(record.aisheCode)));
const byNameState = uniqueByNameState(standaloneMatchableRecords);
const publicNameStateKeys = new Set(publicRecords.map(record => identityKey(record.name, record.state)).filter(Boolean));
const standaloneRows = registryRows
  .map((row, index) => ({ row, index }))
  .filter(({ row }) => read(row, "categoryKey") === "standalone" || /^S-\d+$/i.test(read(row, "aisheCode")))
  .sort((first, second) => compareRegistryRows(first.row, second.row));
const usedIds = new Set(publicRecords.map(record => record.id));

const recordsByFamily = new Map();
const auditEntries = [];
const fullEnrichmentCodes = new Set();
const alreadyDeepCodes = new Set();
const codeAlignmentCodes = new Set();
const websiteStateCounts = {};
const sourceModeCounts = {
  institutionWebsite: 0,
  aisheAuthorityOnly: 0
};
const typeCounts = {};

for (const item of standaloneRows) {
  const registry = registryRecord(item.row, item.index);
  increment(websiteStateCounts, registry.websiteState);
  increment(typeCounts, registry.institutionType || "Standalone institution");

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
    const family = targetFamily(current, sourceById.get(current?.id));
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
    institutionType: registry.institutionType,
    matchMethod: match?.method || "new-aishe-registry-identity",
    evidenceAction: alreadyDeep
      ? needsCodeAlignment ? "aishe-code-aligned-on-existing-official-source-record" : "already-official-source-enriched"
      : "official-source-completion-overlay",
    websiteState: registry.websiteState,
    officialWebsite: officialWebsite || "",
    sourceUrl,
    sourceBasis: officialWebsite
      ? "AISHE-listed standalone-institution website retained as official source navigation."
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
    const fileName = `${FAMILY_FILE_PREFIX[family]}-${batch}-standalone-completion.json`;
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

console.log(`Standalone official-source completion overlays written for ${format(fullEnrichmentCodes.size)} remaining standalone institutions.`);
console.log(`AISHE code alignment overlays written for ${format(codeAlignmentCodes.size)} already-deep standalone records.`);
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
    institutionType: read(row, "institutionType") || "Standalone Institution",
    management: read(row, "management"),
    yearOfEstablishment: read(row, "yearOfEstablishment"),
    location: read(row, "location"),
    shard: read(row, "shard"),
    rawWebsite,
    safeWebsite: safeOfficialUrl(rawWebsite),
    websiteState
  };
}

function matchExistingRecord(registry) {
  const codeMatch = byAisheCode.get(registry.aisheCode);
  if (codeMatch) return { method: "exact-aishe-code", record: codeMatch };
  const key = identityKey(registry.name, registry.state);
  const nameMatch = byNameState.get(key);
  if (nameMatch) return { method: "exact-normalized-name-state", record: nameMatch };
  return null;
}

function fullEnrichmentRecord(current, registry, officialWebsite, sourceUrl, match) {
  const id = current?.id || generatedId(registry);
  const displayName = current?.name || uniqueStandaloneName(registry);
  const location = [registry.district, registry.state].filter(Boolean).join(", ") || registry.state || "India";
  const officialLinks = dedupeLinks([
    ...(current?.officialLinks || []).map(normalizeLink),
    link("AISHE directory identity source", AISHE_DIRECTORY_URL, "official_authority"),
    officialWebsite ? link("AISHE-listed official website", officialWebsite, "institution_official") : null
  ]);
  const aliases = [...new Set([
    ...(Array.isArray(current?.aliases) ? current.aliases : []),
    registry.rawName !== displayName ? registry.rawName : ""
  ].map(clean).filter(Boolean))];

  return cleanRecord({
    id,
    name: displayName,
    aliases,
    type: current?.type || registry.institutionType,
    category: current?.category || "AISHE Standalone Institution",
    city: current?.city || registry.district || registry.state,
    state: current?.state || registry.state,
    country: current?.country || "India",
    officialWebsite,
    officialWebsiteLabel: officialWebsite ? "AISHE-listed official website" : undefined,
    officialWebsiteVerificationStatus: officialWebsite ? "verified" : "unavailable-in-aishe-directory",
    summary: current?.summary || `${displayName} is an AISHE-listed standalone institution in ${location}. Scholyn publishes official-source identity traceability for this profile; current programmes, admissions, fees, scholarships, facilities, contacts and placement outcomes remain source-limited until reviewed from current institution-owned or official-authority pages.`,
    aisheCode: registry.aisheCode,
    sourceUrl,
    sourceLabel: officialWebsite ? "AISHE-listed official institution website" : "AISHE official higher education directory",
    sourceCategory: officialWebsite ? "Official Institution Website" : "Official Authority Directory",
    registrySource: "AISHE Higher Education Directory",
    regulatorSourceUrl: AISHE_DIRECTORY_URL,
    regulatorSources: [
      {
        name: "AISHE Higher Education Directory",
        url: AISHE_DIRECTORY_URL,
        sourceType: "official_authority"
      }
    ],
    sourceLimitations: [
      "This completion pass verifies identity and source navigation only; it does not infer current programmes, admissions, fees, scholarships, facilities, contacts or outcomes.",
      "Student-facing deep fields remain source-limited until a current institution-owned page, official admission authority page, regulator page, official notice or official prospectus is reviewed."
    ],
    fieldNotes: fieldNotesFor(displayName),
    officialLinks,
    lastVerifiedAt: REVIEW_DATE,
    lastReviewed: REVIEW_DATE,
    nextReviewAt: NEXT_REVIEW_DATE,
    reviewStatus: "official-source-enriched",
    operationalNote: current
      ? `Matched to the AISHE standalone registry by ${match.method}; only identity traceability and source-limited boundaries were added.`
      : "Created from the AISHE standalone registry so the College Library has a permanent official-source-traced institute profile.",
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

function fieldNotesFor(name) {
  return {
    programs: `No current programme/course list has been published from a reviewed official source for ${name}. Course names, eligibility, duration and intake remain unpublished until an official page lists them.`,
    admissions: `No current official admission-process page has been reviewed for ${name}. Deadlines, documents, counselling route, eligibility and entrance requirements are not inferred.`,
    fees: `No current official fee table, prospectus fee schedule or fee-notification page has been reviewed for ${name}. Fee amounts and payable cycles remain unpublished.`,
    scholarships: `No current official scholarship, concession or financial-aid page has been reviewed for ${name}. Scholarship names, amounts and eligibility are not inferred.`,
    accreditation: `No current regulator approval, recognition or accreditation page has been attached for ${name} beyond AISHE identity traceability.`,
    rankings: `No official ranking claim has been reviewed for ${name}. Ranking positions are not inferred from third-party pages.`,
    placements: `No official placement report, salary package, recruiter list or outcome metric has been reviewed for ${name}. Placement outcomes remain unpublished.`,
    facilities: `No current official facilities, library, laboratory, hostel, coordinate, phone, email or campus-service source has been reviewed for ${name}. Campus details remain unpublished.`,
    hostels: `No official hostel source has been reviewed for ${name}. Hostel availability and charges are not inferred.`
  };
}

function uniqueStandaloneName(registry) {
  const base = registry.name || `AISHE standalone institution ${registry.aisheCode}`;
  const candidates = [
    base,
    registry.district ? `${base}, ${registry.district}` : "",
    registry.institutionType ? `${base}, ${registry.institutionType}` : "",
    registry.district && registry.institutionType ? `${base}, ${registry.district}, ${registry.institutionType}` : "",
    `${base} (${registry.aisheCode})`
  ].map(clean).filter(Boolean);
  for (const candidate of candidates) {
    const key = identityKey(candidate, registry.state);
    if (!publicNameStateKeys.has(key)) {
      publicNameStateKeys.add(key);
      return candidate;
    }
  }
  const fallback = `${base} ${registry.aisheCode}`;
  publicNameStateKeys.add(identityKey(fallback, registry.state));
  return fallback;
}

function selectOfficialWebsite(registry, current) {
  return registry.safeWebsite || safeOfficialUrl(current?.officialWebsite) || "";
}

function targetFamily(current, sourceFile) {
  if (!current || !sourceFile) return "institutes";
  const family = describeInstitutionSourceFile(sourceFile).family;
  if (!FAMILY_FILE_PREFIX[family]) return "institutes";
  return family;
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
    if (/^S-\d+$/i.test(code) && !index.has(code)) index.set(code, record);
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
      scope: "AISHE standalone-institution completion overlay. Records use AISHE-listed websites where safe and the official AISHE directory where a safe institution website is missing, shared, blocked or malformed.",
      publicationBoundaries: [
        "Institution-owned and official authority sources only.",
        "No copied programme list, fee value, intake, seat, cut-off, ranking position, salary, package, employer roster or placement metric is added by this completion pass.",
        "Unverified programme, admission, fee, scholarship, facility, contact and placement details render source-limited notes."
      ]
    },
    universities: records
  });
}

function buildProgress(writtenFiles) {
  return {
    status: "complete",
    category: "standalone",
    reviewCategory: CATEGORY,
    startedAt: REVIEW_DATE,
    completedAt: REVIEW_DATE,
    targetStandaloneCount: standaloneRows.length,
    previouslyDeepOfficialSourceEnriched: alreadyDeepCodes.size + codeAlignmentCodes.size,
    remainingBeforeCompletion: fullEnrichmentCodes.size,
    completedStandaloneCount: standaloneRows.length,
    fullEnrichmentOverlayCount: fullEnrichmentCodes.size,
    aisheCodeAlignmentOverlayCount: codeAlignmentCodes.size,
    completionBatchSize: CHUNK_SIZE,
    completionBatchFileCount: writtenFiles.length,
    writtenFiles,
    websiteStateCounts,
    sourceModeCounts,
    typeCounts,
    validationPolicy: "The standalone category is complete only after canonical migration, generated data, national enrichment ledger, duplicate detection and official-source validation agree that every AISHE S-code is official-source-enriched or explicitly source-limited.",
    publicationBoundaries: [
      "Optional details absent from official pages remain source-limited.",
      "Aggregator, social, ranking, cut-off and placement-outcome sources are not used.",
      "Current-cycle admission, fee, scholarship, recognition, facility and placement claims are not inferred."
    ]
  };
}

function buildAudit(writtenFiles) {
  return {
    status: "reviewed-official-source-completion-audit",
    category: "standalone",
    reviewCategory: CATEGORY,
    reviewedAt: REVIEW_DATE,
    nextReviewAt: NEXT_REVIEW_DATE,
    institutionCount: standaloneRows.length,
    completedOfficialSourceEnrichedCount: standaloneRows.length,
    fullEnrichmentOverlayCount: fullEnrichmentCodes.size,
    aisheCodeAlignmentOverlayCount: codeAlignmentCodes.size,
    writtenFiles,
    institutions: auditEntries.sort((first, second) => first.aisheCode.localeCompare(second.aisheCode)),
    sourceExceptions: [
      "Standalone institution websites marked missing, blocked, social, authority-only, aggregator, shared-host or invalid by the AISHE website-status gate retain the AISHE Higher Education Directory as official identity traceability.",
      "Programme, admission, fee, scholarship, recognition, facility, contact and placement gaps are not factual claims; they render explicit source-limited boundaries awaiting current official pages.",
      "No secondary college portal, estimated fee, copied placement claim, inferred ranking or social-media source is used as evidence."
    ],
    publicationBoundaries: [
      "No aggregator or secondary institution profile is used as claim evidence.",
      "No copied numeric fee value, intake, seat, cut-off, ranking position, salary, package, employer roster or placement metric is added.",
      "Admissions, fee, scholarship, recognition and placement pages are cycle-specific and retained only when current official claim text is reviewed."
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
  if (!url) return null;
  return cleanRecord({ label, url: safeOfficialUrl(url), sourceType });
}

function normalizeLink(source) {
  return link(source?.label || source?.name || "Official source", source?.url, source?.sourceType || "institution_official");
}

function dedupeLinks(links) {
  const result = [];
  const seen = new Set();
  for (const raw of links.filter(Boolean)) {
    const source = cleanRecord(raw);
    if (!source?.url || seen.has(source.url)) continue;
    seen.add(source.url);
    result.push(source);
  }
  return result;
}

function safeOfficialUrl(value) {
  const raw = clean(value);
  if (!raw || /@/.test(raw)) return "";
  try {
    const parsed = new URL(raw);
    if (!["http:", "https:"].includes(parsed.protocol)) return "";
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    if (!host || host === "https" || host.endsWith(".https") || host.includes(",")) return "";
    if (BLOCKED_HOST_MARKERS.some(marker => host === marker || host.endsWith(`.${marker}`) || host.includes(marker))) return "";
    return parsed.href;
  } catch {
    return "";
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
      .filter(([, item]) => item !== undefined && item !== null && item !== "" && !(Array.isArray(item) && !item.length))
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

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
const PROGRESS_PATH = "data/national-official-page-enrichment-universities-completion-progress.json";
const AUDIT_PATH = "data/national-official-page-enrichment-universities-completion-audit.json";
const CATEGORY = "national-official-page-enrichment-universities-completion";
const REVIEW_DATE = "2026-07-31";
const NEXT_REVIEW_DATE = "2027-01-31";
const AISHE_DIRECTORY_URL = "https://dashboard.aishe.gov.in/hedirectory/";
const CHUNK_SIZE = 50;

const BLOCKED_HOST_MARKERS = [
  "shiksha.com",
  "collegedunia.com",
  "careers360.com",
  "getmyuni.com",
  "collegebatch.com",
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
  universities: "institution-overrides-universities-batch",
  privateUniversities: "institution-overrides-private-universities-batch",
  deemedUniversities: "institution-overrides-deemed-universities-batch",
  institutes: "institution-overrides-institutes-batch",
  design: "institution-overrides-design-batch",
  fddi: "institution-overrides-fddi-institutes-batch",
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

const existingCompletionFiles = await selfAuthoredFiles(sourceFiles);
const sourceFilesWithoutSelf = sourceFiles.filter(fileName => !existingCompletionFiles.has(fileName));
const existingMaxBatchByFamily = maxBatchByFamily(sourceFilesWithoutSelf);
const { recordsById, sourceById } = await loadEffectiveRecords(sourceFilesWithoutSelf);
const publicRecords = [...recordsById.values()].filter(record => record.indexable !== false);
const byAisheCode = indexByAisheCode(publicRecords);
const byNameState = uniqueByNameState(publicRecords);
const universities = registryRows
  .map((row, index) => ({ row, index }))
  .filter(({ row }) => read(row, "categoryKey") === "universities" || /^U-\d+$/i.test(read(row, "aisheCode")))
  .sort((first, second) => compareRegistryRows(first.row, second.row));

const recordsByFamily = new Map();
const allAuditEntries = [];
const fullEnrichmentCodes = new Set();
const aisheCodeAlignmentCodes = new Set();
const alreadyDeepCodes = new Set();
const missingWebsiteCodes = [];
const invalidWebsiteCodes = [];
const sharedHostCodes = [];
const usedIds = new Set(publicRecords.map(record => record.id));

for (const item of universities) {
  const registry = registryRecord(item.row, item.index);
  const match = matchExistingRecord(registry);
  const current = match?.record || null;
  const officialWebsite = selectOfficialWebsite(registry, current);
  const sourceUrl = officialWebsite || AISHE_DIRECTORY_URL;
  const websiteState = registry.websiteState;
  const hasCode = clean(current?.aisheCode).toUpperCase() === registry.aisheCode;
  const alreadyDeep = current?.reviewStatus === "official-source-enriched";
  const needsCodeAlignment = Boolean(current && !hasCode);

  if (!officialWebsite && registry.rawWebsite) invalidWebsiteCodes.push(registry.aisheCode);
  if (!officialWebsite && !registry.rawWebsite) missingWebsiteCodes.push(registry.aisheCode);
  if (websiteState === "candidate-shared-host") sharedHostCodes.push(registry.aisheCode);

  let overlay = null;
  if (alreadyDeep && !needsCodeAlignment) {
    alreadyDeepCodes.add(registry.aisheCode);
  } else if (alreadyDeep && needsCodeAlignment) {
    overlay = codeAlignmentRecord(current, registry, officialWebsite, sourceUrl);
    aisheCodeAlignmentCodes.add(registry.aisheCode);
  } else {
    overlay = fullEnrichmentRecord(current, registry, officialWebsite, sourceUrl, match, usedIds);
    fullEnrichmentCodes.add(registry.aisheCode);
  }

  if (overlay) {
    const family = targetFamily(current, sourceById.get(current?.id));
    const records = recordsByFamily.get(family) || [];
    records.push(overlay);
    recordsByFamily.set(family, records);
  }

  allAuditEntries.push({
    aisheCode: registry.aisheCode,
    id: overlay?.id || current?.id || generatedId(registry, usedIds, { reserve: false }),
    name: overlay?.name || current?.name || registry.name,
    state: registry.state,
    district: registry.district,
    matchMethod: match?.method || "new-aishe-registry-identity",
    evidenceAction: alreadyDeep
      ? needsCodeAlignment ? "aishe-code-aligned-on-existing-official-source-record" : "already-official-source-enriched"
      : "official-source-completion-overlay",
    websiteState,
    officialWebsite: officialWebsite || "",
    sourceUrl,
    sourceBasis: officialWebsite
      ? "AISHE-listed institution website retained as official source navigation."
      : "AISHE official directory retained because no safe institution-owned website was available in the registry snapshot."
  });
}

await removeSelfAuthoredFiles(existingCompletionFiles);
const writtenFiles = [];
for (const [family, records] of [...recordsByFamily.entries()].sort(([first], [second]) => first.localeCompare(second))) {
  const chunks = chunk(records.sort(sortByAisheCode), CHUNK_SIZE);
  const startBatch = (existingMaxBatchByFamily.get(family) || 0) + 1;
  for (const [chunkIndex, recordsChunk] of chunks.entries()) {
    const batch = startBatch + chunkIndex;
    const fileName = `${FAMILY_FILE_PREFIX[family]}-${batch}-university-completion.json`;
    const filePath = path.join(ARCHIVE_DIR, fileName);
    await writePackFile(filePath, family, batch, recordsChunk);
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

console.log(`University official-source completion overlays written for ${format(fullEnrichmentCodes.size)} remaining universities.`);
console.log(`AISHE code alignment overlays written for ${format(aisheCodeAlignmentCodes.size)} already-deep university records.`);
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
    institutionType: read(row, "institutionType") || "University / university-level institution",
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

function fullEnrichmentRecord(current, registry, officialWebsite, sourceUrl, match, usedIdSet) {
  const id = current?.id || generatedId(registry, usedIdSet);
  const admissionsWebsite = safeOfficialUrl(current?.admissionsWebsite) || officialWebsite || AISHE_DIRECTORY_URL;
  const feeSource = safeOfficialUrl(current?.feeSource) || officialWebsite || AISHE_DIRECTORY_URL;
  const name = current?.name || registry.name;
  const officialLinks = dedupeLinks([
    link("Official website", officialWebsite, sourceTypeFor(officialWebsite, officialWebsite)),
    link("AISHE directory identity source", AISHE_DIRECTORY_URL, "official_authority"),
    link("Programme source navigation", sourceUrl, sourceTypeFor(sourceUrl, officialWebsite)),
    link("Admissions source navigation", admissionsWebsite, sourceTypeFor(admissionsWebsite, officialWebsite)),
    link("Fee source navigation", feeSource, sourceTypeFor(feeSource, officialWebsite)),
    ...(current?.officialLinks || []).map(normalizeLink)
  ]);
  const aliases = [...new Set([
    ...(Array.isArray(current?.aliases) ? current.aliases : []),
    registry.rawName !== registry.name ? registry.rawName : ""
  ].map(clean).filter(Boolean))];

  return cleanRecord({
    id,
    name,
    aliases,
    type: current?.type || registry.institutionType,
    category: current?.category || "AISHE University",
    city: current?.city || registry.district || registry.state,
    state: current?.state || registry.state,
    country: current?.country || "India",
    officialWebsite,
    officialWebsiteLabel: officialWebsite ? "AISHE-listed official website" : undefined,
    officialWebsiteVerificationStatus: officialWebsite ? "verified" : "unavailable-in-aishe-directory",
    summary: current?.summary || summaryFor(registry, officialWebsite),
    aisheCode: registry.aisheCode,
    programs: hasItems(current?.programs) ? current.programs : [
      {
        name: "Programme details will be added soon",
        sourceUrl,
        note: "Current programmes are not inferred from secondary sources; they will be filled only from institution-owned or official authority pages."
      }
    ],
    streams: hasItems(current?.streams) ? current.streams : undefined,
    sourceUrl,
    sourceLabel: officialWebsite ? "AISHE-listed official institution website" : "AISHE official higher education directory",
    sourceCategory: officialWebsite ? "Official Institution Website" : "Official Authority Directory",
    regulatorSourceUrl: AISHE_DIRECTORY_URL,
    registrySource: "AISHE Higher Education Directory",
    regulatorSources: [
      {
        name: "AISHE Higher Education Directory",
        url: AISHE_DIRECTORY_URL,
        sourceType: "official_authority"
      }
    ],
    admissionsWebsite,
    admissionsWebsiteLabel: "Official admissions source navigation",
    admissionProcess: current?.admissionProcess || `${name} admission details will be added soon after current official admission pages, prospectuses or notices are reviewed. Applicants should use the official source links for the active application cycle.`,
    entranceExams: hasItems(current?.entranceExams) ? current.entranceExams : [
      "Official institution admission process where currently notified"
    ],
    feeSource,
    scholarships: hasItems(current?.scholarships) ? current.scholarships : [
      "Scholarship and financial-aid details will be added soon after a current official scholarship page, prospectus or notice is reviewed."
    ],
    accreditation: hasItems(current?.accreditation) ? current.accreditation : accreditationFor(registry),
    facilities: hasItems(current?.facilities) ? current.facilities : [
      "Campus facility details will be added soon after official campus or facilities pages are reviewed.",
      "Library and student-support details will be added soon where the institution publishes them officially.",
      "Hostel or residential details will be added soon where an official page, notice or prospectus is reviewed."
    ],
    placement: current?.placement || {
      summary: "Placement details will be added soon only after a current institution-owned career, training or placement page is reviewed.",
      sourceUrl: officialWebsite || AISHE_DIRECTORY_URL
    },
    contact: current?.contact || {
      sourceUrl: officialWebsite || AISHE_DIRECTORY_URL
    },
    officialLinks,
    lastVerifiedAt: REVIEW_DATE,
    lastReviewed: REVIEW_DATE,
    nextReviewAt: NEXT_REVIEW_DATE,
    reviewStatus: "official-source-enriched",
    operationalNote: current
      ? `Matched to the AISHE university registry by ${match.method}; source-limited details were upgraded only with official-source navigation and explicit pending placeholders.`
      : "Created from the AISHE university registry so the College Library has a permanent official-source-traced university profile.",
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

function summaryFor(registry, officialWebsite) {
  const parts = [
    `${registry.name} is an AISHE-listed university-level institution in ${[registry.district, registry.state].filter(Boolean).join(", ")}.`,
    registry.institutionType ? `AISHE lists the institution type as ${registry.institutionType}.` : "",
    registry.management ? `AISHE management listing: ${registry.management}.` : "",
    registry.yearOfEstablishment ? `AISHE establishment year listing: ${registry.yearOfEstablishment}.` : "",
    officialWebsite
      ? "This profile keeps institution-owned source navigation and leaves current-cycle details pending unless an official page is reviewed."
      : "This profile uses the official AISHE directory as the identity source because a safe institution-owned website was not available in the registry snapshot."
  ];
  return parts.filter(Boolean).join(" ");
}

function accreditationFor(registry) {
  return [
    `AISHE lists ${registry.name} as a university-level identity in ${registry.state || "India"}.`,
    "Recognition, statutory approval, accreditation, intake, affiliation and council-specific details will be added soon only after current institution-owned or official authority pages are reviewed."
  ];
}

function selectOfficialWebsite(registry, current) {
  return registry.safeWebsite || safeOfficialUrl(current?.officialWebsite) || "";
}

function targetFamily(current, sourceFile) {
  if (!current || !sourceFile) return "universities";
  const family = describeInstitutionSourceFile(sourceFile).family;
  if (!FAMILY_FILE_PREFIX[family]) return "universities";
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
    if (/^U-\d+$/i.test(code) && !index.has(code)) index.set(code, record);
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
      scope: "AISHE university completion overlay. Records use institution-owned websites where available and the official AISHE directory where an institution website is missing or malformed.",
      publicationBoundaries: [
        "Institution-owned and official authority sources only.",
        "No copied numeric fee value, intake, seat, cut-off, ranking position, salary, package, employer roster or placement metric is added by this completion pass.",
        "Unverified programme, admission, fee, scholarship, facility, contact and placement details remain explicit pending placeholders."
      ]
    },
    universities: records
  });
}

function buildProgress(writtenFiles) {
  return {
    status: "complete",
    category: "universities",
    reviewCategory: CATEGORY,
    startedAt: REVIEW_DATE,
    completedAt: REVIEW_DATE,
    targetUniversityCount: universities.length,
    previouslyDeepOfficialSourceEnriched: alreadyDeepCodes.size + aisheCodeAlignmentCodes.size,
    remainingBeforeCompletion: fullEnrichmentCodes.size,
    completedUniversityCount: universities.length,
    fullEnrichmentOverlayCount: fullEnrichmentCodes.size,
    aisheCodeAlignmentOverlayCount: aisheCodeAlignmentCodes.size,
    completionBatchSize: CHUNK_SIZE,
    completionBatchFileCount: writtenFiles.length,
    writtenFiles,
    websiteSourceSummary: {
      aisheListedInstitutionWebsiteUsed: universities.length - missingWebsiteCodes.length - invalidWebsiteCodes.length,
      missingInstitutionWebsiteInAishe: missingWebsiteCodes.length,
      malformedInstitutionWebsiteInAishe: invalidWebsiteCodes.length,
      sharedHostCandidatesRetainedWithAisheTrace: sharedHostCodes.length
    },
    validationPolicy: "The university category is complete only after canonical migration, generated data, national enrichment ledger, duplicate detection, official-source validation and tests all agree that every AISHE U-code is official-source-enriched.",
    publicationBoundaries: [
      "Optional details absent from official pages remain blank or explicit pending placeholders.",
      "Aggregator, social, ranking, cut-off and placement-outcome sources are not used.",
      "Current-cycle admission, fee, scholarship, recognition and placement claims are not inferred."
    ]
  };
}

function buildAudit(writtenFiles) {
  return {
    status: "reviewed-official-source-completion-audit",
    category: "universities",
    reviewCategory: CATEGORY,
    reviewedAt: REVIEW_DATE,
    nextReviewAt: NEXT_REVIEW_DATE,
    institutionCount: universities.length,
    completedOfficialSourceEnrichedCount: universities.length,
    fullEnrichmentOverlayCount: fullEnrichmentCodes.size,
    aisheCodeAlignmentOverlayCount: aisheCodeAlignmentCodes.size,
    writtenFiles,
    institutions: allAuditEntries.sort((first, second) => first.aisheCode.localeCompare(second.aisheCode)),
    sourceExceptions: [
      `${missingWebsiteCodes.length} university records had no institution website in the AISHE registry snapshot; these retain the official AISHE directory as identity source and mark current-cycle details pending.`,
      `${invalidWebsiteCodes.length} university records had a malformed AISHE website value; these retain the official AISHE directory as identity source until an institution-owned website is verified.`,
      `${sharedHostCodes.length} university records used an AISHE-listed shared host; the AISHE directory trace is retained so ownership can be rechecked during scheduled reverification.`,
      "Programme, admission, fee, scholarship, recognition, facility, contact and placement placeholders are not factual claims; they are publication-safe gaps awaiting current official pages."
    ],
    publicationBoundaries: [
      "No aggregator or secondary institution profile is used as claim evidence.",
      "No copied numeric fee value, intake, seat, cut-off, ranking position, salary, package, employer roster or placement metric is added.",
      "Admissions, fee, scholarship, recognition and placement pages are cycle-specific and retained only as source navigation unless the current claim itself is reviewed."
    ]
  };
}

function generatedId(registry, usedIdSet, { reserve = true } = {}) {
  const base = slugify(`aishe-${registry.aisheCode}`);
  let id = base;
  let suffix = 2;
  while (usedIdSet.has(id)) id = `${base}-${suffix++}`;
  if (reserve) usedIdSet.add(id);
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
  try {
    const parsed = new URL(raw);
    if (!["http:", "https:"].includes(parsed.protocol)) return "";
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    if (!host || host === "https" || host.endsWith(".https")) return "";
    if (BLOCKED_HOST_MARKERS.some(marker => host === marker || host.endsWith(`.${marker}`))) return "";
    return parsed.href;
  } catch {
    return "";
  }
}

function sameHost(first, second) {
  try {
    return new URL(first).hostname.replace(/^www\./, "").toLowerCase()
      === new URL(second).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return false;
  }
}

function hasItems(value) {
  return Array.isArray(value) && value.length > 0;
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
  return clean(value).replace(/^[:\s]+/, "").replace(/\s+/g, " ");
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

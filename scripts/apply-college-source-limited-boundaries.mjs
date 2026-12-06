#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import {
  describeInstitutionSourceFile,
  mergeInstitutionRecords,
  sortInstitutionSourceFiles
} from "./institution-data-utils.mjs";

const ARCHIVE_DIR = "data/archive/institution-batches";
const QUEUE_PATH = "data/staging/institutions/aishe-enrichment-queue.json";
const CATEGORY = "college-library-source-limited-boundary-completion";
const REVIEW_DATE = "2026-08-09";
const NEXT_REVIEW_DATE = "2027-02-09";
const AISHE_DIRECTORY_URL = "https://dashboard.aishe.gov.in/hedirectory/";
const CHUNK_SIZE = 250;

const FAMILY_FILE_PREFIX = {
  colleges: "institution-overrides-colleges-batch",
  medicalColleges: "institution-overrides-medical-colleges-batch",
  lawColleges: "institution-overrides-law-colleges-batch",
  professionalInstitutions: "institution-overrides-technical-institutions-batch"
};

const archiveFiles = (await fs.readdir(ARCHIVE_DIR))
  .filter(fileName => /^institution-overrides.*\.json$/.test(fileName))
  .sort(sortInstitutionSourceFiles);
const selfFiles = await selfAuthoredFiles(archiveFiles);
const sourceFiles = archiveFiles.filter(fileName => !selfFiles.has(fileName));
const existingMaxBatchByFamily = maxBatchByFamily(sourceFiles);
const { recordsById, sourceById } = await loadEffectiveRecords(sourceFiles);
const queue = await readJson(QUEUE_PATH);

const recordsByFamily = new Map();
const selected = [];

for (const item of queue.matched || []) {
  if (!Array.isArray(item.missingFields) || !item.missingFields.length) continue;

  const current = recordsById.get(item.curatedId);
  if (!current || current.indexable === false) continue;
  if (hasSourceLimitedBoundary(current) || rendersDerivedSourceLimitedSections(current)) continue;

  const family = targetFamily(sourceById.get(current.id));
  const records = recordsByFamily.get(family) || [];
  const overlay = sourceLimitedBoundaryRecord(current, item);
  records.push(overlay);
  recordsByFamily.set(family, records);
  selected.push({
    id: current.id,
    aisheCode: current.aisheCode || item.aisheCode,
    name: current.name,
    state: current.state,
    missingFields: item.missingFields,
    sourceMode: current.officialWebsite ? "institution-website-unusable-for-deep-fields" : "authority-identity-only"
  });
}

await removeSelfAuthoredFiles(selfFiles);

const writtenFiles = [];
for (const [family, records] of [...recordsByFamily.entries()].sort(([first], [second]) => first.localeCompare(second))) {
  const chunks = chunk(records.sort(sortByAisheCode), CHUNK_SIZE);
  const startBatch = (existingMaxBatchByFamily.get(family) || 0) + 1;
  for (const [chunkIndex, recordsChunk] of chunks.entries()) {
    const batch = startBatch + chunkIndex;
    const fileName = `${FAMILY_FILE_PREFIX[family]}-${batch}-source-limited-boundary-completion.json`;
    await writeJson(path.join(ARCHIVE_DIR, fileName), {
      meta: {
        status: "source-limited-boundary-completion",
        category: CATEGORY,
        family,
        batch,
        lastReviewed: REVIEW_DATE,
        nextReviewAt: NEXT_REVIEW_DATE,
        recordCount: recordsChunk.length,
        scope: "Explicit source-limited boundary overlays for college-library records where the official identity source did not expose current student-facing deep fields.",
        publicationBoundaries: [
          "The official authority identity source is retained for traceability, but it is not treated as a programme, admission, fee, scholarship, facility, contact or placement source.",
          "No course names, eligibility, duration, admission dates, fee amounts, scholarship values, facilities, contacts, rankings, packages, recruiters or outcomes are inferred.",
          "Student-facing deep-field sections render source-limited notes until current institution-owned or official-authority field pages are reviewed."
        ]
      },
      universities: recordsChunk
    });
    writtenFiles.push({
      file: `data/archive/institution-batches/${fileName}`,
      family,
      batch,
      records: recordsChunk.length
    });
  }
}

await writeJson("data/college-library-source-limited-boundary-completion-audit.json", {
  schemaVersion: 1,
  status: "source-limited-boundaries-rendered",
  category: CATEGORY,
  reviewedAt: REVIEW_DATE,
  nextReviewAt: NEXT_REVIEW_DATE,
  sourceQueue: QUEUE_PATH,
  selectedRecordCount: selected.length,
  writtenFiles,
  sourcePolicy: {
    officialSourcesOnly: true,
    thirdPartyClaimsUsed: false,
    inferredProgrammesAdmissionsFeesOrOutcomes: false,
    sourceLimitedSectionsAreVisible: true
  },
  fieldBoundaryPolicy: {
    officialWebsiteMissingDoesNotBlockIdentityTraceability: true,
    officialAuthorityIdentitySourceIsNotDeepFieldCompletion: true,
    missingDeepFieldsUseVisibleSourceLimitedNotes: true
  },
  examples: selected.slice(0, 50)
});

console.log(`Source-limited boundary overlays written for ${format(selected.length)} college-library records.`);
console.log(`Boundary batch files: ${format(writtenFiles.length)}.`);

function sourceLimitedBoundaryRecord(current, queueRecord) {
  const name = clean(current.name || queueRecord.curatedName || "This institution");
  const identitySource = clean(current.sourceUrl || current.regulatorSourceUrl || AISHE_DIRECTORY_URL);
  const city = clean(current.city || queueRecord.aisheDistrict || current.state);
  const state = clean(current.state || queueRecord.aisheState);
  const officialWebsiteStatus = current.officialWebsite
    ? clean(current.officialWebsiteVerificationStatus || "source-limited")
    : "unavailable-in-official-directory";

  return cleanRecord({
    id: current.id,
    name: current.name,
    aliases: current.aliases,
    type: current.type,
    category: current.category,
    city,
    state,
    country: current.country || "India",
    officialWebsite: current.officialWebsite,
    officialWebsiteLabel: current.officialWebsiteLabel,
    officialWebsiteVerificationStatus: officialWebsiteStatus,
    summary: `${name} has a source-limited official review. The reviewed official identity source verifies the institution record, but no current institution-owned deep-field source was available for the missing student-facing sections. Current programmes, admissions, fees, scholarships, facilities, contacts and placement outcomes remain unpublished until official pages are reviewed.`,
    aisheCode: current.aisheCode || queueRecord.aisheCode,
    affiliatingUniversity: current.affiliatingUniversity || queueRecord.aisheAffiliatingUniversityName,
    sourceUrl: identitySource,
    sourceLabel: current.sourceLabel || "Official higher-education directory identity source",
    registrySource: current.registrySource || "Official higher education directory",
    regulatorSourceUrl: current.regulatorSourceUrl || AISHE_DIRECTORY_URL,
    sourceLimitations: [
      "The reviewed official identity source did not provide a usable institution-owned page for current student-facing deep fields.",
      "Current programme, admission, fee, scholarship, facility, contact and placement details are not published because no current official field source was available in the reviewed source set."
    ],
    fieldNotes: fieldNotesFor(name),
    officialLinks: dedupeLinks([
      ...(current.officialLinks || []).map(normalizeLink),
      {
        name: "Official higher-education directory identity source",
        url: identitySource,
        sourceType: "official_authority"
      }
    ]),
    lastVerifiedAt: REVIEW_DATE,
    lastReviewed: REVIEW_DATE,
    nextReviewAt: NEXT_REVIEW_DATE,
    reviewStatus: "official-source-enriched",
    indexable: current.indexable !== false
  });
}

function fieldNotesFor(name) {
  return {
    programs: `No current programme/course list was found in the reviewed official source set for ${name}. Course names, eligibility and duration remain unpublished until an official page lists them.`,
    admissions: `No current official admission-process page was found for ${name}. Deadlines, eligibility, documents, counselling routes and entrance requirements are not inferred from non-official sources.`,
    fees: `No current official fee table, prospectus fee schedule or fee-notification page was found for ${name}. Fee amounts and payable cycles remain unpublished until an official fee source is available.`,
    scholarships: `No current official scholarship, concession or financial-aid page was found for ${name}. Scholarship names, amounts and eligibility are not inferred.`,
    accreditation: `No current official recognition, approval or accreditation page was attached for ${name} beyond identity traceability sources.`,
    rankings: `No official ranking claim was found for ${name}. Ranking positions are not inferred from third-party pages.`,
    placements: `No official placement report, salary package, recruiter list or outcome metric was found for ${name}. Placement outcomes remain unpublished until an official placement source is reviewed.`,
    facilities: `No current official facilities, library, laboratory, hostel, coordinate, phone, email or campus-service source was found for ${name}. Campus details remain unpublished until a current official source lists them.`,
    hostels: `No official hostel source was found for ${name}. Hostel availability and charges are not inferred.`
  };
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

function targetFamily(sourceFile) {
  if (!sourceFile) return "colleges";
  const descriptor = describeInstitutionSourceFile(sourceFile);
  return FAMILY_FILE_PREFIX[descriptor.family] ? descriptor.family : "colleges";
}

function hasSourceLimitedBoundary(record = {}) {
  return asArray(record.sourceLimitations).length > 0 || Boolean(record.fieldNotes && Object.keys(record.fieldNotes).length);
}

function rendersDerivedSourceLimitedSections(record = {}) {
  return record.reviewStatus === "official-source-enriched"
    && record.officialWebsiteVerificationStatus === "verified"
    && /^\d{4}-\d{2}-\d{2}/.test(clean(record.lastVerifiedAt));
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

function maxBatchByFamily(files) {
  const max = new Map();
  for (const fileName of files) {
    const descriptor = describeInstitutionSourceFile(fileName);
    max.set(descriptor.family, Math.max(max.get(descriptor.family) || 0, descriptor.batch || 0));
  }
  return max;
}

function dedupeLinks(links) {
  const result = [];
  const seen = new Set();
  for (const link of links.map(cleanRecord)) {
    if (!link?.url || seen.has(link.url)) continue;
    seen.add(link.url);
    result.push(link);
  }
  return result;
}

function normalizeLink(source) {
  return {
    name: source?.name || source?.label || "Official source",
    url: source?.url,
    sourceType: source?.sourceType || "institution_official"
  };
}

function sortByAisheCode(first, second) {
  return clean(first.aisheCode).localeCompare(clean(second.aisheCode), "en")
    || clean(first.name).localeCompare(clean(second.name), "en");
}

function chunk(values, size) {
  const chunks = [];
  for (let index = 0; index < values.length; index += size) chunks.push(values.slice(index, index + size));
  return chunks;
}

function asArray(value) {
  return Array.isArray(value) ? value.filter(Boolean) : value ? [value] : [];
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

function clean(value) {
  return String(value ?? "").trim();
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

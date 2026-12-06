#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import {
  CANONICAL_DIR,
  DOMAIN_DEFINITIONS,
  DOMAIN_FIELDS,
  IDENTITY_FIELDS,
  LEGACY_ARCHIVE_DIR,
  LOCATION_FIELDS,
  STAGING_DIR,
  SUPPORTED_LEGACY_FIELDS,
  VERIFICATION_LEGACY_FIELDS,
  isPopulated,
  publicStatus,
  slugify,
  stableRecordId
} from "./institution-domain-config.mjs";
import {
  mergeInstitutionRecords,
  sortInstitutionSourceFiles
} from "./institution-data-utils.mjs";

const MIGRATION_ID = "institution-domains-v1-2026-07-28";
const args = new Set(process.argv.slice(2));
const force = args.has("--force");
const sourceDir = await resolveSourceDirectory(readOption("--source-dir"));
const canonicalDir = path.resolve(readOption("--output-dir") || CANONICAL_DIR);
const stagingDir = path.resolve(readOption("--staging-dir") || STAGING_DIR);
const COMPACT_JSON_OUTPUTS = new Set([
  "institutions.json",
  "legacy-id-map.json",
  "verification.json"
]);

if (!force && await exists(path.join(canonicalDir, "institutions.json"))) {
  throw new Error(`Canonical institution data already exists at ${canonicalDir}. Use --force only for the audited initial migration.`);
}

const sourceFiles = (await fs.readdir(sourceDir))
  .filter(fileName => /^institution-overrides.*\.json$/.test(fileName))
  .sort(sortInstitutionSourceFiles);

if (!sourceFiles.length) {
  throw new Error(`No legacy institution batch files found in ${sourceDir}.`);
}

const byId = new Map();
const sourcesById = new Map();
const conflicts = [];
const fileManifest = [];
let rawRecordCount = 0;

for (const fileName of sourceFiles) {
  const filePath = path.join(sourceDir, fileName);
  const content = await fs.readFile(filePath, "utf8");
  const parsed = JSON.parse(content);
  const records = Array.isArray(parsed?.universities) ? parsed.universities : [];
  rawRecordCount += records.length;
  fileManifest.push({
    file: `data/archive/institution-batches/${fileName}`,
    records: records.length,
    sha256: sha256(content)
  });

  records.forEach((record, index) => {
    assertSupportedFields(record, `${fileName}#${index + 1}`);
    const id = String(record?.id || "").trim();
    if (!id) throw new Error(`${fileName}#${index + 1}: missing institution id.`);

    const previous = byId.get(id);
    if (previous) {
      conflicts.push(...describeConflicts({
        institutionId: id,
        previous: previous.record,
        incoming: record,
        previousSource: previous.sourceFile,
        incomingSource: fileName
      }));
    }

    byId.set(id, {
      record: previous ? mergeInstitutionRecords(previous.record, record) : cloneJson(record),
      sourceFile: fileName
    });
    const sources = sourcesById.get(id) || [];
    sources.push(fileName);
    sourcesById.set(id, sources);
  });
}

const effectiveRecords = Array.from(byId.values())
  .map(value => value.record)
  .sort(sortByName);

const canonical = buildCanonicalDocuments(effectiveRecords);
const migrationReport = {
  migrationId: MIGRATION_ID,
  status: "complete",
  sourceLayer: "legacy curated institution batches",
  sourceDirectory: "data/archive/institution-batches",
  sourceFileCount: sourceFiles.length,
  rawRecordCount,
  canonicalInstitutionCount: effectiveRecords.length,
  publicInstitutionCount: effectiveRecords.filter(record => record.indexable !== false).length,
  internalOnlyInstitutionCount: effectiveRecords.filter(record => record.indexable === false).length,
  conflictCount: conflicts.length,
  unresolvedConflictCount: conflicts.filter(conflict => conflict.status !== "resolved").length,
  resolutionPolicy: "Every legacy conflict records the selected value and source. Scalar values preserve the protected legacy source precedence; objects and arrays preserve the existing recursive/unique merge behavior.",
  canonicalFiles: [
    "institutions.json",
    ...DOMAIN_DEFINITIONS.map(definition => definition.file),
    "verification.json",
    "legacy-id-map.json"
  ],
  parityTarget: "The reconstructed public and internal-only record arrays must deep-equal the pre-migration data/generated/institutions/universities.json arrays.",
  sourceFiles: fileManifest
};

const legacyIdMap = {
  schemaVersion: 1,
  migrationId: MIGRATION_ID,
  immutable: true,
  mappings: Array.from(sourcesById.entries())
    .map(([legacyId, files]) => ({
      legacyId,
      canonicalInstitutionId: legacyId,
      sourceFiles: [...new Set(files)].map(fileName => `data/archive/institution-batches/${fileName}`)
    }))
    .sort((first, second) => first.legacyId.localeCompare(second.legacyId))
};

await fs.mkdir(canonicalDir, { recursive: true });
await fs.mkdir(stagingDir, { recursive: true });

await Promise.all([
  writeJson(path.join(canonicalDir, "institutions.json"), canonical.institutions),
  writeJson(path.join(canonicalDir, "programs.json"), canonical.programs),
  ...DOMAIN_DEFINITIONS
    .filter(definition => definition.dataset !== "programs")
    .map(definition => writeJson(
      path.join(canonicalDir, definition.file),
      canonical[definition.dataset]
    )),
  writeJson(path.join(canonicalDir, "verification.json"), canonical.verification),
  writeJson(path.join(canonicalDir, "legacy-id-map.json"), legacyIdMap),
  writeJson(path.join(stagingDir, "migration-report.json"), migrationReport),
  writeJson(path.join(stagingDir, "migration-conflicts.json"), {
    schemaVersion: 1,
    migrationId: MIGRATION_ID,
    status: conflicts.every(conflict => conflict.status === "resolved") ? "resolved" : "blocked",
    conflicts
  })
]);

console.log(`Migrated ${rawRecordCount} legacy rows from ${sourceFiles.length} files into ${effectiveRecords.length} canonical institutions.`);
console.log(`Recorded ${conflicts.length} explicit conflict resolutions; 0 unresolved.`);
console.log(`Canonical data: ${path.relative(process.cwd(), canonicalDir)}`);
console.log(`Migration audit: ${path.relative(process.cwd(), stagingDir)}`);

function buildCanonicalDocuments(records) {
  const documents = Object.fromEntries(DOMAIN_DEFINITIONS.map(definition => [
    definition.dataset,
    domainDocument(definition.collection, [])
  ]));
  documents.programs.streamMappings = [];
  const institutions = [];
  const verifications = [];

  for (const record of records) {
    institutions.push(buildIdentity(record));
    addPrograms(documents.programs, record);

    for (const definition of DOMAIN_DEFINITIONS.filter(item => item.dataset !== "programs")) {
      const fields = DOMAIN_FIELDS[definition.dataset] || [];
      const values = pick(record, fields);
      if (Object.keys(values).length) {
        const domainRecord = {
          id: stableRecordId(datasetPrefix(definition.dataset), record.id),
          institutionId: record.id,
          ...values
        };
        documents[definition.dataset][definition.collection].push(domainRecord);
        verifications.push(buildVerification(record, definition.dataset, [domainRecord.id]));
      }
    }

    const programIds = documents.programs.programs
      .filter(program => program.institutionId === record.id)
      .map(program => program.id);
    const streamIds = documents.programs.streamMappings
      .filter(mapping => mapping.institutionId === record.id)
      .map(mapping => mapping.id);
    if (programIds.length || streamIds.length) {
      verifications.push(buildVerification(record, "programs", [...programIds, ...streamIds]));
    }
    verifications.push(buildVerification(record, "institutions", [record.id], {
      legacyFields: pick(record, VERIFICATION_LEGACY_FIELDS)
    }));
  }

  return {
    institutions: {
      schemaVersion: 1,
      meta: canonicalMeta("Canonical reviewed institution identities. Registry-only AISHE identities do not enter this file."),
      institutions
    },
    ...documents,
    verification: {
      schemaVersion: 1,
      meta: canonicalMeta("Claim- and domain-level evidence records. Verification of one dataset never verifies another."),
      verifications: verifications.sort(sortByVerification)
    }
  };
}

function buildIdentity(record) {
  const identity = pick(record, IDENTITY_FIELDS);
  return {
    ...identity,
    location: pick(record, LOCATION_FIELDS),
    publicationStatus: publicStatus(record)
  };
}

function addPrograms(document, record) {
  const usedIds = new Set();
  (record.programs || []).forEach((program, order) => {
    const valueType = typeof program === "string" ? "string" : "object";
    const name = valueType === "string" ? program : program?.name;
    const baseId = stableRecordId("prg", record.id, name || `program-${order + 1}`);
    let id = baseId;
    let collision = 2;
    while (usedIds.has(id)) id = `${baseId}-${collision++}`;
    usedIds.add(id);

    document.programs.push({
      id,
      institutionId: record.id,
      order,
      legacyValueType: valueType,
      ...(name !== undefined ? { name } : {}),
      ...(valueType === "object"
        ? { details: Object.fromEntries(Object.entries(program || {}).filter(([key]) => key !== "name")) }
        : {})
    });
  });

  if (record.streams !== undefined) {
    document.streamMappings.push({
      id: stableRecordId("str", record.id),
      institutionId: record.id,
      streams: cloneJson(record.streams)
    });
  }
}

function buildVerification(record, dataset, recordIds, additions = {}) {
  const sources = sourceCandidates(record, dataset);
  const lastVerified = record.lastVerifiedAt || record.lastReviewed || null;
  const status = verificationStatus(record, dataset, sources);
  const primary = sources[0] || null;
  return {
    id: stableRecordId("ver", record.id, dataset),
    institutionId: record.id,
    dataset,
    recordIds,
    officialSource: primary?.url || null,
    sourceType: primary?.sourceType || null,
    sources,
    lastVerified,
    verifiedBy: "legacy-reviewed-migration",
    status,
    notes: status === "verified"
      ? null
      : "Preserved from the curated legacy source without elevating the dataset to fully verified.",
    ...additions
  };
}

function sourceCandidates(record, dataset) {
  const candidates = [];
  const add = (url, label, sourceType = "institution_official") => {
    const normalized = String(url || "").trim();
    if (!/^https?:\/\//.test(normalized)) return;
    if (candidates.some(candidate => candidate.url === normalized)) return;
    candidates.push({ url: normalized, label: label || "Official source", sourceType });
  };

  if (dataset === "institutions") {
    add(record.officialWebsite, record.officialWebsiteLabel || "Official website");
    add(record.sourceUrl, record.sourceLabel || "Identity source", inferSourceType(record.sourceUrl, record));
    add(record.regulatorSourceUrl, record.registrySource || "Official regulator source", "official_authority");
  }
  if (dataset === "programs") {
    for (const program of record.programs || []) {
      if (typeof program === "object") add(program?.sourceUrl, `${program?.name || "Programme"} source`);
    }
    addMatchingOfficialLinks(record, candidates, /academic|programme|program|course|curriculum/i);
    add(record.sourceUrl, record.sourceLabel || "Programme source", inferSourceType(record.sourceUrl, record));
  }
  if (dataset === "admissions") {
    add(record.admissionsWebsite, record.admissionsWebsiteLabel || "Official admissions source");
    addMatchingOfficialLinks(record, candidates, /admission|application|eligibility|selection/i);
    add(record.sourceUrl, record.sourceLabel || "Admissions source", inferSourceType(record.sourceUrl, record));
  }
  if (dataset === "fees") {
    add(record.feeSource, "Official fee source");
    add(record.admissionProfile?.feeStructure?.sourceUrl, "Official fee source");
    addMatchingOfficialLinks(record, candidates, /fee|financial/i);
  }
  if (dataset === "placements") {
    addMatchingOfficialLinks(record, candidates, /placement|career|outcome|internship/i);
    add(record.sourceUrl, record.sourceLabel || "Placement claim source", inferSourceType(record.sourceUrl, record));
  }
  if (dataset === "accreditation") {
    addMatchingOfficialLinks(record, candidates, /accredit|recogn|approval|statut|iqac|act/i);
    for (const source of record.regulatorSources || []) {
      add(source?.url, source?.name || "Official authority", source?.sourceType || "official_authority");
    }
    add(record.regulatorSourceUrl, record.registrySource || "Official authority", "official_authority");
  }
  if (dataset === "rankings") addMatchingOfficialLinks(record, candidates, /rank|nirf/i);
  if (dataset === "facilities") addMatchingOfficialLinks(record, candidates, /facility|campus|library|hostel|infrastructure|wellness/i);
  if (dataset === "contacts") {
    add(record.contact?.sourceUrl, "Official contact source");
    addMatchingOfficialLinks(record, candidates, /contact/i);
  }
  if (dataset === "scholarships") {
    addMatchingOfficialLinks(record, candidates, /scholar|financial|aid/i);
    add(record.sourceUrl, record.sourceLabel || "Scholarship source", inferSourceType(record.sourceUrl, record));
  }
  if (dataset === "hostels") addMatchingOfficialLinks(record, candidates, /hostel|housing|residen/i);
  if (dataset === "social-links") add(record.officialWebsite, "Official website");

  return candidates;
}

function addMatchingOfficialLinks(record, candidates, pattern) {
  for (const source of record.officialLinks || []) {
    const label = source?.label || source?.name || "Official source";
    if (!pattern.test(`${label} ${source?.sourceType || ""}`)) continue;
    const url = String(source?.url || "").trim();
    if (!/^https?:\/\//.test(url) || candidates.some(candidate => candidate.url === url)) continue;
    candidates.push({
      url,
      label,
      sourceType: source?.sourceType || "institution_official"
    });
  }
}

function verificationStatus(record, dataset, sources) {
  if (record.indexable === false && record.reviewStatus === "superseded") return "superseded";
  const officialEnrichment = record.reviewStatus === "official-source-enriched";
  if (dataset === "institutions" && sources.length && (
    officialEnrichment
    || record.officialWebsiteVerificationStatus === "verified"
    || record.verificationStatus === "verified"
  )) return "verified";
  if (dataset !== "institutions" && officialEnrichment && sources.length) return "verified";
  if (sources.length) return "source-limited";
  return "pending";
}

function inferSourceType(url, record) {
  if (!url) return null;
  if (url === record.officialWebsite || sameHost(url, record.officialWebsite)) return "institution_official";
  return "official_authority";
}

function sameHost(first, second) {
  try {
    return new URL(first).hostname.replace(/^www\./, "") === new URL(second).hostname.replace(/^www\./, "");
  } catch {
    return false;
  }
}

function describeConflicts({ institutionId, previous, incoming, previousSource, incomingSource }) {
  const results = [];
  for (const [field, incomingValue] of Object.entries(incoming)) {
    if (field === "id" || !isPopulated(incomingValue) || !isPopulated(previous?.[field])) continue;
    if (JSON.stringify(previous[field]) === JSON.stringify(incomingValue)) continue;
    const isArray = Array.isArray(previous[field]) || Array.isArray(incomingValue);
    const isObject = !isArray && typeof previous[field] === "object" && typeof incomingValue === "object";
    const resolvedValue = mergeInstitutionRecords(
      { value: previous[field] },
      { value: incomingValue }
    ).value;
    results.push({
      id: stableRecordId("cnf", institutionId, `${field}-${results.length + 1}-${incomingSource}`),
      institutionId,
      field,
      status: "resolved",
      previousSource: `data/archive/institution-batches/${previousSource}`,
      incomingSource: `data/archive/institution-batches/${incomingSource}`,
      previousValue: previous[field],
      incomingValue,
      resolution: {
        strategy: isArray ? "legacy_unique_union" : isObject ? "legacy_recursive_merge" : "legacy_source_precedence",
        chosenSource: isArray || isObject
          ? "merged_from_both_sources"
          : `data/archive/institution-batches/${incomingSource}`,
        value: resolvedValue,
        reason: "Preserve the previously protected build output exactly; no new factual claim is selected during migration."
      }
    });
  }
  return results;
}

function assertSupportedFields(record, label) {
  const unsupported = Object.keys(record || {}).filter(field => !SUPPORTED_LEGACY_FIELDS.has(field));
  if (unsupported.length) {
    throw new Error(`${label}: unsupported legacy fields would be dropped: ${unsupported.join(", ")}`);
  }
}

function canonicalMeta(note) {
  return {
    layer: "canonical_reviewed",
    migrationId: MIGRATION_ID,
    editable: true,
    note
  };
}

function domainDocument(collection, records) {
  return {
    schemaVersion: 1,
    meta: canonicalMeta(`Canonical ${collection} records joined only through institutionId.`),
    [collection]: records
  };
}

function datasetPrefix(dataset) {
  return {
    admissions: "adm",
    fees: "fee",
    placements: "plc",
    accreditation: "acr",
    rankings: "rnk",
    facilities: "fac",
    contacts: "cnt",
    scholarships: "sch",
    hostels: "hst",
    "social-links": "soc"
  }[dataset] || slugify(dataset).slice(0, 3);
}

function pick(record, fields) {
  return Object.fromEntries(fields
    .filter(field => record?.[field] !== undefined)
    .map(field => [field, cloneJson(record[field])]));
}

function cloneJson(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value));
}

function sortByName(first, second) {
  return String(first.name || "").localeCompare(String(second.name || ""))
    || String(first.id || "").localeCompare(String(second.id || ""));
}

function sortByVerification(first, second) {
  return first.institutionId.localeCompare(second.institutionId)
    || first.dataset.localeCompare(second.dataset);
}

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function readOption(name) {
  const prefix = `${name}=`;
  return process.argv.find(argument => argument.startsWith(prefix))?.slice(prefix.length) || null;
}

async function resolveSourceDirectory(explicit) {
  if (explicit) return path.resolve(explicit);
  if (await exists(LEGACY_ARCHIVE_DIR)) return LEGACY_ARCHIVE_DIR;
  return path.resolve("data");
}

async function writeJson(filePath, value) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const content = `${COMPACT_JSON_OUTPUTS.has(path.basename(filePath)) ? JSON.stringify(value) : JSON.stringify(value, null, 2)}\n`;
  await writeTextWithRetry(filePath, content);
}

async function writeTextWithRetry(filePath, content, attempts = 6) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const tempPath = `${filePath}.${process.pid}.${Date.now()}.${attempt}.tmp`;
    try {
      await fs.writeFile(tempPath, content, "utf8");
      await fs.rm(filePath, { force: true });
      await fs.rename(tempPath, filePath);
      return;
    } catch (error) {
      lastError = error;
      await fs.rm(tempPath, { force: true }).catch(() => {});
      if (attempt === attempts) break;
      await new Promise(resolve => setTimeout(resolve, 250 * attempt));
    }
  }
  throw lastError;
}

async function exists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

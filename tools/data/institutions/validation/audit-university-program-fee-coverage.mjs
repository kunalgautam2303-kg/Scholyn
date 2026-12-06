#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import {
  CANONICAL_DIR,
  REGISTRY_DIR,
  ROOT_DIR,
  STAGING_DIR
} from "./institution-domain-config.mjs";

const OUTPUT_PATH = process.env.SCHOLYN_UNIVERSITY_PROGRAM_FEE_AUDIT_OUTPUT
  || path.join(STAGING_DIR, "university-program-fee-coverage.json");
const REVIEW_DATE = process.env.SCHOLYN_UNIVERSITY_PROGRAM_FEE_AUDIT_DATE || "2026-08-16";
const AISHE_DIRECTORY_URL = "https://dashboard.aishe.gov.in/hedirectory/";
const strict = process.argv.includes("--strict");
const checkOnly = process.argv.includes("--check");

const [
  registryRows,
  institutionsDocument,
  programsDocument,
  feesDocument,
  admissionsDocument
] = await Promise.all([
  readJson(path.join(REGISTRY_DIR, "aishe", "search-index.json")),
  readJson(path.join(CANONICAL_DIR, "institutions.json")),
  readJson(path.join(CANONICAL_DIR, "programs.json")),
  readJson(path.join(CANONICAL_DIR, "fees.json")),
  readJson(path.join(CANONICAL_DIR, "admissions.json"))
]);

const institutions = institutionsDocument.institutions || [];
const programs = programsDocument.programs || [];
const fees = feesDocument.fees || [];
const admissions = admissionsDocument.admissions || [];
const institutionsByAisheCode = new Map(institutions
  .filter(institution => institution?.aisheCode)
  .map(institution => [String(institution.aisheCode).toUpperCase(), institution]));
const programsByInstitution = groupBy(programs, program => program.institutionId);
const feesByInstitution = new Map(fees.map(record => [record.institutionId, record]));
const admissionsByInstitution = new Map(admissions.map(record => [record.institutionId, record]));
const universityRows = registryRows
  .filter(row => row?.[4] === "universities" || /^U-\d+$/i.test(String(row?.[0] || "")))
  .map(registryRecord)
  .sort(compareAisheRecords);

const rows = universityRows.map(row => auditUniversity(row, institutionsByAisheCode.get(row.aisheCode)));
const summary = buildSummary(rows);
const output = {
  schemaVersion: 1,
  status: summary.strictCompletion.remaining === 0
    ? "complete"
    : "incomplete-official-source-program-fee-coverage",
  generatedAt: REVIEW_DATE,
  generatedBy: "scripts/audit-university-program-fee-coverage.mjs",
  scope: {
    category: "AISHE university-level institutions first",
    sourceRegistry: "data/registry/aishe/search-index.json",
    totalUniversities: universityRows.length,
    authorityUrl: AISHE_DIRECTORY_URL
  },
  sourcePolicy: {
    officialSourcesOnly: true,
    noInferredCourseLists: true,
    noInferredFeeAmounts: true,
    feeAmountsRequireCurrentOfficialFeeTable: true,
    durationRequiresProgrammeOrOfficialCourseSource: true
  },
  studentPublicationRule: {
    canGoLiveWhen: "Verified institution identity plus at least one real non-placeholder offered programme/course.",
    optionalFieldsDoNotBlockProfile: [
      "fees",
      "placements",
      "scholarships",
      "hostel",
      "facilities",
      "contact details beyond city/state"
    ],
    internalEvidenceOnly: [
      "record ids",
      "sourceType",
      "verifiedBy",
      "reviewStatus",
      "nextReviewAt",
      "migration and conflict notes",
      "raw source records"
    ]
  },
  completionDefinition: {
    programmeNames: "At least one real non-placeholder and non-generic programme/course row is present for the university.",
    durations: "At least one programme row has an official duration field; full programme-by-programme duration coverage is tracked per row.",
    feeSource: "An official fee source URL is attached in the canonical fees domain or in an official admissions feeStructure source.",
    itemizedFees: "At least one feeStructure.items row with a numeric INR/Rs/rupee amount is attached from an official fee source."
  },
  summary,
  rows
};

if (checkOnly) {
  const previous = await readJsonIfExists(OUTPUT_PATH);
  if (!previous || !isDeepStrictEqual(previous, output)) {
    console.error(`${relative(OUTPUT_PATH)} is stale. Run node scripts/audit-university-program-fee-coverage.mjs.`);
    process.exit(1);
  }
} else {
  await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await writeJsonIfChanged(OUTPUT_PATH, output);
}

if (strict && summary.strictCompletion.remaining > 0) {
  console.error(`University programme-fee coverage is incomplete: ${summary.strictCompletion.remaining} of ${summary.totalUniversities} university records still need verified programme, duration and itemized fee coverage.`);
  process.exit(1);
}

console.log(`University programme-fee audit: ${summary.totalUniversities} AISHE universities; ${summary.strictCompletion.complete} complete; ${summary.strictCompletion.remaining} remaining.`);
console.log(`Student-publishable profiles: ${summary.publicationReadiness.publishable}; needs programme rows before publication: ${summary.publicationReadiness.needsProgrammeRows}.`);
console.log(`Named programmes: ${summary.coverage.universitiesWithNamedProgrammes}; durations: ${summary.coverage.universitiesWithAnyDuration}; fee sources: ${summary.coverage.universitiesWithFeeSource}; itemized fee tables: ${summary.coverage.universitiesWithItemizedFees}.`);

function auditUniversity(registry, institution) {
  const institutionId = institution?.id || "";
  const programRows = institutionId ? programsByInstitution.get(institutionId) || [] : [];
  const feeRecord = institutionId ? feesByInstitution.get(institutionId) || null : null;
  const admissionRecord = institutionId ? admissionsByInstitution.get(institutionId) || null : null;
  const namedPrograms = reviewedProgrammeRows(programRows);
  const durationPrograms = namedPrograms.filter(program => clean(program?.details?.duration));
  const programRowsMissingDuration = namedPrograms
    .filter(program => !clean(program?.details?.duration))
    .map(program => clean(program.name))
    .filter(Boolean);
  const feeStructure = feeRecord?.feeStructure || admissionRecord?.admissionProfile?.feeStructure || null;
  const feeSource = firstSafeUrl(
    feeRecord?.feeSource,
    feeStructure?.sourceUrl
  );
  const feeItems = asArray(feeStructure?.items).filter(item => hasVerifiedFeeAmount(item?.amount));
  const missing = [];

  if (!institutionId) missing.push("canonicalUniversityRecord");
  if (!namedPrograms.length) missing.push("programmeNames");
  if (!durationPrograms.length) missing.push("programmeDurations");
  if (!feeSource) missing.push("feeSource");
  if (!feeItems.length) missing.push("itemizedFeeStructure");

  return {
    aisheCode: registry.aisheCode,
    institutionId,
    name: institution?.name || registry.name,
    state: registry.state,
    district: registry.district,
    institutionType: registry.institutionType,
    officialWebsite: institution?.officialWebsite || registry.website || "",
    programmeSourceExamples: programRows
      .map(program => clean(program?.details?.sourceUrl))
      .filter(Boolean)
      .slice(0, 3),
    feeSource,
    feeStructureTitle: clean(feeStructure?.title),
    counts: {
      programmeRows: programRows.length,
      namedProgrammeRows: namedPrograms.length,
      durationRows: durationPrograms.length,
      programmeRowsMissingDuration: programRowsMissingDuration.length,
      feeItems: feeItems.length,
      unverifiedFeeRows: asArray(feeStructure?.items).length - feeItems.length
    },
    examples: {
      programmes: namedPrograms.map(program => clean(program.name)).filter(Boolean).slice(0, 8),
      programmesMissingDuration: programRowsMissingDuration.slice(0, 8),
      feeItems: feeItems.map(item => [item.program, item.amount].filter(Boolean).join(" - ")).filter(Boolean).slice(0, 5)
    },
    missing,
    studentPublicationStatus: institutionId && namedPrograms.length ? "publishable" : "programme-enrichment-needed",
    completionStatus: missing.length ? "incomplete" : "complete",
    nextAction: nextAction(missing)
  };
}

function buildSummary(rows) {
  const complete = rows.filter(row => row.completionStatus === "complete").length;
  return {
    totalUniversities: rows.length,
    strictCompletion: {
      complete,
      remaining: rows.length - complete
    },
    publicationReadiness: {
      publishable: rows.filter(row => row.studentPublicationStatus === "publishable").length,
      needsProgrammeRows: rows.filter(row => row.studentPublicationStatus !== "publishable").length
    },
    coverage: {
      canonicalMatches: rows.filter(row => row.institutionId).length,
      studentPublishableProfiles: rows.filter(row => row.institutionId && row.counts.namedProgrammeRows > 0).length,
      universitiesWithNamedProgrammes: rows.filter(row => row.counts.namedProgrammeRows > 0).length,
      universitiesWithAnyDuration: rows.filter(row => row.counts.durationRows > 0).length,
      universitiesWithAllNamedProgrammesHavingDuration: rows.filter(row => row.counts.namedProgrammeRows > 0 && row.counts.programmeRowsMissingDuration === 0).length,
      universitiesWithFeeSource: rows.filter(row => safeUrl(row.feeSource)).length,
      universitiesWithItemizedFees: rows.filter(row => row.counts.feeItems > 0).length
    },
    missingFieldCounts: countMissing(rows),
    byState: summarizeBy(rows, row => row.state || "State not listed"),
    byInstitutionType: summarizeBy(rows, row => row.institutionType || "Type not listed")
  };
}

function countMissing(rows) {
  const counts = {};
  for (const row of rows) {
    for (const field of row.missing) counts[field] = (counts[field] || 0) + 1;
  }
  return counts;
}

function summarizeBy(rows, selector) {
  return Object.fromEntries([...groupBy(rows, selector).entries()]
    .sort(([first], [second]) => first.localeCompare(second, "en"))
    .map(([label, records]) => [
      label,
      {
        total: records.length,
        complete: records.filter(row => row.completionStatus === "complete").length,
        namedProgrammes: records.filter(row => row.counts.namedProgrammeRows > 0).length,
        durations: records.filter(row => row.counts.durationRows > 0).length,
        feeSources: records.filter(row => safeUrl(row.feeSource)).length,
        itemizedFees: records.filter(row => row.counts.feeItems > 0).length
      }
    ]));
}

function nextAction(missing) {
  if (missing.includes("canonicalUniversityRecord")) return "Create or align the canonical university record from the AISHE registry identity.";
  if (missing.includes("programmeNames")) return "Review the official programmes, courses or academics page and add source-backed programme rows.";
  if (missing.includes("programmeDurations")) return "Add official duration values from programme pages, prospectus or admission brochure.";
  if (missing.includes("feeSource")) return "Attach the institution-owned official fee page, fee PDF, prospectus or admission brochure.";
  if (missing.includes("itemizedFeeStructure")) return "Extract programme-wise fee items from the current official fee table without inferring missing amounts.";
  return "Keep under scheduled review for the next admission cycle.";
}

function registryRecord(row) {
  return {
    aisheCode: clean(row?.[0]).toUpperCase(),
    name: clean(row?.[1]),
    state: clean(row?.[2]),
    district: clean(row?.[3]),
    institutionType: clean(row?.[5]),
    website: clean(row?.[6])
  };
}

function compareAisheRecords(first, second) {
  return first.aisheCode.localeCompare(second.aisheCode, "en", { numeric: true })
    || first.name.localeCompare(second.name, "en");
}

function isPlaceholderProgram(program) {
  return /programme details will be added soon|program details will be added soon|course details will be added soon/i.test(clean(program?.name));
}

function reviewedProgrammeRows(programRows) {
  return programRows
    .filter(program => !isPlaceholderProgram(program))
    .filter(program => !isGenericProgramBucket(program));
}

function isDetailedProgram(program) {
  return Boolean(program?.details?.duration || program?.details?.programCode || program?.details?.sourceUrl);
}

function isGenericProgramBucket(program) {
  return /\b(?:programmes?|courses?)\b/i.test(clean(program?.name));
}

function safeUrl(value) {
  const text = clean(value);
  if (!/^https?:\/\//i.test(text)) return "";
  try {
    return new URL(text).href;
  } catch {
    return "";
  }
}

function firstSafeUrl(...values) {
  for (const value of values) {
    const url = safeUrl(value);
    if (url) return url;
  }
  return "";
}

function hasVerifiedFeeAmount(value) {
  const text = clean(value);
  if (!text || /not\s+verified|to\s+be\s+verified|verify\s+from\s+official/i.test(text)) return false;
  return /(?:₹|Rs\.?|INR)\s*\d/i.test(text) || /\b\d{1,3}(?:,\d{2,3})+(?:\.\d{1,2})?\b/.test(text);
}

function asArray(value) {
  return Array.isArray(value) ? value : value ? [value] : [];
}

function groupBy(items, selector) {
  const map = new Map();
  for (const item of items) {
    const key = selector(item);
    map.set(key, [...(map.get(key) || []), item]);
  }
  return map;
}

async function readJson(filePath) {
  return JSON.parse(await fs.readFile(filePath, "utf8"));
}

async function readJsonIfExists(filePath) {
  try {
    return await readJson(filePath);
  } catch {
    return null;
  }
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

function clean(value) {
  return String(value ?? "").trim();
}

function relative(filePath) {
  return path.relative(ROOT_DIR, filePath).replaceAll(path.sep, "/");
}

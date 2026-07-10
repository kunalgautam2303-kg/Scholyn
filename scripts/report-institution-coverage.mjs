import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  describeInstitutionSourceFile,
  resolveStableGeneratedAt,
  sortInstitutionSourceFiles
} from "./institution-data-utils.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const dataDir = path.join(rootDir, "data");
const outputPath = path.join(dataDir, "institution-coverage-report.json");
const masterPath = path.join(dataDir, "universities.json");

const sourceFiles = readdirSync(dataDir)
  .filter(fileName => /^institution-overrides.*\.json$/.test(fileName))
  .sort(sortInstitutionSourceFiles);

const sourceRecords = [];
const sourceFileStats = [];
const idSources = new Map();

for (const fileName of sourceFiles) {
  const filePath = path.join(dataDir, fileName);
  const parsed = JSON.parse(readFileSync(filePath, "utf8"));
  const records = Array.isArray(parsed.universities) ? parsed.universities : [];
  const descriptor = describeInstitutionSourceFile(fileName);

  sourceFileStats.push({
    file: fileName,
    count: records.length,
    status: parsed.meta?.status || "unknown",
    category: parsed.meta?.category || inferCategory(fileName),
    sourceFamily: descriptor.family,
    mergePriority: descriptor.priority,
    batch: descriptor.batch
  });

  records.forEach(record => {
    if (!record?.id) return;
    sourceRecords.push({ ...record, sourceFile: fileName });
    const sources = idSources.get(record.id) || [];
    sources.push(fileName);
    idSources.set(record.id, sources);
  });
}

const master = existsSync(masterPath) ? JSON.parse(readFileSync(masterPath, "utf8")) : null;
const previousReport = readExistingReport();
const publicMasterRecords = Array.isArray(master?.universities) ? master.universities : [];
const internalOnlyMasterRecords = Array.isArray(master?.internalOnlyUniversities) ? master.internalOnlyUniversities : [];
const duplicateIds = Array.from(idSources.entries())
  .filter(([, sources]) => new Set(sources).size > 1)
  .map(([id, sources]) => ({ id, sources: Array.from(new Set(sources)).sort(sortInstitutionSourceFiles) }))
  .sort((a, b) => a.id.localeCompare(b.id));

const report = {
  status: "active",
  generatedAt: "",
  generatedBy: "scripts/report-institution-coverage.mjs",
  mergePolicy: master?.meta?.mergePolicy || "See scripts/institution-data-utils.mjs",
  sourceFileCount: sourceFiles.length,
  rawSourceRecordCount: sourceRecords.length,
  uniqueSourceRecordCount: idSources.size,
  publicMasterRecordCount: publicMasterRecords.length,
  internalOnlyMasterRecordCount: internalOnlyMasterRecords.length,
  duplicateIdCount: duplicateIds.length,
  sourceFiles: sourceFileStats,
  byState: countBy(publicMasterRecords, item => item.state || "Unknown"),
  byType: countBy(publicMasterRecords, item => item.type || "Unknown"),
  byCategory: countBy(publicMasterRecords, item => item.category || "Uncategorised"),
  byReviewStatus: countBy(publicMasterRecords, item => item.reviewStatus || "unknown"),
  byIndexableFlag: {
    public: publicMasterRecords.length,
    internalOnly: internalOnlyMasterRecords.length
  },
  duplicateIds,
  notes: [
    "Counts are generated from curated institution override files and the generated master data file.",
    "Public master records are eligible for public directory and sitemap use unless later blocked by SEO quality rules.",
    "Internal-only records are preserved for coverage tracking but should not create public pages.",
    "Source-limited records still need official programme, admission, fee, accreditation, seat and outcome-source enrichment.",
    "Generic registry sources are merged before specialist institute and professional-college sources so richer specialist data is not overwritten by a later-numbered generic batch."
  ]
};

report.generatedAt = resolveStableGeneratedAt(previousReport, report, ["generatedAt"]);
writeReportIfChanged(report);
console.log(`Generated data/institution-coverage-report.json with ${report.publicMasterRecordCount} public records and ${report.internalOnlyMasterRecordCount} internal-only records.`);

function readExistingReport() {
  if (!existsSync(outputPath)) return null;
  try {
    return JSON.parse(readFileSync(outputPath, "utf8"));
  } catch {
    return null;
  }
}

function writeReportIfChanged(value) {
  const nextContent = `${JSON.stringify(value, null, 2)}\n`;
  const currentContent = existsSync(outputPath) ? readFileSync(outputPath, "utf8") : "";
  if (currentContent === nextContent) {
    console.log("data/institution-coverage-report.json is already up to date.");
    return;
  }
  writeFileSync(outputPath, nextContent, "utf8");
}

function countBy(records, selector) {
  return Object.fromEntries(
    Array.from(records.reduce((map, record) => {
      const key = selector(record);
      map.set(key, (map.get(key) || 0) + 1);
      return map;
    }, new Map()).entries()).sort((first, second) => first[0].localeCompare(second[0]))
  );
}

function inferCategory(fileName) {
  if (fileName.includes("design")) return "design";
  if (fileName.includes("universities")) return "universities";
  if (fileName.includes("institutes")) return "institutes";
  if (fileName.includes("colleges")) return "colleges";
  return "general";
}

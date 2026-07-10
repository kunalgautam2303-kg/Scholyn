import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sortInstitutionSourceFiles } from "./institution-data-utils.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const dataDir = path.join(rootDir, "data");

const master = readJson("universities.json");
const report = readJson("institution-coverage-report.json");
const sourceFiles = readdirSync(dataDir)
  .filter(fileName => /^institution-overrides.*\.json$/.test(fileName))
  .sort(sortInstitutionSourceFiles);

const errors = [];
const idSources = new Map();
let rawSourceRecordCount = 0;
const expectedFileCounts = new Map();

for (const fileName of sourceFiles) {
  const parsed = readJson(fileName);
  const records = Array.isArray(parsed.universities) ? parsed.universities : [];
  expectedFileCounts.set(fileName, records.length);
  rawSourceRecordCount += records.length;

  for (const record of records) {
    if (!record?.id) continue;
    const sources = idSources.get(record.id) || [];
    sources.push(fileName);
    idSources.set(record.id, sources);
  }
}

const duplicateIds = Array.from(idSources.entries())
  .filter(([, sources]) => new Set(sources).size > 1)
  .map(([id]) => id)
  .sort();
const publicRecords = Array.isArray(master.universities) ? master.universities : [];
const internalOnlyRecords = Array.isArray(master.internalOnlyUniversities) ? master.internalOnlyUniversities : [];
const reportSourceFiles = Array.isArray(report.sourceFiles) ? report.sourceFiles : [];

checkEqual("coverage sourceFileCount", report.sourceFileCount, sourceFiles.length);
checkEqual("coverage rawSourceRecordCount", report.rawSourceRecordCount, rawSourceRecordCount);
checkEqual("coverage uniqueSourceRecordCount", report.uniqueSourceRecordCount, idSources.size);
checkEqual("coverage publicMasterRecordCount", report.publicMasterRecordCount, publicRecords.length);
checkEqual("coverage internalOnlyMasterRecordCount", report.internalOnlyMasterRecordCount, internalOnlyRecords.length);
checkEqual("coverage duplicateIdCount", report.duplicateIdCount, duplicateIds.length);
checkEqual("master institutionCount", master.meta?.institutionCount, publicRecords.length + internalOnlyRecords.length);
checkEqual("master publicInstitutionCount", master.meta?.publicInstitutionCount, publicRecords.length);
checkEqual("master internalOnlyInstitutionCount", master.meta?.internalOnlyInstitutionCount, internalOnlyRecords.length);
checkArrayEqual("master sourceFiles", master.meta?.sourceFiles, sourceFiles);
checkArrayEqual("coverage source file order", reportSourceFiles.map(item => item.file), sourceFiles);
checkArrayEqual("master duplicateIds", master.meta?.duplicateIds, duplicateIds);
checkArrayEqual("coverage duplicateIds", (report.duplicateIds || []).map(item => item.id).sort(), duplicateIds);

for (const item of reportSourceFiles) {
  if (!expectedFileCounts.has(item.file)) {
    errors.push(`coverage contains unknown source file ${item.file}`);
    continue;
  }
  checkEqual(`coverage count for ${item.file}`, item.count, expectedFileCounts.get(item.file));
}

if (errors.length) {
  console.error("Institution generated-data freshness check failed:");
  errors.forEach(error => console.error(`- ${error}`));
  console.error("Run npm run data:universities and commit data/universities.json plus data/institution-coverage-report.json.");
  process.exit(1);
}

console.log(`Institution generated data is fresh: ${idSources.size} unique source records across ${sourceFiles.length} files; ${publicRecords.length} public and ${internalOnlyRecords.length} internal-only master records.`);

function readJson(fileName) {
  return JSON.parse(readFileSync(path.join(dataDir, fileName), "utf8"));
}

function checkEqual(label, actual, expected) {
  if (actual !== expected) errors.push(`${label}: expected ${expected}, found ${actual}`);
}

function checkArrayEqual(label, actual, expected) {
  const actualArray = Array.isArray(actual) ? actual : [];
  if (JSON.stringify(actualArray) !== JSON.stringify(expected)) {
    errors.push(`${label}: generated values do not match current source files`);
  }
}

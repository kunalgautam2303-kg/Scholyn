import fs from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const dataDir = path.join(root, "data");
const legacyArchiveDir = path.join(dataDir, "archive", "institution-batches");
const dataFiles = await fs.readdir(dataDir);
const config = await readJson(path.join(dataDir, "coa-architecture-directory-config.json"));
const supplementalConfigFiles = dataFiles
  .filter(file => /^coa-architecture-directory-affiliations-pack-\d+\.json$/.test(file))
  .sort((a, b) => numberFromFile(a) - numberFromFile(b));

for (const supplementalFile of supplementalConfigFiles) {
  const supplemental = await readJson(path.join(dataDir, supplementalFile));
  mergeConfigMap("affiliations", supplemental.affiliations);
  mergeConfigMap("affiliationOverridesByCode", supplemental.affiliationOverridesByCode);
  mergeConfigMap("idOverridesByCode", supplemental.idOverridesByCode);
  mergeConfigMap("nameOverridesByCode", supplemental.nameOverridesByCode);
}

const seedFiles = dataFiles
  .filter(file => /^coa-architecture-directory-pack-\d+-seed\.json$/.test(file))
  .sort((a, b) => numberFromFile(a) - numberFromFile(b));

if (!seedFiles.length) throw new Error("No COA architecture pack seed files found.");

for (const seedFile of seedFiles) {
  const seed = await readJson(path.join(dataDir, seedFile));
  const packNumber = Number(seed.packNumber);
  const rows = Array.isArray(seed.rows) ? seed.rows : [];

  if (!Number.isInteger(packNumber) || packNumber < 1) {
    throw new Error(`${seedFile}: packNumber must be a positive integer.`);
  }
  if (rows.length !== 40) {
    throw new Error(`${seedFile}: expected exactly 40 rows, found ${rows.length}.`);
  }

  const records = rows.map((row, index) => materializeRow(row, seedFile, index));
  assertUnique(records.map(record => record.id), `${seedFile}: duplicate generated id`);
  assertUnique(records.map(record => record.coaInstitutionCode), `${seedFile}: duplicate COA code`);
  assertUnique(records.map(record => record.coaDirectorySerial), `${seedFile}: duplicate directory serial`);

  const stateCounts = records.reduce((counts, record) => {
    counts[record.state] = (counts[record.state] || 0) + 1;
    return counts;
  }, {});
  const serials = records.map(record => record.coaDirectorySerial);

  const pack = {
    meta: {
      status: "coa-directory-source-limited",
      category: `coa-architecture-institution-starter-pack-${packNumber}`,
      lastReviewed: config.meta.lastReviewed,
      recordCount: records.length,
      sourceRegistryUrl: config.meta.sourceRegistryUrl,
      sourceLastUpdated: config.meta.sourceLastUpdated,
      sequenceRule: seed.sequenceRule,
      excludedDirectorySerials: seed.excludedDirectorySerials || [],
      generatedFrom: seedFile,
      note: "Identity, COA code, directory serial, location and affiliating-university context are published for discovery. Current approval status, intake, programme continuity, admissions, fees and outcomes require current institution-level verification."
    },
    universities: records
  };

  const audit = {
    status: "registry-added-source-limited",
    reviewedAt: config.meta.lastReviewed,
    generatedFrom: seedFile,
    sourceFile: `data/archive/institution-batches/institution-overrides-architecture-institutions-batch-${packNumber}.json`,
    recordCount: records.length,
    sourceDirectoryLastUpdated: config.meta.sourceLastUpdated,
    sequenceRule: seed.sequenceRule,
    excludedDirectorySerials: seed.excludedDirectorySerials || [],
    directorySerialRange: { first: Math.min(...serials), last: Math.max(...serials) },
    stateCounts,
    sources: [
      { authority: "Council of Architecture", url: config.meta.sourceRegistryUrl, role: "official undergraduate architecture institution directory" },
      { authority: "Council of Architecture", url: config.meta.regulatorSourceUrl, role: "regulator re-verification source" }
    ],
    publicationControls: {
      indexFirstDiscovery: true,
      reviewStatus: "source-limited",
      officialInstitutionWebsiteRequiredForEnrichment: true,
      currentApprovalVerificationRequired: true,
      programmeContinuityVerificationRequired: true,
      intakeVerificationRequired: true,
      admissionAndFeeVerificationRequired: true
    },
    omittedClaims: [
      "current approval status",
      "approval period",
      "approved intake or seat count",
      "fees",
      "admission route beyond general applicable examinations",
      "rankings",
      "placements",
      "institution website claims not independently verified"
    ],
    qualityChecks: [
      "exactly 40 source rows",
      "unique COA institution code in every materialized pack",
      "unique directory serial in every materialized pack",
      "affiliation key resolves through the audited base or pack-specific config",
      "code-specific affiliation overrides are applied where configured",
      "code-specific canonical ID overrides merge university rows where configured",
      "code-specific canonical display-name overrides disambiguate same-name campuses while retaining source aliases",
      "India-only scope",
      "volatile approval, intake, fee and outcome claims omitted",
      "deterministic generated source and audit output"
    ]
  };

  await writeIfChanged(
    path.join(legacyArchiveDir, `institution-overrides-architecture-institutions-batch-${packNumber}.json`),
    formatPack(pack)
  );
  await writeIfChanged(
    path.join(dataDir, `coa-architecture-institution-starter-pack-${packNumber}-audit.json`),
    `${JSON.stringify(audit, null, 2)}\n`
  );
}

console.log(`Materialized ${seedFiles.length} COA architecture packs from audited directory seeds.`);

function materializeRow(row, seedFile, index) {
  if (!Array.isArray(row) || row.length < 6) {
    throw new Error(`${seedFile}: row ${index + 1} must contain serial, code, name, city, state and affiliation key.`);
  }
  const [serial, code, sourceName, city, state, affiliationKey, explicitId] = row;
  const affiliation = config.affiliationOverridesByCode?.[code] || config.affiliations?.[affiliationKey];
  const canonicalName = config.nameOverridesByCode?.[code] || sourceName;
  if (!affiliation) throw new Error(`${seedFile}: unknown affiliation key ${affiliationKey} at row ${index + 1}.`);
  if (!Number.isInteger(serial) || serial < 1) throw new Error(`${seedFile}: invalid serial at row ${index + 1}.`);
  if (!/^[A-Z]{2,3}\d+[A-Z]?$/.test(String(code))) throw new Error(`${seedFile}: invalid COA code ${code}.`);
  if (![sourceName, canonicalName, city, state].every(value => typeof value === "string" && value.trim())) {
    throw new Error(`${seedFile}: missing identity or location field at row ${index + 1}.`);
  }

  return {
    id: config.idOverridesByCode?.[code] || explicitId || slugify(canonicalName),
    name: canonicalName,
    ...(canonicalName !== sourceName ? { aliases: [sourceName] } : {}),
    type: "Architecture Institution",
    category: "COA Architecture Institution",
    city,
    state,
    country: "India",
    coaInstitutionCode: code,
    coaDirectorySerial: serial,
    affiliatingUniversity: affiliation,
    sourceUrl: config.meta.sourceRegistryUrl,
    sourceLabel: "COA Approved Institutions – Undergraduate",
    regulatorSourceUrl: config.meta.regulatorSourceUrl,
    registrySource: "Council of Architecture undergraduate institution directory",
    officialWebsiteVerificationStatus: "pending",
    streams: ["Architecture", "Planning", "Design"],
    entranceExams: ["NATA where applicable", "JEE Main Paper 2 where applicable", "Official Admission Process"],
    lastVerifiedAt: config.meta.lastReviewed,
    reviewStatus: "source-limited",
    indexable: true
  };
}

function mergeConfigMap(key, values) {
  if (!values || typeof values !== "object" || Array.isArray(values)) return;
  config[key] = { ...(config[key] || {}), ...values };
}

function formatPack(pack) {
  const lines = [`${JSON.stringify({ meta: pack.meta }).slice(0, -1)},"universities":[`];
  pack.universities.forEach((record, index) => {
    lines.push(`${JSON.stringify(record)}${index < pack.universities.length - 1 ? "," : ""}`);
  });
  lines.push("]}\n");
  return lines.join("\n");
}

function slugify(value) {
  return String(value)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function assertUnique(values, message) {
  if (new Set(values).size !== values.length) throw new Error(message);
}

async function readJson(fileName) {
  return JSON.parse(await fs.readFile(fileName, "utf8"));
}

async function writeIfChanged(fileName, content) {
  let current = "";
  try { current = await fs.readFile(fileName, "utf8"); } catch {}
  if (current !== content) await fs.writeFile(fileName, content, "utf8");
}

function numberFromFile(fileName) {
  return Number(fileName.match(/pack-(\d+)/)?.[1] || 0);
}

#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import {
  CANONICAL_DIR,
  GENERATED_DIR,
  STAGING_DIR
} from "./institution-domain-config.mjs";
import { resolveStableGeneratedAt } from "./institution-data-utils.mjs";
import { loadCanonicalInstitutionData } from "./load-canonical-institutions.mjs";

const outputPath = path.join(GENERATED_DIR, "coverage-report.json");
const loaded = await loadCanonicalInstitutionData();
const migration = await readJson(path.join(STAGING_DIR, "migration-report.json"));
const verification = await readJson(path.join(CANONICAL_DIR, "verification.json"));
const previous = await readJsonIfExists(outputPath);
const verifiedByDataset = countBy(
  (verification?.verifications || []).filter(record => record.status === "verified"),
  record => record.dataset
);
const totalByDataset = countBy(
  verification?.verifications || [],
  record => record.dataset
);

const report = {
  status: "active",
  generatedAt: "",
  generatedBy: "scripts/report-institution-coverage.mjs",
  sourceLayer: "data/institutions",
  sourceFileCount: migration.sourceFileCount,
  rawSourceRecordCount: migration.rawRecordCount,
  uniqueSourceRecordCount: loaded.allInstitutions.length,
  publicMasterRecordCount: loaded.publicInstitutions.length,
  internalOnlyMasterRecordCount: loaded.internalOnlyInstitutions.length,
  migrationConflictCount: migration.conflictCount,
  unresolvedMigrationConflictCount: migration.unresolvedConflictCount,
  byState: countBy(loaded.publicInstitutions, record => record.state || "Unknown"),
  byType: countBy(loaded.publicInstitutions, record => record.type || "Unknown"),
  byCategory: countBy(loaded.publicInstitutions, record => record.category || "Uncategorised"),
  byReviewStatus: countBy(loaded.publicInstitutions, record => record.reviewStatus || "unknown"),
  verification: {
    totalByDataset,
    verifiedByDataset
  },
  notes: [
    "Counts are generated from canonical domain files joined exclusively through institutionId.",
    "AISHE registry identities remain outside the canonical reviewed layer.",
    "A verified identity or website does not verify programmes, admissions, fees, accreditation, rankings, placements or outcomes.",
    "Source-limited records remain public only under the existing evidence and publication safeguards."
  ]
};

report.generatedAt = resolveStableGeneratedAt(previous, report, ["generatedAt"]);
await fs.mkdir(GENERATED_DIR, { recursive: true });
await writeTextWithRetry(outputPath, `${JSON.stringify(report, null, 2)}\n`);
console.log(`Generated canonical institution coverage for ${loaded.publicInstitutions.length} public and ${loaded.internalOnlyInstitutions.length} internal-only records.`);

function countBy(records, selector) {
  return Object.fromEntries(
    Array.from(records.reduce((map, record) => {
      const key = selector(record);
      map.set(key, (map.get(key) || 0) + 1);
      return map;
    }, new Map()).entries()).sort((first, second) => first[0].localeCompare(second[0]))
  );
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

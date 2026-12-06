#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import {
  CANONICAL_DIR,
  GENERATED_DIR
} from "./institution-domain-config.mjs";
import { resolveStableGeneratedAt } from "./institution-data-utils.mjs";
import { loadCanonicalInstitutionData } from "./load-canonical-institutions.mjs";

const checkOnly = process.argv.includes("--check");
const outputPath = path.join(GENERATED_DIR, "universities.json");
const searchIndexPath = path.join(GENERATED_DIR, "search-index.json");
const loaded = await loadCanonicalInstitutionData();
const previousOutput = await readJsonIfExists(outputPath);
const previousSearchIndex = await readJsonIfExists(searchIndexPath);

const output = {
  meta: {
    generatedAt: "",
    generatedBy: "scripts/build-institution-indexes.mjs",
    sourceLayer: "data/institutions",
    mergePolicy: "Canonical domain records join exclusively through institutionId; verification is dataset-specific; registry-only identities never overwrite reviewed canonical records.",
    sourceFiles: [
      "data/institutions/institutions.json",
      "data/institutions/programs.json",
      "data/institutions/admissions.json",
      "data/institutions/fees.json",
      "data/institutions/placements.json",
      "data/institutions/accreditation.json",
      "data/institutions/rankings.json",
      "data/institutions/facilities.json",
      "data/institutions/contacts.json",
      "data/institutions/scholarships.json",
      "data/institutions/hostels.json",
      "data/institutions/social-links.json",
      "data/institutions/verification.json"
    ],
    institutionCount: loaded.allInstitutions.length,
    publicInstitutionCount: loaded.publicInstitutions.length,
    internalOnlyInstitutionCount: loaded.internalOnlyInstitutions.length,
    note: "Generated deployment join. Never edit manually; change canonical domain records and regenerate."
  },
  universities: loaded.publicInstitutions,
  internalOnlyUniversities: loaded.internalOnlyInstitutions
};
output.meta.generatedAt = resolveStableGeneratedAt(
  previousOutput,
  output,
  ["meta", "generatedAt"]
);

const searchIndex = {
  meta: {
    generatedAt: "",
    generatedBy: "scripts/build-institution-indexes.mjs",
    source: "data/institutions",
    records: loaded.publicInstitutions.length
  },
  records: loaded.publicInstitutions.map(record => ({
    id: record.id,
    name: record.name,
    aliases: record.aliases || [],
    type: record.type || "",
    city: record.city || "",
    state: record.state || "",
    country: record.country || "",
    streams: record.streams || []
  }))
};
searchIndex.meta.generatedAt = resolveStableGeneratedAt(
  previousSearchIndex,
  searchIndex,
  ["meta", "generatedAt"]
);

if (checkOnly) {
  const errors = [];
  if (previousOutput && !isDeepStrictEqual(previousOutput, output)) errors.push("data/generated/institutions/universities.json is stale or was manually changed.");
  if (!isDeepStrictEqual(previousSearchIndex, searchIndex)) errors.push("data/generated/institutions/search-index.json is stale or was manually changed.");
  if (errors.length) {
    console.error("Generated institution integrity check failed:");
    errors.forEach(error => console.error(`- ${error}`));
    console.error("Run npm run data:institutions:generate after editing canonical data, then commit tracked generated files unchanged.");
    process.exit(1);
  }
  if (!previousOutput) {
    console.log("Build-only data/generated/institutions/universities.json is absent; run npm run data:institutions:generate when a local joined master is needed.");
  }
  console.log(`Generated institution integrity check passed for ${loaded.allInstitutions.length} canonical records.`);
  process.exit(0);
}

await fs.mkdir(GENERATED_DIR, { recursive: true });
await writeJsonIfChanged(outputPath, output);
await writeJsonIfChanged(searchIndexPath, searchIndex);
console.log(`Generated institution indexes for ${loaded.publicInstitutions.length} public and ${loaded.internalOnlyInstitutions.length} internal-only records.`);

async function readJsonIfExists(filePath) {
  try {
    return JSON.parse(await fs.readFile(filePath, "utf8"));
  } catch {
    return null;
  }
}

async function writeJsonIfChanged(filePath, value) {
  const content = `${path.basename(filePath) === "universities.json" ? JSON.stringify(value) : JSON.stringify(value, null, 2)}\n`;
  let previous = "";
  try {
    previous = await fs.readFile(filePath, "utf8");
  } catch {
    // New generated file.
  }
  if (previous === content) return;
  await fs.writeFile(filePath, content, "utf8");
}

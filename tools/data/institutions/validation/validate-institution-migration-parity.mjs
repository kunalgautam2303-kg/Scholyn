#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import {
  LEGACY_ARCHIVE_DIR,
  STAGING_DIR
} from "./institution-domain-config.mjs";
import {
  mergeInstitutionRecords,
  sortInstitutionSourceFiles
} from "./institution-data-utils.mjs";
import { loadCanonicalInstitutionData } from "./load-canonical-institutions.mjs";

const sourceFiles = (await fs.readdir(LEGACY_ARCHIVE_DIR))
  .filter(fileName => /^institution-overrides.*\.json$/.test(fileName))
  .sort(sortInstitutionSourceFiles);
const byId = new Map();

for (const fileName of sourceFiles) {
  const parsed = JSON.parse(await fs.readFile(path.join(LEGACY_ARCHIVE_DIR, fileName), "utf8"));
  for (const record of parsed?.universities || []) {
    byId.set(record.id, mergeInstitutionRecords(byId.get(record.id) || {}, record));
  }
}

const legacy = Array.from(byId.values()).sort((first, second) =>
  String(first.name || "").localeCompare(String(second.name || ""))
  || String(first.id || "").localeCompare(String(second.id || ""))
);
const isSuperseded = record => Boolean(record?.supersededBy)
  || String(record?.reviewStatus || "").trim().toLowerCase() === "superseded";
const expectedPublic = legacy
  .filter(record => !isSuperseded(record))
  .map(record => ({ ...record, indexable: true }));
const expectedInternal = legacy.filter(isSuperseded);
const canonical = await loadCanonicalInstitutionData();
const conflictDocument = JSON.parse(await fs.readFile(path.join(STAGING_DIR, "migration-conflicts.json"), "utf8"));
const unresolved = (conflictDocument?.conflicts || []).filter(conflict => conflict.status !== "resolved");
const errors = [];

if (!isDeepStrictEqual(canonical.publicInstitutions, expectedPublic)) {
  errors.push("Canonical public records do not reproduce the publish-first legacy identity output.");
}
if (!isDeepStrictEqual(canonical.internalOnlyInstitutions, expectedInternal)) {
  errors.push("Canonical internal-only records do not reproduce the superseded legacy identity output.");
}
if (unresolved.length) errors.push(`${unresolved.length} migration conflicts remain unresolved.`);

if (errors.length) {
  console.error("Institution migration parity validation failed:");
  errors.forEach(error => console.error(`- ${error}`));
  process.exit(1);
}

console.log(`Institution migration parity passed: ${expectedPublic.length} public, ${expectedInternal.length} internal-only, ${conflictDocument.conflicts.length} explicitly resolved conflicts.`);

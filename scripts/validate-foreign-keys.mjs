#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import {
  CANONICAL_DIR,
  DOMAIN_DEFINITIONS
} from "./institution-domain-config.mjs";

const errors = [];
const identities = await readCollection("institutions.json", "institutions");
const institutionIds = new Set(identities.map(record => record.id));
const recordIdsByDataset = new Map([["institutions", new Set(institutionIds)]]);

for (const definition of DOMAIN_DEFINITIONS) {
  const document = JSON.parse(await fs.readFile(path.join(CANONICAL_DIR, definition.file), "utf8"));
  const records = Array.isArray(document?.[definition.collection]) ? document[definition.collection] : [];
  const recordIds = new Set();

  for (const record of records) {
    if (!institutionIds.has(record?.institutionId)) {
      errors.push(`${definition.file}:${record?.id || "(missing id)"} references unknown institutionId ${record?.institutionId || "(blank)"}.`);
    }
    if (recordIds.has(record?.id)) errors.push(`${definition.file}: duplicate record id ${record.id}.`);
    recordIds.add(record?.id);
  }

  if (definition.dataset === "programs") {
    for (const mapping of document?.streamMappings || []) {
      if (!institutionIds.has(mapping?.institutionId)) {
        errors.push(`programs.json:${mapping?.id || "(missing id)"} references unknown institutionId ${mapping?.institutionId || "(blank)"}.`);
      }
      if (recordIds.has(mapping?.id)) errors.push(`programs.json: duplicate record id ${mapping.id}.`);
      recordIds.add(mapping?.id);
    }
  }
  recordIdsByDataset.set(definition.dataset, recordIds);
}

const verifications = await readCollection("verification.json", "verifications");
const verificationIds = new Set();
for (const verification of verifications) {
  if (verificationIds.has(verification?.id)) errors.push(`verification.json: duplicate id ${verification.id}.`);
  verificationIds.add(verification?.id);
  if (!institutionIds.has(verification?.institutionId)) {
    errors.push(`${verification?.id}: references unknown institutionId ${verification?.institutionId || "(blank)"}.`);
  }

  const targetIds = recordIdsByDataset.get(verification?.dataset);
  if (!targetIds) {
    errors.push(`${verification?.id}: unsupported dataset ${verification?.dataset || "(blank)"}.`);
    continue;
  }
  for (const recordId of verification?.recordIds || []) {
    if (!targetIds.has(recordId)) {
      errors.push(`${verification?.id}: recordIds references unknown ${verification.dataset} record ${recordId}.`);
    }
  }
}

const mappingDocument = JSON.parse(await fs.readFile(path.join(CANONICAL_DIR, "legacy-id-map.json"), "utf8"));
for (const mapping of mappingDocument?.mappings || []) {
  if (!institutionIds.has(mapping?.canonicalInstitutionId)) {
    errors.push(`legacy-id-map.json:${mapping?.legacyId || "(blank)"} points to unknown canonical institution ${mapping?.canonicalInstitutionId || "(blank)"}.`);
  }
}

if (errors.length) {
  console.error("Institution foreign-key validation failed:");
  errors.forEach(error => console.error(`- ${error}`));
  process.exit(1);
}

console.log(`Institution foreign-key validation passed for ${institutionIds.size} institutions and ${verifications.length} verification links.`);

async function readCollection(fileName, collection) {
  const document = JSON.parse(await fs.readFile(path.join(CANONICAL_DIR, fileName), "utf8"));
  return Array.isArray(document?.[collection]) ? document[collection] : [];
}

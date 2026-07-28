#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import {
  CANONICAL_DIR,
  DOMAIN_DEFINITIONS,
  ROOT_DIR
} from "./institution-domain-config.mjs";

const errors = [];
const warnings = [];
const requiredFiles = [
  "institutions.json",
  ...DOMAIN_DEFINITIONS.map(definition => definition.file),
  "verification.json",
  "legacy-id-map.json"
];

for (const fileName of requiredFiles) {
  const filePath = path.join(CANONICAL_DIR, fileName);
  const document = await readJson(filePath);
  if (document?.schemaVersion !== 1) errors.push(`${fileName}: schemaVersion must be 1.`);
  if (document?.meta?.layer && document.meta.layer !== "canonical_reviewed") {
    errors.push(`${fileName}: canonical domain files must declare layer=canonical_reviewed.`);
  }
}

const identityDocument = await readJson(path.join(CANONICAL_DIR, "institutions.json"));
const institutions = Array.isArray(identityDocument?.institutions)
  ? identityDocument.institutions
  : [];
const ids = new Set();

for (const [index, institution] of institutions.entries()) {
  const label = `institutions.json#${index + 1}`;
  const id = clean(institution?.id);
  if (!id) errors.push(`${label}: missing stable id.`);
  if (id && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) errors.push(`${label}: invalid id "${id}".`);
  if (ids.has(id)) errors.push(`${label}: duplicate institution id "${id}".`);
  ids.add(id);

  if (!clean(institution?.name)) errors.push(`${label}: missing name.`);
  if (!["verified", "curated", "internal_only"].includes(institution?.publicationStatus)) {
    errors.push(`${label}: unsupported publicationStatus "${institution?.publicationStatus}".`);
  }
  if (institution?.publicationStatus === "internal_only" && institution?.indexable !== false) {
    errors.push(`${label}: internal_only records must set indexable=false.`);
  }

  for (const field of ["city", "state", "country"]) {
    if (!(field in (institution?.location || {}))) warnings.push(`${id}: location.${field} is not populated.`);
  }

  validateUrl(institution?.officialWebsite, `${id}.officialWebsite`);
  if (institution?.logoAsset) {
    const assetPath = path.join(ROOT_DIR, String(institution.logoAsset).replace(/^\/+/, ""));
    try {
      await fs.access(assetPath);
    } catch {
      errors.push(`${id}: logoAsset points to missing file ${institution.logoAsset}.`);
    }
  }
}

const stableRecordIds = new Set(ids);
for (const definition of DOMAIN_DEFINITIONS) {
  const document = await readJson(path.join(CANONICAL_DIR, definition.file));
  const records = Array.isArray(document?.[definition.collection])
    ? document[definition.collection]
    : [];
  if (!Array.isArray(document?.[definition.collection])) {
    errors.push(`${definition.file}: missing ${definition.collection} array.`);
  }

  for (const [index, record] of records.entries()) {
    validateDomainRecord(record, `${definition.file}#${index + 1}`, stableRecordIds);
  }

  if (definition.dataset === "programs") {
    const streamMappings = Array.isArray(document?.streamMappings) ? document.streamMappings : [];
    for (const [index, record] of streamMappings.entries()) {
      validateDomainRecord(record, `programs.json streamMappings#${index + 1}`, stableRecordIds);
      if (!Array.isArray(record?.streams)) errors.push(`${record?.id}: streams must be an array.`);
    }
  }
}

const verificationDocument = await readJson(path.join(CANONICAL_DIR, "verification.json"));
const verifications = Array.isArray(verificationDocument?.verifications)
  ? verificationDocument.verifications
  : [];
for (const [index, verification] of verifications.entries()) {
  const label = `verification.json#${index + 1}`;
  validateDomainRecord(verification, label, stableRecordIds);
  if (!clean(verification?.dataset)) errors.push(`${label}: missing dataset.`);
  if (!Array.isArray(verification?.recordIds) || !verification.recordIds.length) {
    errors.push(`${label}: recordIds must contain at least one stable record id.`);
  }
  if (!["verified", "source-limited", "pending", "superseded"].includes(verification?.status)) {
    errors.push(`${label}: unsupported verification status "${verification?.status}".`);
  }
  if (verification?.lastVerified && !/^\d{4}-\d{2}-\d{2}/.test(verification.lastVerified)) {
    errors.push(`${label}: lastVerified must be an ISO date.`);
  }
}

if (warnings.length) {
  console.log(`Institution canonical warnings (${warnings.length}):`);
  warnings.slice(0, 25).forEach(warning => console.log(`- ${warning}`));
  if (warnings.length > 25) console.log(`- ${warnings.length - 25} additional location warnings suppressed.`);
}

if (errors.length) {
  console.error("Canonical institution validation failed:");
  errors.forEach(error => console.error(`- ${error}`));
  process.exit(1);
}

console.log(`Canonical institution validation passed for ${institutions.length} identities and ${stableRecordIds.size - institutions.length} domain records.`);

function validateDomainRecord(record, label, idSet) {
  const id = clean(record?.id);
  if (!id) errors.push(`${label}: missing stable record id.`);
  if (id && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) errors.push(`${label}: invalid record id "${id}".`);
  if (idSet.has(id)) errors.push(`${label}: duplicate stable record id "${id}".`);
  idSet.add(id);
  if (!clean(record?.institutionId)) errors.push(`${label}: missing institutionId.`);
}

function validateUrl(value, label) {
  if (value == null || value === "") return;
  if (!/^https?:\/\//.test(String(value))) errors.push(`${label}: expected an http(s) URL.`);
}

async function readJson(filePath) {
  try {
    return JSON.parse(await fs.readFile(filePath, "utf8"));
  } catch (error) {
    errors.push(`${path.relative(ROOT_DIR, filePath)}: ${error.message}`);
    return null;
  }
}

function clean(value) {
  return String(value ?? "").trim();
}

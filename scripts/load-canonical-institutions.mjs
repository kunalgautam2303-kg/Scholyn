import fs from "node:fs/promises";
import path from "node:path";
import { isGovernmentPublicInstitution } from "./public-education-policy.mjs";
import {
  CANONICAL_DIR,
  DOMAIN_DEFINITIONS,
  DOMAIN_FIELDS,
  IDENTITY_FIELDS,
  LOCATION_FIELDS,
  VERIFICATION_LEGACY_FIELDS
} from "./institution-domain-config.mjs";

export async function loadCanonicalInstitutionData({ canonicalDir = CANONICAL_DIR } = {}) {
  const [identityDocument, programDocument, verificationDocument, ...domainDocuments] = await Promise.all([
    readJson(path.join(canonicalDir, "institutions.json")),
    readJson(path.join(canonicalDir, "programs.json")),
    readJson(path.join(canonicalDir, "verification.json")),
    ...DOMAIN_DEFINITIONS
      .filter(definition => definition.dataset !== "programs")
      .map(definition => readJson(path.join(canonicalDir, definition.file)))
  ]);

  const institutions = Array.isArray(identityDocument?.institutions)
    ? identityDocument.institutions
    : [];
  const byId = new Map(institutions.map(record => [record.id, restoreIdentity(record)]));

  restorePrograms(byId, programDocument);

  const genericDefinitions = DOMAIN_DEFINITIONS.filter(definition => definition.dataset !== "programs");
  genericDefinitions.forEach((definition, index) => {
    const records = domainDocuments[index]?.[definition.collection] || [];
    for (const record of records) {
      const institution = byId.get(record?.institutionId);
      if (!institution) continue;
      for (const field of DOMAIN_FIELDS[definition.dataset] || []) {
        if (record[field] !== undefined) institution[field] = cloneJson(record[field]);
      }
    }
  });

  const identityVerifications = (verificationDocument?.verifications || [])
    .filter(record => record?.dataset === "institutions");
  for (const verification of identityVerifications) {
    const institution = byId.get(verification?.institutionId);
    if (!institution) continue;
    for (const field of VERIFICATION_LEGACY_FIELDS) {
      if (verification?.legacyFields?.[field] !== undefined) {
        institution[field] = cloneJson(verification.legacyFields[field]);
      }
    }
  }

  const allInstitutions = Array.from(byId.values()).sort(sortByName);
  const publicInstitutions = allInstitutions
    .filter(record => !isSuperseded(record) && isGovernmentPublicInstitution(record))
    .map(record => ({ ...record, indexable: true }));
  const internalOnlyInstitutions = allInstitutions
    .filter(record => isSuperseded(record) || !isGovernmentPublicInstitution(record))
    .map(record => ({ ...record, indexable: false }));
  return {
    meta: {
      schemaVersion: identityDocument?.schemaVersion || 1,
      canonicalSource: "data/institutions",
      institutionCount: allInstitutions.length,
      publicEducationScope: "government-public-only",
      governmentPublicInstitutionCount: publicInstitutions.length
    },
    allInstitutions,
    publicInstitutions,
    internalOnlyInstitutions
  };
}

function isSuperseded(record) {
  return Boolean(record?.supersededBy)
    || String(record?.reviewStatus || '').trim().toLowerCase() === 'superseded';
}

function restoreIdentity(record) {
  const restored = {};
  for (const field of IDENTITY_FIELDS) {
    if (record?.[field] !== undefined) restored[field] = cloneJson(record[field]);
  }
  for (const field of LOCATION_FIELDS) {
    if (record?.location?.[field] !== undefined) restored[field] = record.location[field];
  }
  return restored;
}

function restorePrograms(byId, document) {
  const programsByInstitution = new Map();
  for (const program of document?.programs || []) {
    const records = programsByInstitution.get(program.institutionId) || [];
    records.push(program);
    programsByInstitution.set(program.institutionId, records);
  }

  for (const [institutionId, programRecords] of programsByInstitution.entries()) {
    const institution = byId.get(institutionId);
    if (!institution) continue;
    institution.programs = programRecords
      .sort((first, second) => first.order - second.order)
      .map(restoreProgram);
  }

  for (const mapping of document?.streamMappings || []) {
    const institution = byId.get(mapping?.institutionId);
    if (!institution) continue;
    institution.streams = cloneJson(mapping.streams || []);
  }
}

function restoreProgram(record) {
  if (record.legacyValueType === "string") return record.name;
  return {
    ...(record.name !== undefined ? { name: record.name } : {}),
    ...cloneJson(record.details || {})
  };
}

async function readJson(filePath) {
  return JSON.parse(await fs.readFile(filePath, "utf8"));
}

function cloneJson(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value));
}

function sortByName(first, second) {
  return String(first.name || "").localeCompare(String(second.name || ""))
    || String(first.id || "").localeCompare(String(second.id || ""));
}

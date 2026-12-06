import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const ROOT_DIR = path.resolve(__dirname, "..");
export const DATA_DIR = path.join(ROOT_DIR, "data");
export const CANONICAL_DIR = path.join(DATA_DIR, "institutions");
export const REGISTRY_DIR = path.join(DATA_DIR, "registry");
export const STAGING_DIR = path.join(DATA_DIR, "staging", "institutions");
export const GENERATED_DIR = path.join(DATA_DIR, "generated", "institutions");
export const LEGACY_ARCHIVE_DIR = path.join(DATA_DIR, "archive", "institution-batches");

export const DOMAIN_DEFINITIONS = Object.freeze([
  { dataset: "programs", file: "programs.json", collection: "programs" },
  { dataset: "admissions", file: "admissions.json", collection: "admissions" },
  { dataset: "fees", file: "fees.json", collection: "fees" },
  { dataset: "placements", file: "placements.json", collection: "placements" },
  { dataset: "accreditation", file: "accreditation.json", collection: "accreditation" },
  { dataset: "rankings", file: "rankings.json", collection: "rankings" },
  { dataset: "facilities", file: "facilities.json", collection: "facilities" },
  { dataset: "contacts", file: "contacts.json", collection: "contacts" },
  { dataset: "scholarships", file: "scholarships.json", collection: "scholarships" },
  { dataset: "hostels", file: "hostels.json", collection: "hostels" },
  { dataset: "social-links", file: "social-links.json", collection: "socialLinks" }
]);

export const DOMAIN_FIELDS = Object.freeze({
  admissions: [
    "admissionsWebsite",
    "admissionsWebsiteLabel",
    "admissionProcess",
    "entranceExams",
    "admissionProfile"
  ],
  fees: ["feeSource", "feeStructure"],
  placements: ["placement"],
  accreditation: ["accreditation"],
  rankings: ["ranking", "rankings"],
  facilities: ["facilities"],
  contacts: ["contact"],
  scholarships: ["scholarships"],
  hostels: ["hostel"],
  "social-links": ["socialLinks"]
});

export const IDENTITY_FIELDS = Object.freeze([
  "id",
  "name",
  "aliases",
  "type",
  "category",
  "management",
  "institutionType",
  "ownership",
  "governance",
  "officialWebsite",
  "officialWebsiteLabel",
  "summary",
  "indexable",
  "aisheCode",
  "coaInstitutionCode",
  "affiliatingUniversity",
  "coaDirectorySerial",
  "abvmuRegistrySerial",
  "abvmuCollegeCode",
  "supersededBy",
  "migrationReason",
  "operationalNote",
  "sourceLimitations",
  "fieldNotes"
]);

export const VERIFICATION_LEGACY_FIELDS = Object.freeze([
  "officialWebsiteVerificationStatus",
  "sourceUrl",
  "sourceLabel",
  "sourceCategory",
  "source",
  "registrySource",
  "regulatorSourceUrl",
  "regulatorSources",
  "lastVerifiedAt",
  "lastReviewed",
  "nextReviewAt",
  "reviewStatus",
  "verificationStatus",
  "officialLinks"
]);

export const LOCATION_FIELDS = Object.freeze(["city", "state", "country"]);

export const SUPPORTED_LEGACY_FIELDS = new Set([
  ...IDENTITY_FIELDS,
  ...LOCATION_FIELDS,
  "programs",
  "streams",
  ...Object.values(DOMAIN_FIELDS).flat(),
  ...VERIFICATION_LEGACY_FIELDS
]);

export function canonicalFile(fileName) {
  return path.join(CANONICAL_DIR, fileName);
}

export function generatedFile(fileName) {
  return path.join(GENERATED_DIR, fileName);
}

export function stableRecordId(prefix, institutionId, suffix = "") {
  const tail = suffix ? `-${slugify(suffix)}` : "";
  return `${prefix}-${institutionId}${tail}`;
}

export function slugify(value) {
  return String(value ?? "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-+/g, "-") || "record";
}

export function isPopulated(value) {
  if (value === undefined || value === null || value === "") return false;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "object") return Object.keys(value).length > 0;
  return true;
}

export function publicStatus(record) {
  if (record?.indexable === false) return "internal_only";
  if (record?.reviewStatus === "official-source-enriched") return "verified";
  return "curated";
}

#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import { CANONICAL_DIR } from "./institution-domain-config.mjs";

const CHANGING_DATASETS = new Set([
  "programs",
  "admissions",
  "fees",
  "placements",
  "accreditation",
  "rankings",
  "facilities",
  "contacts",
  "scholarships",
  "hostels",
  "social-links"
]);
const BLOCKED_HOST_MARKERS = [
  "shiksha.com",
  "collegedunia.com",
  "careers360.com",
  "getmyuni.com",
  "collegebatch.com",
  "wikipedia.org"
];

const document = JSON.parse(await fs.readFile(path.join(CANONICAL_DIR, "verification.json"), "utf8"));
const errors = [];
let verifiedCount = 0;

for (const verification of document?.verifications || []) {
  const label = verification?.id || "(missing verification id)";
  const sources = Array.isArray(verification?.sources) ? verification.sources : [];

  for (const source of sources) {
    if (!isHttpUrl(source?.url)) errors.push(`${label}: invalid official source URL ${source?.url || "(blank)"}.`);
    if (!source?.sourceType) errors.push(`${label}: source ${source?.url || "(blank)"} lacks sourceType.`);
    if (isBlockedHost(source?.url)) errors.push(`${label}: aggregator/non-primary source is not allowed: ${source.url}.`);
  }

  if (verification?.status !== "verified") continue;
  verifiedCount += 1;
  if (!isHttpUrl(verification?.officialSource)) {
    errors.push(`${label}: verified claim has no officialSource.`);
  }
  if (!sources.length) errors.push(`${label}: verified claim has no source records.`);
  if (!verification?.sourceType) errors.push(`${label}: verified claim has no sourceType.`);
  if (CHANGING_DATASETS.has(verification?.dataset) && !verification?.lastVerified) {
    errors.push(`${label}: changing verified claim lacks lastVerified.`);
  }
}

if (errors.length) {
  console.error("Institution official-source validation failed:");
  errors.forEach(error => console.error(`- ${error}`));
  process.exit(1);
}

console.log(`Institution official-source validation passed; ${verifiedCount} domain verifications meet the official-source gate.`);

function isHttpUrl(value) {
  try {
    return ["http:", "https:"].includes(new URL(String(value || "")).protocol);
  } catch {
    return false;
  }
}

function isBlockedHost(value) {
  try {
    const host = new URL(String(value || "")).hostname.toLowerCase();
    return BLOCKED_HOST_MARKERS.some(marker => host === marker || host.endsWith(`.${marker}`));
  } catch {
    return false;
  }
}

#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import { CANONICAL_DIR } from "./institution-domain-config.mjs";

const document = JSON.parse(await fs.readFile(path.join(CANONICAL_DIR, "institutions.json"), "utf8"));
const institutions = Array.isArray(document?.institutions) ? document.institutions : [];
const errors = [];

reportDuplicates("canonical institution id", institutions, record => record.id);
reportDuplicates("AISHE id", institutions.filter(record => record.aisheCode), record => String(record.aisheCode).toUpperCase());
reportDuplicates(
  "public normalized name and state",
  institutions.filter(record => record.indexable !== false),
  record => `${normalize(record.name)}|${normalize(record.location?.state)}`
);

if (errors.length) {
  console.error("Duplicate canonical institution detection failed:");
  errors.forEach(error => console.error(`- ${error}`));
  process.exit(1);
}

console.log(`Duplicate canonical institution detection passed for ${institutions.length} identities.`);

function reportDuplicates(label, records, selector) {
  const values = new Map();
  for (const record of records) {
    const key = selector(record);
    if (!key) continue;
    const ids = values.get(key) || [];
    ids.push(record.id);
    values.set(key, ids);
  }
  for (const [key, ids] of values.entries()) {
    if (new Set(ids).size > 1) errors.push(`${label} "${key}" is used by ${ids.join(", ")}.`);
  }
}

function normalize(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/\b(the|of|and|for|at|in)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import {
  CANONICAL_DIR,
  DATA_DIR,
  GENERATED_DIR,
  LEGACY_ARCHIVE_DIR,
  REGISTRY_DIR,
  ROOT_DIR,
  STAGING_DIR
} from "./institution-domain-config.mjs";

const errors = [];
const requiredDirectories = [
  [CANONICAL_DIR, "canonical"],
  [path.join(REGISTRY_DIR, "aishe"), "registry"],
  [STAGING_DIR, "staging"],
  [GENERATED_DIR, "generated"],
  [LEGACY_ARCHIVE_DIR, "archive"]
];

for (const [directory, label] of requiredDirectories) {
  if (!(await isDirectory(directory))) errors.push(`Missing ${label} institution layer: ${relative(directory)}.`);
}

for (const retiredPath of [
  path.join(DATA_DIR, "aishe"),
  path.join(DATA_DIR, "universities.json"),
  path.join(DATA_DIR, "institution-coverage-report.json")
]) {
  if (await exists(retiredPath)) errors.push(`Retired institution path still exists: ${relative(retiredPath)}.`);
}

for (const entry of await fs.readdir(DATA_DIR, { withFileTypes: true })) {
  if (entry.isFile() && /^institution-overrides.*\.json$/.test(entry.name)) {
    errors.push(`Legacy batch must be archived, not editable at data root: data/${entry.name}.`);
  }
}

for (const fileName of ["search-index.json"]) {
  const filePath = path.join(GENERATED_DIR, fileName);
  const document = await readJson(filePath);
  if (!document?.meta?.generatedBy?.includes("build-institution-indexes.mjs")) {
    errors.push(`${relative(filePath)} must declare its canonical generator.`);
  }
}

const buildOnlyMasterPath = path.join(GENERATED_DIR, "universities.json");
if (await exists(buildOnlyMasterPath)) {
  const document = await readJson(buildOnlyMasterPath);
  if (!document?.meta?.generatedBy?.includes("build-institution-indexes.mjs")) {
    errors.push(`${relative(buildOnlyMasterPath)} must declare its canonical generator.`);
  }
}

const runtimeFiles = [
  "assets/js/app-home.js",
  "assets/js/institution-data-loader.js",
  "assets/js/university-detail-fallback.js",
  "assets/js/university-directory.js",
  "index.html",
  "universities/index.html",
  "universities/details.html"
];
for (const fileName of runtimeFiles) {
  const content = await fs.readFile(path.join(ROOT_DIR, fileName), "utf8");
  if (/institution-overrides|data\/archive\/institution-batches|data\/generated\/institutions\/universities\.json/.test(content)) {
    errors.push(`${fileName} bypasses canonical institution-domain loading.`);
  }
}

if (errors.length) {
  console.error("Institution layer validation failed:");
  errors.forEach(error => console.error(`- ${error}`));
  process.exit(1);
}

console.log("Institution layer validation passed: registry, staging, canonical, generated and archive responsibilities remain separate.");

async function exists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function isDirectory(filePath) {
  try {
    return (await fs.stat(filePath)).isDirectory();
  } catch {
    return false;
  }
}

async function readJson(filePath) {
  try {
    return JSON.parse(await fs.readFile(filePath, "utf8"));
  } catch (error) {
    errors.push(`${relative(filePath)}: ${error.message}`);
    return null;
  }
}

function relative(filePath) {
  return path.relative(ROOT_DIR, filePath).replaceAll(path.sep, "/");
}

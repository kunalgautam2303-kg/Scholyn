import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const dataDir = path.join(rootDir, "data");

const sourceFiles = readdirSync(dataDir)
  .filter(fileName => /^institution-overrides.*\.json$/.test(fileName))
  .sort();

const hardErrors = [];
const warnings = [];
const publicNameMap = new Map();
const publicSlugMap = new Map();
const idMap = new Map();
let recordCount = 0;

for (const fileName of sourceFiles) {
  const filePath = path.join(dataDir, fileName);
  if (!existsSync(filePath)) continue;

  let parsed;
  try {
    parsed = JSON.parse(readFileSync(filePath, "utf8"));
  } catch (error) {
    hardErrors.push(`${fileName}: invalid JSON (${error.message})`);
    continue;
  }

  const universities = Array.isArray(parsed.universities) ? parsed.universities : [];
  if (!universities.length) warnings.push(`${fileName}: no universities array records found`);

  universities.forEach((item, index) => {
    recordCount += 1;
    const label = `${fileName}#${index + 1}`;
    const id = String(item?.id || "").trim();
    const name = String(item?.name || "").trim();

    if (!id) {
      hardErrors.push(`${label}: missing id`);
      return;
    }

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
      hardErrors.push(`${label}: invalid id "${id}"; use lowercase kebab-case`);
    }

    if (!name) hardErrors.push(`${label}: missing name`);
    if (!item?.type) warnings.push(`${id}: missing type`);
    if (!item?.city) warnings.push(`${id}: missing city`);
    if (!item?.state) warnings.push(`${id}: missing state`);
    if (!item?.country) warnings.push(`${id}: missing country`);

    const sourceUrl = String(item?.sourceUrl || item?.officialWebsite || "").trim();
    if (!sourceUrl) {
      warnings.push(`${id}: missing sourceUrl/officialWebsite`);
    } else if (!/^https?:\/\//.test(sourceUrl)) {
      hardErrors.push(`${id}: invalid sourceUrl/officialWebsite "${sourceUrl}"`);
    }

    if (idMap.has(id)) {
      idMap.get(id).push(fileName);
    } else {
      idMap.set(id, [fileName]);
    }

    const isPublic = item?.indexable !== false;
    if (isPublic && name) {
      trackPublicKey(publicNameMap, normalizeName(name), id, fileName);
      trackPublicKey(publicSlugMap, id, id, fileName);
    }
  });
}

for (const [id, files] of idMap.entries()) {
  const uniqueFiles = Array.from(new Set(files));
  if (uniqueFiles.length > 1) {
    warnings.push(`${id}: duplicate id merged from ${uniqueFiles.join(", ")}`);
  }
}

for (const [nameKey, records] of publicNameMap.entries()) {
  const uniqueIds = Array.from(new Set(records.map(record => record.id)));
  if (uniqueIds.length > 1) {
    hardErrors.push(`public duplicate name "${nameKey}" across ${records.map(record => `${record.id} (${record.fileName})`).join(", ")}; set duplicate marker indexable=false or merge records`);
  }
}

if (warnings.length) {
  console.log("Institution data warnings:");
  warnings.sort().forEach(warning => console.log(`- ${warning}`));
}

if (hardErrors.length) {
  console.error("Institution data validation failed:");
  hardErrors.sort().forEach(error => console.error(`- ${error}`));
  process.exit(1);
}

console.log(`Institution data validation passed for ${recordCount} records across ${sourceFiles.length} source files.`);

function trackPublicKey(map, key, id, fileName) {
  if (!key) return;
  const records = map.get(key) || [];
  records.push({ id, fileName });
  map.set(key, records);
}

function normalizeName(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(the|of|and|for|at|in)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

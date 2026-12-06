import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

const blockedPatterns = [
  "university-index" + ".json",
  "university-details" + ".json"
];

const ignoredDirs = new Set([
  ".git",
  "node_modules",
  ".github",
  ".artifacts",
  ".seo",
  "_site",
  "dist",
  "build",
  "tmp",
  "artifacts",
  "coverage",
  "tools"
]);

const ignoredPathPrefixes = [
  "data/archive/",
  "data/generated/"
];

const ignoredFiles = new Set([
  "docs/changelog.md",
  "assets/js/app-home.js",
  "scripts/build-university-data.js",
  path.relative(rootDir, __filename)
]);

const textExtensions = new Set([
  ".html",
  ".js",
  ".mjs",
  ".json",
  ".md",
  ".xml",
  ".txt",
  ".yml",
  ".yaml",
  ".css"
]);

const hits = [];
scanDirectory(rootDir);

if (hits.length) {
  console.error("Deprecated university source references found:");
  hits.forEach(hit => console.error(`- ${hit.file}:${hit.line} contains ${hit.pattern}`));
  console.error("Use data/generated/institutions/universities.json only. Internal-only records should remain inside internalOnlyUniversities in the generated master file.");
  process.exit(1);
}

console.log("No deprecated university source references found.");

function scanDirectory(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      const childPath = path.join(dir, entry.name);
      const relativeDirectory = path.relative(rootDir, childPath).replace(/\\/g, "/");
      if (shouldIgnoreDirectory(entry.name, relativeDirectory)) continue;
      scanDirectory(childPath);
      continue;
    }

    if (!entry.isFile()) continue;

    const filePath = path.join(dir, entry.name);
    const relativePath = path.relative(rootDir, filePath).replace(/\\/g, "/");
    if (ignoredFiles.has(relativePath) || ignoredFiles.has(entry.name)) continue;
    if (!textExtensions.has(path.extname(entry.name))) continue;
    if (!existsSync(filePath)) continue;

    const content = readFileSync(filePath, "utf8");
    const lines = content.split(/\r?\n/);

    lines.forEach((line, index) => {
      blockedPatterns.forEach(pattern => {
        if (line.includes(pattern)) {
          hits.push({ file: relativePath, line: index + 1, pattern });
        }
      });
    });
  }
}

function shouldIgnoreDirectory(name, relativeDirectory) {
  const normalized = relativeDirectory.endsWith("/")
    ? relativeDirectory
    : `${relativeDirectory}/`;
  return ignoredDirs.has(name)
    || ignoredPathPrefixes.some(prefix => normalized.startsWith(prefix));
}

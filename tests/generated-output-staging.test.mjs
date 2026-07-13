import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const repositoryRoot = process.cwd();
const stagingScript = path.join(repositoryRoot, "scripts", "stage-generated-output.sh");

test("generated-output staging succeeds when optional directories are missing", async () => {
  const fixture = await createFixture();

  try {
    await writeFile(path.join(fixture, "data", "universities.json"), '{"count":2}\n');
    await writeFile(path.join(fixture, "data", "institution-coverage-report.json"), '{"count":2}\n');
    await writeFile(path.join(fixture, "data", "aishe", "enrichment-queue.json"), '{"matched":["updated"]}\n');
    await writeFile(path.join(fixture, "data", "aishe", "official-website-status-index.json"), '{"rows":["updated"]}\n');
    await writeFile(path.join(fixture, "data", "aishe", "official-website-verification-summary.json"), '{"count":2}\n');
    await writeFile(path.join(fixture, "data", "aishe", "national-institution-enrichment-index.json"), '{"rows":["updated"]}\n');
    await writeFile(path.join(fixture, "data", "aishe", "national-institution-enrichment-summary.json"), '{"count":2}\n');
    await writeFile(path.join(fixture, ".seo", "seo-manifest.json"), '{"pages":["updated"]}\n');
    await writeFile(path.join(fixture, "sitemap.xml"), "<sitemapindex>updated</sitemapindex>\n");

    run("bash", ["scripts/stage-generated-output.sh"], fixture);
    const staged = stagedFiles(fixture);

    assert.deepEqual(staged, [
      ".seo/seo-manifest.json",
      "data/aishe/enrichment-queue.json",
      "data/aishe/national-institution-enrichment-index.json",
      "data/aishe/national-institution-enrichment-summary.json",
      "data/aishe/official-website-status-index.json",
      "data/aishe/official-website-verification-summary.json",
      "data/institution-coverage-report.json",
      "data/universities.json",
      "sitemap.xml"
    ]);
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});

test("generated-output staging captures deleted generated directories and sitemaps", async () => {
  const fixture = await createFixture({ includeGeneratedDirectory: true });

  try {
    await rm(path.join(fixture, "questions"), { recursive: true, force: true });
    await rm(path.join(fixture, "sitemap-questions.xml"), { force: true });

    run("bash", ["scripts/stage-generated-output.sh"], fixture);
    const staged = stagedFiles(fixture);

    assert.deepEqual(staged, [
      "questions/example/index.html",
      "sitemap-questions.xml"
    ]);
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});

async function createFixture({ includeGeneratedDirectory = false } = {}) {
  const fixture = await mkdtemp(path.join(os.tmpdir(), "scholyn-generated-stage-"));
  await mkdir(path.join(fixture, "data", "aishe"), { recursive: true });
  await mkdir(path.join(fixture, ".seo"), { recursive: true });
  await mkdir(path.join(fixture, "scripts"), { recursive: true });
  await copyFile(stagingScript, path.join(fixture, "scripts", "stage-generated-output.sh"));
  await writeFile(path.join(fixture, "data", "universities.json"), '{"count":1}\n');
  await writeFile(path.join(fixture, "data", "institution-coverage-report.json"), '{"count":1}\n');
  await writeFile(path.join(fixture, "data", "aishe", "enrichment-queue.json"), '{"matched":[]}\n');
  await writeFile(path.join(fixture, "data", "aishe", "official-website-status-index.json"), '{"rows":[]}\n');
  await writeFile(path.join(fixture, "data", "aishe", "official-website-verification-summary.json"), '{"count":1}\n');
  await writeFile(path.join(fixture, "data", "aishe", "national-institution-enrichment-index.json"), '{"rows":[]}\n');
  await writeFile(path.join(fixture, "data", "aishe", "national-institution-enrichment-summary.json"), '{"count":1}\n');
  await writeFile(path.join(fixture, ".seo", "seo-manifest.json"), '{"pages":[]}\n');
  await writeFile(path.join(fixture, "sitemap.xml"), "<sitemapindex></sitemapindex>\n");

  if (includeGeneratedDirectory) {
    await mkdir(path.join(fixture, "questions", "example"), { recursive: true });
    await writeFile(path.join(fixture, "questions", "example", "index.html"), "<h1>Example</h1>\n");
    await writeFile(path.join(fixture, "sitemap-questions.xml"), "<urlset></urlset>\n");
  }

  run("git", ["init"], fixture);
  run("git", ["config", "user.name", "Scholyn Test"], fixture);
  run("git", ["config", "user.email", "test@scholyn.invalid"], fixture);
  run("git", ["add", "-A"], fixture);
  run("git", ["commit", "-m", "Initial generated output"], fixture);
  return fixture;
}

function stagedFiles(cwd) {
  const output = run("git", ["diff", "--cached", "--name-only"], cwd).trim();
  return output ? output.split("\n").sort() : [];
}

function run(command, args, cwd) {
  return execFileSync(command, args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"]
  });
}

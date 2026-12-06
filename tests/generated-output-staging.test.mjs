import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const repositoryRoot = process.cwd();
const stagingScript = path.join(repositoryRoot, "scripts", "stage-generated-output.sh");
const bashUnavailable = !hasCommand("bash");

test("generated-output staging succeeds when optional directories are missing", { skip: bashUnavailable ? "bash is not available on this test host" : false }, async () => {
  const fixture = await createFixture();

  try {
    await writeFile(path.join(fixture, "data", "generated", "institutions", "universities.json"), '{"count":2}\n');
    await writeFile(path.join(fixture, "data", "generated", "institutions", "search-index.json"), '{"count":2}\n');
    await writeFile(path.join(fixture, "data", "generated", "institutions", "coverage-report.json"), '{"count":2}\n');
    await writeFile(path.join(fixture, "data", "staging", "institutions", "aishe-enrichment-queue.json"), '{"matched":["updated"]}\n');
    await writeFile(path.join(fixture, "data", "staging", "institutions", "official-website-status-index.json"), '{"rows":["updated"]}\n');
    await writeFile(path.join(fixture, "data", "staging", "institutions", "official-website-verification-summary.json"), '{"count":2}\n');
    await writeFile(path.join(fixture, "data", "generated", "institutions", "national-enrichment-index.json"), '{"rows":["updated"]}\n');
    await writeFile(path.join(fixture, "data", "generated", "institutions", "national-enrichment-summary.json"), '{"count":2}\n');
    await writeFile(path.join(fixture, ".seo", "seo-manifest.json"), '{"pages":["updated"]}\n');
    await writeFile(path.join(fixture, "sitemap.xml"), "<sitemapindex>updated</sitemapindex>\n");
    await mkdir(path.join(fixture, "data", "course-candidates"), { recursive: true });
    await writeFile(path.join(fixture, "data", "course-candidates", "candidates-001.json"), '{"candidates":[]}\n');

    run("bash", ["scripts/stage-generated-output.sh"], fixture);
    const staged = stagedFiles(fixture);

    assert.deepEqual(staged, [
      "data/course-candidates/candidates-001.json",
      "data/generated/institutions/coverage-report.json",
      "data/generated/institutions/national-enrichment-index.json",
      "data/generated/institutions/national-enrichment-summary.json",
      "data/generated/institutions/search-index.json",
      "data/staging/institutions/aishe-enrichment-queue.json",
      "data/staging/institutions/official-website-status-index.json",
      "data/staging/institutions/official-website-verification-summary.json",
      "sitemap.xml"
    ]);
    assert.ok(!staged.includes(".seo/seo-manifest.json"));
    assert.ok(!staged.includes("data/generated/institutions/universities.json"));
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});

test("generated-output staging captures deleted generated directories and sitemaps", { skip: bashUnavailable ? "bash is not available on this test host" : false }, async () => {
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
  await mkdir(path.join(fixture, "data", "generated", "institutions"), { recursive: true });
  await mkdir(path.join(fixture, "data", "staging", "institutions"), { recursive: true });
  await mkdir(path.join(fixture, ".seo"), { recursive: true });
  await mkdir(path.join(fixture, "scripts"), { recursive: true });
  await copyFile(stagingScript, path.join(fixture, "scripts", "stage-generated-output.sh"));
  await writeFile(path.join(fixture, ".gitignore"), ".seo/\ndata/generated/institutions/universities.json\n");
  await writeFile(path.join(fixture, "data", "generated", "institutions", "universities.json"), '{"count":1}\n');
  await writeFile(path.join(fixture, "data", "generated", "institutions", "search-index.json"), '{"count":1}\n');
  await writeFile(path.join(fixture, "data", "generated", "institutions", "coverage-report.json"), '{"count":1}\n');
  await writeFile(path.join(fixture, "data", "staging", "institutions", "aishe-enrichment-queue.json"), '{"matched":[]}\n');
  await writeFile(path.join(fixture, "data", "staging", "institutions", "official-website-status-index.json"), '{"rows":[]}\n');
  await writeFile(path.join(fixture, "data", "staging", "institutions", "official-website-verification-summary.json"), '{"count":1}\n');
  await writeFile(path.join(fixture, "data", "generated", "institutions", "national-enrichment-index.json"), '{"rows":[]}\n');
  await writeFile(path.join(fixture, "data", "generated", "institutions", "national-enrichment-summary.json"), '{"count":1}\n');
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

function hasCommand(command) {
  try {
    execFileSync(command, ["--version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

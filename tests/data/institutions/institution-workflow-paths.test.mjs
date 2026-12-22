import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const testDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(testDir, path.basename(testDir) === "tests" ? ".." : "../../..");

function read(relativePath) {
  return fs.readFileSync(path.join(rootDir, relativePath), "utf8");
}

test('archived workflow — main generated-output verification runs for every main push and never repairs main', () => {
  const source = read('tests/fixtures/history/build.yml.txt');

  assert.match(source, /push:\s*\n\s*branches:\s*\n\s*- main/);
  assert.doesNotMatch(source, /\n\s*paths:/);
  assert.match(source, /contents: read/);
  assert.match(source, /npm run generated:assert-clean/);
  assert.doesNotMatch(source, /git commit/);
  assert.doesNotMatch(source, /git push/);
});

test('archived workflow — generated-output synchronization runs for every internal pull request and writes only to the PR branch', () => {
  const source = read('tests/fixtures/history/sync-generated-output-pr.yml.txt');

  assert.match(source, /pull_request:/);
  assert.doesNotMatch(source, /\n\s*paths:/);
  assert.match(source, /github\.event\.pull_request\.head\.repo\.full_name == github\.repository/);
  assert.match(source, /npm run build/);
  assert.match(source, /scripts\/stage-generated-output\.sh/);
  assert.match(source, /\[skip generated sync\]/);
  assert.match(source, /git push origin "HEAD:\$\{\{ github\.head_ref \}\}"/);
  assert.doesNotMatch(source, /git push origin main/);
});

test('canonical generation owns institution queues and derived output instead of workflow path filters', () => {
  const packageJson = JSON.parse(read('package.json'));

  assert.match(packageJson.scripts.generate, /data:institutions:migrate/);
  assert.match(packageJson.scripts.generate, /data:universities/);
  assert.match(packageJson.scripts.generate, /data:courses:candidates/);
  assert.match(packageJson.scripts.generate, /seo:institution-titles/);
  assert.match(packageJson.scripts.generate, /seo:sitemaps/);
  assert.match(packageJson.scripts['data:aishe:queue'], /build-aishe-enrichment-queue\.mjs/);
});

test("development preview guards both jobs and checks the deployed revision", () => {
  const workflow = read(".github/workflows/scholyn-development-preview.yml");
  assert.match(workflow, /branches: \[development\]/);
  // A pull request may build the preview, but cannot upload or deploy it.
  const branch = "github.ref == 'refs/heads/development'";
  const guard = label => workflow.split(label + "\n")[1]?.split("\n")[0].trim();
  assert.equal(guard("  build:"), `if: ${branch} || github.event_name == 'pull_request'`);
  assert.equal(guard("      - name: Upload preview artifact"), `if: ${branch} && github.event_name != 'pull_request'`);
  assert.equal(guard("  deploy:"), `if: ${branch}`);
  assert.match(workflow, /check-github-pages-links\.py/);
  assert.match(workflow, /\.commit == \$sha and \.branch == "development" and \.firebase == "disabled"/);
  assert.doesNotMatch(workflow, /firebase deploy|contents: write/);
});

test("isolated QA covers the Windows file writer and loopback Firebase services", () => {
  const workflow = read(".github/workflows/scholyn-isolated-checks.yml");
  const config = JSON.parse(read("firebase.emulators.json"));
  assert.match(workflow, /windows-latest[\s\S]+node --test tests\/write-file-retry\.test\.mjs/);
  assert.match(workflow, /emulators:exec\s+--project demo-scholyn --config firebase\.emulators\.json/);
  assert.match(workflow, /--only auth,firestore/);
  assert.doesNotMatch(workflow, /firebase deploy|contents: write/);
  assert.equal(config.firestore.rules, "firestore.rules");
  for (const service of ["auth", "firestore"]) {
    assert.equal(config.emulators[service].host, "127.0.0.1");
  }
});

test("archived checks use unmodified Git blobs from repository history", () => {
  const origin = JSON.parse(read("tests/fixtures/history/origin.json"));
  assert.equal(Object.keys(origin).length, 27);
  for (const [file, {commit, sha}] of Object.entries(origin)) {
    const name = path.basename(file) + (file.endsWith(".yml") ? ".txt" : "");
    const data = read("tests/fixtures/history/" + name).replaceAll("\r\n", "\n");
    assert.match(commit, /^[a-f0-9]{40}$/);
    const hash = createHash("sha1").update("blob " + Buffer.byteLength(data) + "\0").update(data).digest("hex");
    assert.equal(hash, sha, file);
  }
});

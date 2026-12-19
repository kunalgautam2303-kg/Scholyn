import assert from "node:assert/strict";
import fs from "node:fs/promises";
import test from "node:test";
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const regularSourceFile = "data/archive/institution-batches/institution-overrides-colleges-batch-2000-deep-enrichment.json";
const architectureSourceFile = "data/archive/institution-batches/institution-overrides-architecture-institutions-batch-2000-deep-enrichment.json";
const auditFile = "data/college-deep-official-source-enrichment-pack-1-audit.json";
const reviewedIds = [
  "aishe-c-10",
  "aishe-c-1000",
  "aishe-c-10000",
  "aditya-academy-of-architecture-and-design"
];

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, "utf8"));
}

test("college deep enrichment pack 1 uses institution-owned sources only", async () => {
  const regular = await readJson(regularSourceFile);
  const architecture = await readJson(architectureSourceFile);
  const records = [...regular.universities, ...architecture.universities];

  assert.equal(regular.meta?.recordCount, 3);
  assert.equal(architecture.meta?.recordCount, 1);
  assert.deepEqual(records.map(record => record.id).sort(), [...reviewedIds].sort());

  for (const record of records) {
    assert.equal(record.reviewStatus, "official-source-enriched", record.id);
    assert.equal(record.officialWebsiteVerificationStatus, "verified", record.id);
    assert.ok(record.summary && !record.summary.includes("current courses, fees, admissions and placements stay pending"), record.id);
    assert.ok(record.officialLinks?.length >= 1, record.id);
    assert.ok(record.officialLinks.every(link => allowedSourceHost(record.id, link.url)), record.id);
  }
});

test("Siddartha College of Education publishes official B.Ed, fee, facilities, placement page and contact details", async () => {
  const regular = await readJson(regularSourceFile);
  const record = regular.universities.find(item => item.id === "aishe-c-10000");

  assert.ok(record.programs.some(program => program.name === "Bachelor of Education (B.Ed)" && program.duration === "2 years"));
  assert.equal(host(record.feeSource), "svvssiddarthbedjkd.org");
  assert.ok(record.admissionProfile?.feeStructure?.items?.some(item => item.amount.includes("Rs. 10,150")));
  assert.ok(record.admissionProfile?.feeStructure?.items?.some(item => item.amount.includes("Rs. 37,150")));
  assert.ok(record.facilities.includes("ICT lab"));
  assert.ok(record.placement?.summary.includes("No salary"));
  assert.equal(host(record.contact?.sourceUrl), "svvssiddarthbedjkd.org");
});

test("AAAD publishes official architecture and design programmes without unsupported fee or outcome claims", async () => {
  const architecture = await readJson(architectureSourceFile);
  const [record] = architecture.universities;

  assert.ok(record.programs.some(program => program.name === "Bachelor of Architecture (B.Arch)" && program.duration === "5 years"));
  assert.ok(record.programs.some(program => program.name === "B.Sc Interior Design and Decoration" && program.duration.includes("3 years")));
  assert.equal(record.feeSource, undefined);
  assert.equal(record.placement, undefined);
  assert.ok(record.accreditation.some(value => value.includes("COA code KA35")));
  assert.ok(record.facilities.includes("CAD lab"));
  assert.equal(host(record.contact?.sourceUrl), "aaad.in");
});

test("official-source boundaries are explicit for partial-source colleges", async () => {
  const regular = await readJson(regularSourceFile);
  const virani = regular.universities.find(item => item.id === "aishe-c-1000");
  const ipr = regular.universities.find(item => item.id === "aishe-c-10");
  const text = `${await fs.readFile(regularSourceFile, "utf8")}\n${await fs.readFile(architectureSourceFile, "utf8")}`;

  assert.ok(virani.admissionProcess.includes("returned 404"));
  assert.equal(virani.feeSource, undefined);
  assert.ok(virani.streams.includes("Computer Science and IT"));
  assert.ok(ipr.admissionProcess.includes("active advertisement"));
  assert.ok(ipr.accreditation.some(value => value.includes("Department of Atomic Energy")));

  for (const key of ["averagePackage", "highestPackage", "placementRate", "recruiters", "ranking", "rankings"]) {
    assert.equal(text.includes(`"${key}"`), false, `${key} must remain absent`);
  }
});

test("official-source boundaries are explicit for partial-source colleges (historical audit)", { skip: __skipIfMissing('data/college-deep-official-source-enrichment-pack-1-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.sourcePolicy?.thirdPartyClaimsUsed, false);
});

test("college deep enrichment pack 1 is promoted into canonical domains", async () => {
  const [
    institutions,
    programs,
    admissions,
    fees,
    placements,
    accreditation,
    facilities,
    contacts,
    verification
  ] = await Promise.all([
    readJson("data/institutions/institutions.json"),
    readJson("data/institutions/programs.json"),
    readJson("data/institutions/admissions.json"),
    readJson("data/institutions/fees.json"),
    readJson("data/institutions/placements.json"),
    readJson("data/institutions/accreditation.json"),
    readJson("data/institutions/facilities.json"),
    readJson("data/institutions/contacts.json"),
    readJson("data/institutions/verification.json")
  ]);

  for (const id of reviewedIds) {
    assert.equal(institutions.institutions.find(record => record.id === id)?.publicationStatus, "verified", id);
    assert.ok(contacts.contacts.some(record => record.institutionId === id), id);
    assert.ok(facilities.facilities.some(record => record.institutionId === id), id);
    assert.equal(verification.verifications.find(record => record.institutionId === id && record.dataset === "institutions")?.status, "verified", id);
  }

  assert.ok(programs.programs.some(record => record.institutionId === "aishe-c-10000" && record.name === "Bachelor of Education (B.Ed)"));
  assert.ok(fees.fees.some(record => record.institutionId === "aishe-c-10000" && host(record.feeSource) === "svvssiddarthbedjkd.org"));
  assert.ok(placements.placements.some(record => record.institutionId === "aishe-c-10000"));
  assert.ok(accreditation.accreditation.some(record => record.institutionId === "aditya-academy-of-architecture-and-design"));
  assert.ok(admissions.admissions.some(record => record.institutionId === "aishe-c-1000" && record.admissionProcess.includes("returned 404")));
});

test("AISHE queue keeps exact-code IPR enrichment matched despite shared official host", async () => {
  const [queue, generated] = await Promise.all([
    readJson("data/staging/institutions/aishe-enrichment-queue.json"),
    readJson("data/generated/institutions/universities.json")
  ]);
  const matched = queue.matched.find(record => record.curatedId === "aishe-c-10");
  const ambiguous = queue.ambiguous.find(record => String(record.curatedId || "").split("|").includes("aishe-c-10"));
  const generatedRecord = [...(generated.universities || []), ...(generated.internalOnlyUniversities || [])].find(record => record.id === "aishe-c-10");

  assert.equal(generatedRecord?.aisheCode, "C-10");
  assert.equal(generatedRecord?.reviewStatus, "official-source-enriched");
  assert.equal(Boolean(matched), (generated.universities || []).some(record => record.id === "aishe-c-10"));
  if (matched) {
    assert.equal(matched.aisheCode, "C-10");
    assert.equal(matched.matchSignals.includes("exact-aishe-code"), true);
  }
  assert.equal(ambiguous, undefined);
});

function host(value) {
  return new URL(value).hostname.toLowerCase().replace(/^www\./, "");
}

function allowedSourceHost(id, value) {
  const sourceHost = host(value);
  const allowed = {
    "aishe-c-10": new Set(["ipr.res.in"]),
    "aishe-c-1000": new Set(["vsc.edu.in"]),
    "aishe-c-10000": new Set(["svvssiddarthbedjkd.org"]),
    "aditya-academy-of-architecture-and-design": new Set(["aaad.in", "coa.gov.in"])
  }[id];
  return allowed?.has(sourceHost);
}

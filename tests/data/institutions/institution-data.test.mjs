import assert from "node:assert/strict";
import test from "node:test";
import {
  describeInstitutionSourceFile,
  mergeInstitutionRecords,
  mergeUniqueArrays,
  resolveStableGeneratedAt,
  sortInstitutionSourceFiles
} from "../../../scripts/institution-data-utils.mjs";

test("institution source ordering uses data family before batch number", () => {
  const files = [
    "institution-overrides-law-colleges-batch-1.json",
    "institution-overrides-universities-batch-20.json",
    "institution-overrides-medical-colleges-batch-1.json",
    "institution-overrides-private-universities-batch-3.json",
    "institution-overrides-design-batch-10.json",
    "institution-overrides-institutes-batch-19.json",
    "institution-overrides-colleges-batch-12.json",
    "institution-overrides-fddi-institutes-batch-1.json",
    "institution-overrides-pci-pharmacy-colleges-batch-1.json",
    "institution-overrides-special-registry-batch-99.json",
    "institution-overrides.json"
  ];

  assert.deepEqual(files.sort(sortInstitutionSourceFiles), [
    "institution-overrides.json",
    "institution-overrides-special-registry-batch-99.json",
    "institution-overrides-universities-batch-20.json",
    "institution-overrides-private-universities-batch-3.json",
    "institution-overrides-institutes-batch-19.json",
    "institution-overrides-design-batch-10.json",
    "institution-overrides-fddi-institutes-batch-1.json",
    "institution-overrides-colleges-batch-12.json",
    "institution-overrides-medical-colleges-batch-1.json",
    "institution-overrides-law-colleges-batch-1.json",
    "institution-overrides-pci-pharmacy-colleges-batch-1.json"
  ]);
});

test("source descriptors classify specialist files before generic substring matches", () => {
  assert.equal(describeInstitutionSourceFile("institution-overrides-fddi-institutes-batch-1.json").family, "fddi");
  assert.equal(describeInstitutionSourceFile("institution-overrides-medical-colleges-batch-3.json").family, "medicalColleges");
  assert.equal(describeInstitutionSourceFile("institution-overrides-private-universities-batch-4.json").family, "privateUniversities");
  assert.equal(describeInstitutionSourceFile("institution-overrides-inc-nursing-institutions-batch-1.json").family, "professionalInstitutions");
  assert.equal(describeInstitutionSourceFile("institution-overrides-coa-architecture-institutions-batch-1.json").family, "professionalInstitutions");
  assert.equal(describeInstitutionSourceFile("institution-overrides-aicte-technical-institutions-batch-1.json").family, "professionalInstitutions");
});

test("institution merging preserves populated values and combines unique arrays", () => {
  const merged = mergeInstitutionRecords(
    {
      id: "example-institution",
      name: "Example University",
      city: "Delhi",
      streams: ["Engineering", "Design"],
      entranceExams: ["JEE Main"],
      accreditation: { naac: "A", nba: false }
    },
    {
      name: "Example Institute of Technology",
      city: "",
      streams: ["Engineering", "Medicine"],
      entranceExams: ["JEE Main", "NEET UG"],
      accreditation: { nba: true },
      indexable: false
    }
  );

  assert.equal(merged.name, "Example Institute of Technology");
  assert.equal(merged.city, "Delhi");
  assert.deepEqual(merged.streams, ["Engineering", "Design", "Medicine"]);
  assert.deepEqual(merged.entranceExams, ["JEE Main", "NEET UG"]);
  assert.deepEqual(merged.accreditation, { naac: "A", nba: true });
  assert.equal(merged.indexable, false);
});

test("array merging deduplicates equivalent objects regardless of key order", () => {
  const values = mergeUniqueArrays(
    [{ label: "Official website", url: "https://example.edu" }],
    [{ url: "https://example.edu", label: "Official website" }]
  );

  assert.equal(values.length, 1);
});

test("unchanged generated output preserves its previous timestamp", () => {
  const previous = {
    meta: { generatedAt: "2026-07-10T08:00:00.000Z", count: 2 },
    records: [{ id: "a" }, { id: "b" }]
  };
  const next = {
    meta: { generatedAt: "", count: 2 },
    records: [{ id: "a" }, { id: "b" }]
  };

  assert.equal(
    resolveStableGeneratedAt(previous, next, ["meta", "generatedAt"], "2026-07-10T09:00:00.000Z"),
    "2026-07-10T08:00:00.000Z"
  );
});

test("changed generated output receives a new timestamp", () => {
  const previous = {
    generatedAt: "2026-07-10T08:00:00.000Z",
    count: 2
  };
  const next = {
    generatedAt: "",
    count: 3
  };

  assert.equal(
    resolveStableGeneratedAt(previous, next, ["generatedAt"], "2026-07-10T09:00:00.000Z"),
    "2026-07-10T09:00:00.000Z"
  );
});

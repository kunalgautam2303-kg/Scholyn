import assert from "node:assert/strict";
import test from "node:test";
import { SEO_CONFIG } from "../../../scripts/scholyn-seo/config.mjs";
import { qualityReport } from "../../../scripts/scholyn-seo/content-quality.mjs";

const universityConfig = SEO_CONFIG.collections.universities;
const basicInstitution = {
  id: "basic-design-institute",
  name: "Basic Design Institute",
  city: "Noida",
  state: "Uttar Pradesh",
  country: "India",
  reviewStatus: "source-limited",
  indexable: false
};

test("basic institution identity publishes without programmes or manual verification", () => {
  const report = qualityReport("universities", basicInstitution, universityConfig);
  assert.equal(report.publishable, true, report.errors.join("; "));
  assert.equal(report.missingSections.length, 0);
});
test("available course and fee data does not require source verification to publish", () => {
  const report = qualityReport("universities", {
    ...basicInstitution,
    programs: [{ name: "Bachelor of Design", annualFee: "INR 250000" }]
  }, universityConfig);
  assert.equal(report.publishable, true, report.errors.join("; "));
});

test("missing optional sections do not block institution publication", () => {
  const report = qualityReport("universities", {
    id: "identity-only-college",
    name: "Identity Only College"
  }, universityConfig);
  assert.equal(report.publishable, true, report.errors.join("; "));
});

test("superseded institution records remain excluded to prevent duplicate profiles", () => {
  const report = qualityReport("universities", {
    ...basicInstitution,
    supersededBy: "replacement-institute"
  }, universityConfig);
  assert.equal(report.publishable, false);
  assert.match(report.errors.join(" "), /Superseded institution record/);
});

test("institution publication still requires a stable identity", () => {
  const report = qualityReport("universities", {}, universityConfig);
  assert.equal(report.publishable, false);
  assert.match(report.errors.join(" "), /Missing title|Missing slug/);
});

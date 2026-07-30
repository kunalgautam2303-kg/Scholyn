import assert from "node:assert/strict";
import test from "node:test";
import { SEO_CONFIG } from "../scripts/scholyn-seo/config.mjs";
import { qualityReport } from "../scripts/scholyn-seo/content-quality.mjs";

const verifiedInstitution = {
  id: "verified-design-institute",
  name: "Verified Design Institute",
  summary: "A concise institution profile backed by dated institution-owned programme and admissions evidence.",
  city: "Noida",
  state: "Uttar Pradesh",
  country: "India",
  location: "Noida, Uttar Pradesh, India",
  officialWebsite: "https://example.edu/",
  officialWebsiteVerificationStatus: "verified",
  admissionsWebsite: "https://example.edu/admissions/",
  admissionProcess: "Applicants must follow the current eligibility and selection process published by the institution.",
  admissions: "Applicants must follow the current eligibility and selection process published by the institution.",
  programs: [
    {
      name: "Bachelor of Design",
      level: "UG",
      duration: "4 years",
      eligibility: "Class 12 under the current official admission rules.",
      sourceUrl: "https://example.edu/programmes/bdes/"
    }
  ],
  officialLinks: [
    {
      name: "Official programme page",
      url: "https://example.edu/programmes/bdes/",
      sourceType: "official-page"
    }
  ],
  lastVerifiedAt: "2026-07-30",
  nextReviewAt: "2027-01-30",
  reviewStatus: "official-source-enriched"
};

const universityConfig = SEO_CONFIG.collections.universities;

test("verified institution profiles do not require 1,200 words or invented fees", () => {
  const report = qualityReport("universities", verifiedInstitution, universityConfig);

  assert.ok(report.contentWords < 1200);
  assert.equal(report.publishable, true, report.errors.join("; "));
  assert.doesNotMatch(report.errors.join(" "), /Content is thin|Missing official fee value/);
});

test("source-limited institution profiles remain unpublished", () => {
  const report = qualityReport("universities", {
    ...verifiedInstitution,
    reviewStatus: "source-limited"
  }, universityConfig);

  assert.equal(report.publishable, false);
});

test("published numeric fees still require an official fee source", () => {
  const report = qualityReport("universities", {
    ...verifiedInstitution,
    programs: [
      {
        ...verifiedInstitution.programs[0],
        annualFee: "INR 250000"
      }
    ]
  }, universityConfig);

  assert.equal(report.publishable, false);
  assert.match(report.errors.join(" "), /official fee source URL is missing/);
});

test("verified programme claims still require an official course source", () => {
  const report = qualityReport("universities", {
    ...verifiedInstitution,
    programs: [
      {
        name: "Bachelor of Design",
        level: "UG"
      }
    ]
  }, universityConfig);

  assert.equal(report.publishable, false);
  assert.match(report.errors.join(" "), /Missing official course source URL/);
});

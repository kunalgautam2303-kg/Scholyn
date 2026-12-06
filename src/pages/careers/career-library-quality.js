"use strict";

/*
 * Career Library quality overlay.
 * Loaded immediately after career-library.js, before DOMContentLoaded fires.
 * It makes the browse/search surface obey the same fail-closed policy as the
 * career detail page: unreviewed legacy JSON may provide identity only, never
 * factual summary/eligibility/scope claims.
 */

(() => {
  const trustedStatuses = new Set(["approved", "verified", "published", "final", "official-source-enriched"]);
  const trustedSourceTypes = new Set([
    "official",
    "government",
    "regulator",
    "professional-body",
    "official-institute",
    "official-university",
    "occupational-authority"
  ]);

  function sourceIsAuthoritative(source) {
    if (!source?.url) return false;
    if (trustedSourceTypes.has(String(source.sourceType || "").toLowerCase())) return true;
    try {
      const host = new URL(source.url).hostname.toLowerCase();
      return host.endsWith(".gov.in") || host.endsWith(".nic.in") || host.endsWith(".gov") || host.endsWith(".edu") || host.endsWith(".ac.in");
    } catch {
      return false;
    }
  }

  function isVetted(record) {
    return Boolean(
      record &&
      record.profileComplete === true &&
      trustedStatuses.has(String(record.reviewStatus || "").toLowerCase()) &&
      String(record.overview || "").trim().length >= 120 &&
      String(record.educationPath || "").trim().length >= 30 &&
      Array.isArray(record.skills) && record.skills.length >= 4 &&
      Array.isArray(record.sources) && record.sources.some(sourceIsAuthoritative)
    );
  }

  const originalMakeCareerRecord = makeCareerRecord;

  makeCareerRecord = function qualityAwareCareerRecord(identity = {}, detailCareer = {}, detailData = {}, domain = {}) {
    const record = originalMakeCareerRecord(identity, detailCareer, detailData, domain);
    if (isVetted(record)) return { ...record, profileVerified: true };

    return {
      id: record.id,
      name: record.name,
      domainId: record.domainId,
      domainName: record.domainName,
      domainDescription: record.domainDescription,
      profileComplete: false,
      profileVerified: false
    };
  };

  window.ScholynCareerQuality = Object.freeze({ isVetted, sourceIsAuthoritative });
})();

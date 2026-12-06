"use strict";

/*
 * RETIRED: this script previously expanded Career Library records by applying
 * domain-wide templates for overview, salary, entrance exams, institutions,
 * recruiters, skills and progression. That behaviour produced plausible-looking
 * but career-inaccurate public content.
 *
 * Career factual content must now be authored career-by-career in the relevant
 * data/*-details.json file and must satisfy the verified-content runtime and the
 * Phase 2 semantic publication gate. Missing evidence is an editorial-review
 * state; it must never be replaced by generic facts.
 */

throw new Error(
  "scripts/enrich-career-library.js is retired. Add role-specific, sourced career profiles instead of generating domain-template content."
);

#!/usr/bin/env node
import { SEO_CONFIG } from './scholyn-seo/config.mjs';
import { loadCollections } from './scholyn-seo/data-loader.mjs';
import { buildPublicationReports } from './scholyn-seo/publication-quality.mjs';

const collections = await loadCollections();
const careers = collections.careers || [];
const reports = buildPublicationReports('careers', careers, SEO_CONFIG.collections.careers);
const failures = reports.filter((report) => report.basePublishable && (report.semanticErrors || []).length);
const semanticExcluded = reports.filter((report) => (report.semanticErrors || []).length);

if (failures.length) {
  console.error(`Career content integrity validation failed for ${failures.length} otherwise-publishable record(s).`);
  for (const failure of failures) {
    console.error(`- ${failure.title}: ${failure.semanticErrors.join('; ')}`);
  }
  process.exitCode = 1;
} else {
  console.log(`Career content integrity validation passed for ${careers.length} loaded career record(s). Semantic audit excludes ${semanticExcluded.length} record(s); none can bypass the publication gate.`);
}

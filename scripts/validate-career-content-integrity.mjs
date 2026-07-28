#!/usr/bin/env node
import { careerContentIntegrityErrors } from './scholyn-seo/career-content-integrity.mjs';
import { qualityReport } from './scholyn-seo/content-quality.mjs';
import { SEO_CONFIG } from './scholyn-seo/config.mjs';
import { loadCollections } from './scholyn-seo/data-loader.mjs';

const collections = await loadCollections();
const careers = collections.careers || [];
const failures = [];

for (const career of careers) {
  const baseReport = qualityReport('careers', career, SEO_CONFIG.collections.careers);
  if (!baseReport.publishable) continue;

  const integrityErrors = careerContentIntegrityErrors(career, baseReport.title);
  if (integrityErrors.length) {
    failures.push({
      title: baseReport.title,
      slug: baseReport.slug,
      sourceFile: career._sourceFile || '',
      errors: integrityErrors
    });
  }
}

if (failures.length) {
  console.error(`Career content integrity validation failed for ${failures.length} publishable record(s).`);
  for (const failure of failures) {
    const source = failure.sourceFile ? ` [${failure.sourceFile}]` : '';
    console.error(`- ${failure.title}${source}: ${failure.errors.join('; ')}`);
  }
  process.exitCode = 1;
} else {
  console.log(`Career content integrity validation passed for ${careers.length} loaded career record(s).`);
}

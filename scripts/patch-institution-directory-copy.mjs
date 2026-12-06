#!/usr/bin/env node
import fs from 'node:fs/promises';

const file = 'universities/index.html';
let html = await fs.readFile(file, 'utf8');

html = html
  .replace(/Verified Institution Directory/gi, 'University Directory')
  .replace(/Verified Institutions/gi, 'University Directory')
  .replace(/Browse verified institution directory/gi, 'Browse University Directory')
  .replace(/Browse the complete national institution directory/gi, 'Browse University Directory')
  .replace(/Browse programme-verified institution directory/gi, 'Browse University Directory')
  .replace(/Search the AISHE Higher Education Institution Directory/gi, 'Search University Directory')
  .replace(/Search Verified Higher Education Institutions/gi, 'Search University Directory')
  .replace(/Search Universities & Institutes with Verified Programmes/gi, 'Search University Directory')
  .replace(/Search the AISHE registry/gi, 'Search University Directory')
  .replace(/Search verified institutions/gi, 'Search University Directory')
  .replace(/Search programme-verified institutions/gi, 'Search University Directory')
  .replace(/<small>AISHE identities<\/small>/gi, '<small>Programme-verified universities & institutions</small>')
  .replace(/<small>Verified institutions<\/small>/gi, '<small>Programme-verified universities & institutions</small>')
  .replace(/<small>Programme-verified institutions<\/small>/gi, '<small>Programme-verified universities & institutions</small>')
  .replace(/Loading the compact official registry snapshot…/gi, 'Loading University Directory records…')
  .replace(/Loading verified institution records…/gi, 'Loading University Directory records…')
  .replace(/Loading programme-verified institution records…/gi, 'Loading University Directory records…')
  .replace(/Filter AISHE registry by category/gi, 'Filter University Directory by category')
  .replace(/Filter verified institutions by category/gi, 'Filter University Directory by category')
  .replace(/Filter programme-verified institutions by category/gi, 'Filter University Directory by category')
  .replace(/Filter AISHE registry by state/gi, 'Filter University Directory by state')
  .replace(/Filter verified institutions by state/gi, 'Filter University Directory by state')
  .replace(/Filter programme-verified institutions by state/gi, 'Filter University Directory by state')
  .replace(
    /Explore Indian universities, colleges and institutes by course, stream, entrance exam, city and state, with curated Scholyn profiles and separate AISHE identity records\./i,
    'Explore the Scholyn University Directory with programme-verified universities, colleges and institutes backed by official programme or course sources.'
  )
  .replace(
    /Explore Indian universities, colleges and institutes whose offered programmes are verified from official programme or course sources\./i,
    'Explore the Scholyn University Directory with programme-verified universities, colleges and institutes backed by official programme or course sources.'
  )
  .replace(
    /Explore institutions with verified offered-programme information\. Admissions, fees, scholarships, placements and facilities are shown when separately verified, but missing optional sections do not hide an institution that has verified programmes\./i,
    'The University Directory publishes institutions with verified offered-programme information. Admissions, fees, scholarships, placements and facilities are shown when separately verified.'
  )
  .replace(
    /This public search contains institutions with verified offered-programme data\. Source identities without verified programmes remain in the internal enrichment registry\./i,
    'The University Directory contains public institutions with verified offered-programme data. Source identities without verified programmes remain in the internal enrichment registry.'
  );

await fs.writeFile(file, html, 'utf8');
console.log('University Directory copy aligned with programme-backed institution publication.');

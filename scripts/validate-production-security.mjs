#!/usr/bin/env node
import fs from 'node:fs';

const errors = [];
const firebase = JSON.parse(fs.readFileSync('firebase.json','utf8'));
const globalHeaders = (firebase.hosting?.headers || []).find((entry) => entry.source === '**')?.headers || [];
const csp = globalHeaders.find((header) => header.key === 'Content-Security-Policy')?.value || '';

for (const directive of ["default-src 'self'","object-src 'none'","base-uri 'self'","frame-ancestors 'self'","upgrade-insecure-requests"]) {
  if (!csp.includes(directive)) errors.push(`Content-Security-Policy is missing required directive: ${directive}`);
}
if (!csp.includes('https://www.gstatic.com')) errors.push('CSP must permit Firebase SDK modules from www.gstatic.com.');
if (!csp.includes('https://fonts.googleapis.com') || !csp.includes('https://cdn.jsdelivr.net')) {
  errors.push('CSP must permit the currently used Google Fonts and Bootstrap Icons stylesheets.');
}

for (const file of ['assets/js/dashboard-suite.js','src/pages/dashboards/dashboard-suite.js']) {
  const text = fs.readFileSync(file,'utf8');
  for (const token of ['Activated For Testing','simulated payment','Activate for testing','data-onboarding-activate','test payment step']) {
    if (text.includes(token)) errors.push(`${file}: production test-activation token remains: ${token}`);
  }
}

const source = fs.readFileSync('src/pages/dashboards/dashboard-suite.js','utf8');
const deployed = fs.readFileSync('assets/js/dashboard-suite.js','utf8');
if (source !== deployed) errors.push('Dashboard source/deploy mirror drift: src/pages/dashboards/dashboard-suite.js != assets/js/dashboard-suite.js');

if (errors.length) {
  console.error(`Production security validation failed with ${errors.length} issue(s):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}
console.log('Production security validation passed: CSP present, test activation removed, dashboard mirrors synchronized.');

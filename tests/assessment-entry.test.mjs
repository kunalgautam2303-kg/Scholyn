import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {removeRetiredAssessmentLinks} from '../tools/build/retired-assessment.mjs';
const read=f=>fs.readFileSync(f,'utf8');
test('new paid assessment launcher stays on the homepage and links to the separate public entry',()=>{
 const home=read('index.html'), css=read('assets/css/assessment-entry.css');
 assert.equal(home.match(/id="assessment-launcher"/g)?.length,1);
 assert.match(home,/id="assessment-launcher"[^>]*href="\.\/assessment-access\/"/);
 assert.doesNotMatch(home,/₹\s*110|110 per assessment/);
 assert.match(home,/assessment-launcher-copy"><strong>Career Assessment<\/strong>/);
 assert.match(css,/\.assessment-launcher \{[^}]*position: fixed;[^}]*inset-inline-start:[^}]*bottom:/s);
 assert.match(css,/prefers-reduced-motion/);
 assert.equal(removeRetiredAssessmentLinks(home),home,'new path must survive the retirement guard');
 assert.equal(read('src/pages/public/home/index.source.html'),home);
});
test('the public entry describes the price but cannot start an unpaid assessment or collect private details',()=>{
 const landing=read('assessment-access/index.html');
 assert.match(landing,/₹110/);
 assert.match(landing,/Online checkout is not open yet/);
 assert.match(landing,/noindex,nofollow/);
 assert.doesNotMatch(landing,/<script\b|<form\b|item-banks|assessment-engine|firebase-hooks|btnDemoFill|data-auth-gate/i);
 assert.ok(!fs.existsSync('assessment/data/item-banks.js'),'paid answers must not be published');
 assert.ok(!fs.existsSync('assessment/js/assessment-engine.js'),'paid engine must not be published');
});

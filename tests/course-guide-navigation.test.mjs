import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {matchesCareerDomain,matchesCourse} from '../assets/js/course-guide-library.js';
import {renderCollectionHub,renderEntityPage} from '../scripts/scholyn-seo/renderers.mjs';
import {buildReviewedCourseExpansion} from '../scripts/course-coverage-200.mjs';
import {readCourseEvidenceReviews} from '../scripts/course-review-evidence.mjs';
const source = fs.readdirSync('content/courses').filter(x=>x.endsWith('.json')).map(x=>JSON.parse(fs.readFileSync(`content/courses/${x}`)));
const records=[...source,...buildReviewedCourseExpansion()].map(x=>({...x,title:x.name,slug:x.slug||x.id}));

test('actuarial navigation cannot show the engineering catalogue',()=>{
  assert.equal(matchesCareerDomain('B.Tech Biotechnology','actuarial-sciences'),false);
  assert.equal(matchesCareerDomain('B.Sc Statistics','actuarial-sciences'),true);
  assert.equal(matchesCareerDomain('B.Tech Mechanical Engineering','unrecognised-domain'),false);
});
test('search, domain, level and area filters intersect',()=>{
 const card={title:'B.Tech Biotechnology',search:'B.Tech Biotechnology',area:'engineering',level:'Undergraduate'};
 assert.equal(matchesCourse(card,{query:'biotechnology',domain:'life-science-environment',level:'Undergraduate'}),true);
 assert.equal(matchesCourse(card,{query:'biotechnology',area:'medical'}),false);
 assert.equal(matchesCourse(card,{query:'biotechnology',level:'Postgraduate'}),false);
 assert.equal(matchesCourse(card,{query:'<script>'}),false);
});
test('all 229 courses render with question sections and safe quick facts',()=>{
 assert.equal(records.length,229);
 for(const r of records){const html=renderEntityPage('courses',r,{courses:records});
  for(const id of ['course-entry','course-study','course-admission','course-careers']) assert.ok(html.includes(`id="${id}"`),`${r.id}: ${id}`);
  assert.ok(!html.includes('[object Object]'),r.id);
  assert.ok(html.includes('course-quick-facts'),r.id);
  if(/is a source-backed Indian course guide anchored to/.test(r.overview||'')) {
   assert.ok(html.includes('Framework overview.'),r.id);
   assert.match(html,/target institution\.<\/p>\n    <div class="course-quick-facts"/,r.id);
  }
 }
});
test('hub consolidates duplicate degree titles and ships accessible controls',()=>{
 const html=renderCollectionHub('courses',records);
 assert.equal((html.match(/data-course-title=/g)||[]).length,226);
 assert.equal((html.match(/data-course-title="BTech in Biotechnology"/g)||[]).length,0);
 assert.equal((html.match(/NIFT programme example/g)||[]).length,3+readCourseEvidenceReviews().filter(review=>review.status==='programme-reviewed'&&review.exampleLabel==='NIFT programme example').length);
 assert.ok(html.includes('Framework overview'));
 assert.ok(html.includes('course-guide-library.js'));
 assert.ok(html.includes('aria-live="polite"'));
 assert.ok(html.includes('id="courseGuideReset"'));
 assert.ok(!html.includes('Every course guide is written like a counselor conversation'));
 assert.ok(html.includes('Programme-level evidence remains incomplete'));
});

test('hospitality and medicine career contexts retain their exact relevant qualification families',()=>{
 for(const domain of ['culinary-arts','hotel-management','hospitality-tourism']){
  for(const title of ['Diploma in Food Production','Diploma in Bakery & Confectionery','Diploma in Food & Beverage Service','Diploma in Front Office Operation','Diploma in Housekeeping Operation']) assert.ok(matchesCareerDomain(title,domain),`${domain}: ${title}`);
  assert.equal(matchesCareerDomain('MD Anatomy',domain),false);
 }
 for(const title of ['MD Anatomy','MD Biochemistry','MD Biophysics','MD Physiology','MS Orthopaedics']) assert.ok(matchesCareerDomain(title,'medicine'),title);
 assert.equal(matchesCareerDomain('BTech in Mechanical Engineering','medicine'),false);
});

test('allied-health study areas use readable Medical and Health labels rather than fallback slugs',()=>{
 for(const id of ['b-sc-nutrition-and-dietetics','b-sc-neuroscience-technology','b-sc-physician-assistant','b-sc-operation-theatre-and-anaesthesia-technology','b-sc-emergency-and-trauma-care-technology']){
  const course=records.find(record=>record.id===id);
  assert.ok(course,id);
  assert.ok(matchesCareerDomain(course.title,'allied-medicine'),id);
  const html=renderEntityPage('courses',course,{courses:records});
  assert.ok(html.includes('<span>Study area</span><strong>Medical &amp; Health</strong>'),id);
 }
});
test('page title headers do not suppress site navigation; polish is idempotent',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'scholyn-course-shell-'));
 try{
  fs.mkdirSync(path.join(dir,'.seo'));fs.mkdirSync(path.join(dir,'courses'));
  fs.writeFileSync(path.join(dir,'courses/index.html'),renderCollectionHub('courses',records));
  fs.writeFileSync(path.join(dir,'.seo/seo-manifest.json'),JSON.stringify({pages:[{type:'courses',outputFile:'courses/index.html'}]}));
  const script=path.resolve('scripts/polish-public-seo-ui.mjs');
  execFileSync(process.execPath,[script],{cwd:dir});
  const first=fs.readFileSync(path.join(dir,'courses/index.html'),'utf8');
  assert.equal((first.match(/data-scholyn-public-shell="header"/g)||[]).length,1);
  assert.equal((first.match(/data-scholyn-public-shell="footer"/g)||[]).length,1);
  execFileSync(process.execPath,[script],{cwd:dir});
  assert.equal(fs.readFileSync(path.join(dir,'courses/index.html'),'utf8'),first);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('optional institution navigation never emits trailing whitespace',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'scholyn-public-shell-whitespace-'));
 try{
  fs.mkdirSync(path.join(dir,'.seo'));fs.mkdirSync(path.join(dir,'questions'));
  const file=path.join(dir,'questions/index.html');
  fs.writeFileSync(file,'<!doctype html>\n<html><head></head><body><main><header><h1>Questions</h1></header></main></body></html>');
  fs.writeFileSync(path.join(dir,'.seo/seo-manifest.json'),JSON.stringify({pages:[{type:'questions',outputFile:'questions/index.html'}]}));
  const script=path.resolve('scripts/polish-public-seo-ui.mjs');
  execFileSync(process.execPath,[script],{cwd:dir});
  const first=fs.readFileSync(file,'utf8');
  assert.equal((first.match(/data-scholyn-public-shell="header"/g)||[]).length,1);
  assert.doesNotMatch(first,/[\t ]+$/m);
  assert.ok(first.includes('aria-label="Primary navigation"'));
  execFileSync(process.execPath,[script],{cwd:dir});
  assert.equal(fs.readFileSync(file,'utf8'),first);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

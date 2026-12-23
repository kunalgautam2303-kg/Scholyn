import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {isRetiredAssessmentLink,removeRetiredAssessmentLinks} from '../tools/build/retired-assessment.mjs';
const read=f=>fs.readFileSync(f,'utf8');
test('old assessment routes are inert bookmark redirects; old browser code and question bank are removed',()=>{
  for(const f of ['assessment/index.html','assessment/report.html','career-assessment/index.html']){
    const page=read(f);
    assert.match(page,/noindex,nofollow/);
    assert.match(page,/url=\.\.\/career-guidance\//);
    assert.doesNotMatch(page,/<script|psychometricTest|psychometricReport|data-auth-gate/i);
  }
  for(const file of ['assets/css/psychometric.css','data/psychometric-test.json','assets/js/psychometric.js','assets/js/psychometric-core.js','assets/js/psychometric-cloud.js','assets/js/psychometric-report.js','assets/js/psychometric-ui.js','assets/js/psychometric-ui-reliable.js']) assert.ok(!fs.existsSync(file),file);
});
test('remove only old assessment links from generated public HTML, including Pages-prefixed and legacy join URLs',()=>{
  const old=['/assessment/','../../assessment/report.html','/Scholyn/assessment/index.html','/career-assessment/','/auth/login.html?next=%2Fassessment%2F','/schools/?from=assessment'];
  for(const url of old) assert.ok(isRetiredAssessmentLink(url,'careers/actor/index.html'),url);
  for(const url of ['/careers/actor/','/exams/assessment-of-english/','https://example.org/assessment/','/career-guidance/','/schools/']) assert.ok(!isRetiredAssessmentLink(url,'careers/actor/index.html'),url);
  const input=old.map(x=>`<a class="cta" href="${x}">Old assessment</a>`).join('')+'<a href="/career-guidance/">Guide</a>';
  assert.equal(removeRetiredAssessmentLinks(input,'careers/actor/index.html'),'<a href="/career-guidance/">Guide</a>');
});
test('guidance, planning, and dashboards no longer offer the retired assessment',()=>{
  for(const file of ['index.html','career-guidance/index.html','careers/stream-guide.html','assets/js/guidance-kit-data.js','assets/js/guidance-kit.js','assets/js/student-stream-guide.js','assets/js/role-dashboard.js','assets/js/role-dashboard-recovery.js','assets/js/counselor-workspace.js','assets/js/product-scale.js','assets/js/phase4-notifications.js','assets/js/planning-guide.js','assets/js/school-gateway.js']) {
    assert.doesNotMatch(read(file), /href=["'][^"']*(?:\/assessment\/|assessment\/index\.html|career-assessment\/)|finder-full-assessment-btn|footer-assessment-btn|assessment:missing|psychometricQuestions|label: ['"]Full Assessment/i,file);
  }
  const store=read('assets/js/product-scale.js');
  assert.match(store,/latestAssessment: value\.latestAssessment/,'Historical result field is retained when saving planner state');
  assert.doesNotMatch(read('sitemap-static.xml'),/<loc>[^<]*(?:career-assessment|\/assessment)\//);
});

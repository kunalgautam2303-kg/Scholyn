import {readFileSync, existsSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {routeGuide} from '../assets/js/exam-guide.js';
import {reviewedExamCorrections} from '../scripts/reviewed-exam-corrections.mjs';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const json=file=>JSON.parse(read(file));
test('ICAR AIEEA PG and CA Foundation retain accurate, source-backed eligibility throughout the generated profiles',()=>{
  const canonical=[
    json('content/exams/engineering/icar-aieea.json').exam,
    json('content/exams/management/ca-foundation.json').exam
  ];
  const inventory=json('data/exams.json').exams;
  const runtime=json('data/exam-profiles-v2.json').exams;
  for(const exam of canonical){
    const corrected=reviewedExamCorrections[exam.id];
    assert.equal(exam.level,corrected.inventory.level);
    assert.equal(exam.eligibility,corrected.base.eligibility);
    assert.equal(exam.eligibilityFramework.academicQualification,exam.eligibility);
    assert.ok(exam.sources.length>=3);
    for(const item of [inventory.find(row=>row.id===exam.id),runtime.find(row=>row.id===exam.id)]){
      assert.equal(item.level,exam.level);
      assert.equal(item.officialWebsite,exam.officialWebsite);
    }
    const detail=runtime.find(row=>row.id===exam.id);
    assert.equal(detail.eligibility,exam.eligibility);
    assert.ok(detail.faqs.some(item=>item.id.endsWith('-eligibility') && item.answer.includes(exam.eligibility)));
  }
  const [icar,ca]=canonical;
  assert.match(icar.eligibility,/bachelor’s degree.*not Class 12 alone/);
  assert.match(icar.overview,/CUET \(ICAR-UG\)/);
  assert.doesNotMatch(JSON.stringify(icar.admissionOrRecruitmentOutcomes),/B\.Tech|Architecture|B\.E\./);
  assert.equal(inventory.find(row=>row.id===icar.id).levelGroup,'after-graduation');
  assert.equal(inventory.find(row=>row.id===icar.id).examType,'entrance');
  assert.match(ca.eligibility,/Class 10.*Class 12.*four months/);
  assert.equal(inventory.find(row=>row.id===ca.id).levelGroup,'after-class-12');
  assert.equal(inventory.find(row=>row.id===ca.id).examType,'professional');
  assert.deepEqual(ca.syllabus,['Accounting','Business Laws','Quantitative Aptitude','Business Economics']);
});
test('both legacy route-guide and direct compiled guide are accurate and offer official authority links',()=>{
  const routes=json('assets/directory-exams.json');
  for(const id of ['icar-aieea','ca-foundation']){
    const row=routes.find(row=>row.id===id);
    const detail=routeGuide(row);
    const html=read('exams/'+id+'/index.html');
    if(id==='icar-aieea'){
      assert.match(JSON.stringify(detail),/bachelor’s degree.*not Class 12 alone/);
      assert.match(html,/bachelor’s degree.*not Class 12 alone/);
      assert.doesNotMatch(html,/Usually Class 12 with Physics, Chemistry and Mathematics/);
      assert.ok(detail.links.some(([,url])=>url.endsWith('202605091397132773.pdf')));
    } else {
      assert.match(JSON.stringify(detail),/Class 10.*Class 12.*four months/);
      assert.match(html,/Class 10.*Class 12.*four months/);
      assert.ok(detail.links.some(([,url])=>url.endsWith('About-CA-Course-Oro-FAQ.pdf')));
    }
  }
});
test('general search groups only the three degree aliases, preserving all six exact sources and bookmark paths',()=>{
  const window={};
  runInNewContext(read('assets/js/directory-data.js'),{window});
  const {courseResultGroups,courseGuideExamples}=window.scholynDirectoryData;
  const pairs=[
    ['b-tech-agricultural-engineering','btech-in-agricultural-engineering'],
    ['b-tech-biotechnology','btech-in-biotechnology'],
    ['b-tech-food-technology','btech-in-food-technology']
  ];
  const paths=pairs.flatMap(pair=>pair.map(id=>'courses/'+id+'/'));
  const rows=paths.map(route=>['Course',route,route,'engineering','2027-01-01']);
  const grouped=courseResultGroups(rows);
  assert.equal(grouped.length,3);
  assert.equal(courseResultGroups([rows[1]]).length,1,'a single matched alias is never lost');
  assert.equal(courseResultGroups([...rows,['Course','Different course','courses/distinct/','engineering']]).length,4);
  for (const [a,b] of pairs) {
    assert.equal(courseGuideExamples(a).length,2);
    assert.equal(courseGuideExamples(b).length,2);
    assert.ok(courseGuideExamples(a).some(row=>row.id===b));
  }
  const publicIndex=json('data/generated/public-search-index.json').records;
  for(const path of paths){
    assert.ok(publicIndex.some(r=>r.href==='/'+path),path);
    assert.ok(existsSync(new URL('../'+path+'index.html',import.meta.url)),path);
  }
  assert.match(read('assets/js/discover.js'),/courseResultGroups\(matches\)/);
  assert.match(read('assets/js/directory.js'),/row\.guideId \|\| row\.id/);
});

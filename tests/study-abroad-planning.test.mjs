import test from 'node:test';
import assert from 'node:assert/strict';
import {LAKH,fieldMatches,findDestinations,estimateCost,estimateTcs,germanGrade,englishComparison} from '../assets/js/study-abroad-planning.js';
test('finder respects chosen maximum budget and actual field and labels alternatives separately',()=>{
 const rows=[{id:'a',fields:['Information Technology'],annualTuitionInr:500000,monthlyLivingInr:50000},{id:'b',fields:['Data Science'],annualTuitionInr:1800000,monthlyLivingInr:100000},{id:'c',fields:['Computer Science'],annualTuitionInr:2500000,monthlyLivingInr:100000},{id:'d',fields:['Law'],annualTuitionInr:200000,monthlyLivingInr:20000}];
 assert.equal(fieldMatches(rows[0].fields,'Computer Science'),true);
 const result=findDestinations(rows,'Computer Science','15-30');
 assert.deepEqual(result.matches.map(r=>r.c.id),['a','b']);
 assert.deepEqual(result.alternatives.map(r=>r.c.id),['c']);
 assert.equal(findDestinations(rows,'Health','under-15').matches.length,0);
});
test('course estimate explains each component including buffer and fractional years',()=>{
 const m=estimateCost({duration:1,tuition:10*LAKH,living:LAKH,oneOff:2*LAKH,available:6.4*LAKH,inflation:0,buffer:10,rate:0,years:10});
 assert.equal(m.subtotal,24*LAKH); assert.equal(m.reserve,2.4*LAKH);assert.equal(m.total,26.4*LAKH);
 assert.equal(m.firstYear,m.total); assert.equal(m.gap,20*LAKH);
 assert.ok(Math.abs(m.emi-2000000/120)<.001);
 const n=estimateCost({duration:1.5,tuition:LAKH,living:0,oneOff:0,available:0,inflation:10,buffer:0,rate:10,years:5});
 assert.equal(n.tuitionTotal,155000);assert.equal(n.firstYear,100000);assert.ok(n.emi>0);
});
test('TCS examples correctly account for prior annual remittances and qualifying loan',()=>{
 assert.equal(estimateTcs({transfer:15*LAKH}).tcs,10000);
 assert.equal(estimateTcs({transfer:5*LAKH,prior:8*LAKH}).tcs,6000);
 assert.equal(estimateTcs({transfer:LAKH,prior:20*LAKH}).tcs,2000);
 assert.equal(estimateTcs({transfer:15*LAKH,qualifyingLoan:15*LAKH}).tcs,0);
 assert.equal(estimateTcs({transfer:0}).tcs,0);
});
test('grade calculation needs actual maximum and passing grade and no linear GPA assumption',()=>{
 assert.equal(germanGrade(100,100,40),1);assert.equal(germanGrade(40,100,40),4);
 assert.equal(germanGrade(78,100,40),2.1);
 assert.equal(germanGrade(3,10,4),null);assert.equal(germanGrade(11,10,4),null);assert.equal(germanGrade(70,100,100),null);
});
test('TOEFL 2026 and current PTE score concordance use provider scales',()=>{
 assert.deepEqual(englishComparison['6.5'],{toefl:'4.5',pte:'55–62'});
 assert.deepEqual(englishComparison['5.5'],{toefl:'3.5',pte:'39–46'});
});

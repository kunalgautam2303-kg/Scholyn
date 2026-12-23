import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
const data=JSON.parse(fs.readFileSync('data/study-abroad.json','utf8'));
test('all twelve canonical destinations have local, script-free flag artwork and an existing guide',()=>{
 const codes=data.countries.map(c=>c.flagCode.toLowerCase());
 assert.equal(new Set(codes).size,12);
 assert.deepEqual(fs.readdirSync('assets/images/study-abroad-flags').sort(),codes.map(c=>c+'.svg').sort());
 for(const c of data.countries){
  const svg=fs.readFileSync('assets/images/study-abroad-flags/'+c.flagCode.toLowerCase()+'.svg','utf8');
  assert.match(svg,/^<svg .*xmlns="http:\/\/www.w3.org\/2000\/svg"/);
  assert.doesNotMatch(svg,/<(?:script|foreignObject|image)\b|\son\w+=|href=/i);
  assert(fs.existsSync('study-abroad/countries/'+c.id+'/index.html'));
 }
});
test('the fusion cards and shared profile retain the canonical catalogue and official sources',()=>{
 const hub=fs.readFileSync('assets/js/study-abroad-v4.js','utf8');
 const profile=fs.readFileSync('assets/js/study-abroad-library.js','utf8');
 assert.match(hub,/catalogue\.universities\.filter\(u=>u\.countryId===c\.id\)\.length/);
 assert.match(hub,/annualBaseline\(c\)/);
 for(const hook of ['data-save-id','data-cmp-id','data-cost-country','destination-evidence','countryLink(c.id)'])assert(hub.includes(hook));
 for(const panel of ['overview','universities','budget','visa','roadmap','faq'])assert(profile.includes('data-profile-panel="'+panel+'"'));
 assert(profile.includes('sourceLinks(country.sourceIds)'));
 assert(profile.includes('countryUniversities(country)'));
 assert(profile.includes('countryProfileBudget(country)'));
 assert(profile.includes('countryCitiesSection(country)'));
});

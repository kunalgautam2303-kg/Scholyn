import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { countryEvidence, COUNTRY_EVIDENCE_CHECKED } from '../assets/js/study-abroad-country-evidence.js';
import { annualBaseline } from '../assets/js/study-abroad-planning.js';
const catalogue = JSON.parse(fs.readFileSync(new URL('../data/study-abroad.json',import.meta.url),'utf8'));
test('reviewed cards cover the exact twelve canonical destinations with primary-source references',()=>{
  assert.equal(catalogue.countries.length,12);
  assert.deepEqual(Object.keys(countryEvidence).sort(),catalogue.countries.map(c=>c.id).sort());
  assert.match(COUNTRY_EVIDENCE_CHECKED,/^\d{4}-\d{2}-\d{2}$/);
  for(const c of catalogue.countries){
    const e=countryEvidence[c.id];
    for(const key of ['during','duringDetail','after','afterDetail','cost','costSummary','start']) assert.ok(e[key]?.trim(),`${c.id} ${key}`);
    assert.ok(e.sources.length>=3);
    assert.ok(e.sources.every(([label,url])=>label && new URL(url).protocol==='https:'));
    assert.equal(new URL(e.calendar).protocol,'https:');
    assert.ok(c.popularFields.length>=4);
    assert.ok(annualBaseline(c.planningDefaults)>0);
    assert.ok(e.during.length<90 && e.after.length<90);
  }
});
test('country-specific work rules preserve key eligibility distinctions',()=>{
  assert.match(countryEvidence.usa.during,/on campus/);
  assert.match(countryEvidence.usa.after,/OPT.*12 months.*24 months/);
  assert.match(countryEvidence['united-kingdom'].afterDetail,/31 Dec 2026.*1 Jan 2027.*18 months.*3 years/);
  assert.match(countryEvidence.canada.during,/24 hours\/week off campus/);
  assert.match(countryEvidence.canada.cost,/41,746.*24,028.*23,000/);
  assert.match(countryEvidence.australia.during,/48 hours per fortnight/);
  assert.match(countryEvidence.australia.afterDetail,/Indian nationals/);
  assert.match(countryEvidence.germany.during,/140 full or 280 half/);
  assert.match(countryEvidence.ireland.after,/12 months.*24/);
  assert.match(countryEvidence.france.during,/964 hours\/year/);
  assert.match(countryEvidence['new-zealand'].during,/25 hours\/week/);
  assert.match(countryEvidence['new-zealand'].after,/Indian PhDs up to 4/);
  assert.match(countryEvidence.netherlands.duringDetail,/work permit/);
  assert.match(countryEvidence.singapore.afterDetail,/not employment authorization/);
  assert.match(countryEvidence.italy.during,/1,040 hours\/year/);
  assert.match(countryEvidence.uae.afterDetail,/not authorize unlimited work/);
});

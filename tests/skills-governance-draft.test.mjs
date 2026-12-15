import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateDraft} from '../scripts/validate-skills-governance-draft.mjs';
const read=name=>JSON.parse(readFileSync(new URL('../data/staging/'+name,import.meta.url),'utf8'));
const r=read('skills-source-registry-draft.json'),s=read('skills-taxonomy-draft.json');
test('draft coverage and references',()=>{assert.deepEqual(validateDraft(r,s),[]);assert.equal(r.sources.length,62);assert.equal(r.sources.filter(x=>x.origin==='research_appendix').length,60);assert.equal(s.skills.length,24);});
test('blocks unapproved automation and duplicate IDs',()=>{const x=structuredClone(r);x.sources[0].automationStatus='approved';x.sources[1].id=x.sources[0].id;assert.ok(validateDraft(x,s).length>=2);});
test('blocks missing source and premature publication',()=>{const x=structuredClone(s);x.skills[0].candidateSourceIds=['missing','python'];x.skills[1].publicationStatus='published';assert.ok(validateDraft(r,x).length>=2);});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {learningLinks,addRoadmapHub,addSkillsNavigation} from '../scripts/skills-roadmap-links.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('preview links are link-only and refer to staged sources',()=>{const ids=new Set(JSON.parse(read('data/staging/skills-source-registry-draft.json')).sources.map(x=>x.id));for(const x of learningLinks){assert.ok(ids.has(x.sourceId));assert.equal(x.automationAllowed,false);assert.equal(x.accessMode,'link_only');assert.equal(x.status,'preview');assert.equal(x.fee,null);assert.equal(x.certificate,null);assert.match(x.url,/^https:\/\//);}});
test('hub generation is idempotent and preserves existing content',()=>{for(const type of ['careers','courses','exams']){const html=read(type+'/index.html');assert.ok(html.includes('data-skills-roadmap="'+type+'"'));assert.equal(addRoadmapHub(html,type),html);const sample='<main>Original</main>';const next=addRoadmapHub(sample,type);assert.ok(next.includes('Original'));assert.equal(addRoadmapHub(next,type),next);}});
test('navigation is idempotent',()=>{const sample='<nav class="scholyn-public-links"><a href="/careers/">Careers</a></nav>';const next=addSkillsNavigation(sample);assert.ok(next.includes('href="/skills/"'));assert.equal(addSkillsNavigation(next),next);});

test('The standalone college library cannot acquire a second directory hub',()=>{
  const html=read('universities/index.html');
  assert.equal(addRoadmapHub(html,'universities'),html);
  assert.doesNotMatch(html,/data-skills-roadmap|discover\/\?type=Institution/);
});

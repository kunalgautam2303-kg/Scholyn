import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const home=read('index.html'),page=read('skills/index.html'),data=JSON.parse(read('data/staging/skills-taxonomy-draft.json'));
test('six homepage skill links resolve to explorer categories',()=>{for(const c of data.categories){assert.ok(home.includes('href="/skills/#'+c.id+'"'));assert.ok(page.includes('id="'+c.id+'"'));}assert.ok(home.includes('href="/skills/"'));});
test('existing journey and tools retained',()=>{for(const marker of ['id="journey"','id="cv"','assets/js/journey.js','careers/guides.html','href="/faq/"','data-auth-gate="home"'])assert.ok(home.includes(marker),marker);});
test('preview excludes draft sources and has static activities',()=>{assert.match(page,/noindex,follow/);assert.equal((page.match(/ data-skill>/g)||[]).length,24);assert.doesNotMatch(page,/data\/staging|candidateSourceIds|verifiedAt/);assert.match(page,/not courses, certificates/);});

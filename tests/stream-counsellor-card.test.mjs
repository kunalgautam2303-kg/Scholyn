import test from 'node:test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const read=f=>fs.readFileSync(f,'utf8');
test('signed-in stream guide includes a real counsellor-directory action at all stages',()=>{
  const html=read('careers/stream-guide.html');
  assert.match(html, /data-auth-gate="protected"/);
  assert.match(html, /id="stream-counsellor-card" class="lg:col-span-4 stream-counsellor-card"/);
  assert.match(html, /id="stream-counsellor-link" href="\.\.\/experts\/"/);
  assert.match(html, /href="\.\.\/about\/#contact"/);
  assert.doesNotMatch(html,/compass-needle/);
  assert.doesNotMatch(read('assets/js/student-stream-guide.js'),/compassNeedle/);
  for (const stage of ['secondary','senior','graduate','college']) assert.match(html,new RegExp('data-stage="'+stage+'"'));
});
test('directory empty state stays honest and offers a navigable fallback',()=>{
  const js=read('assets/js/experts.js');
  assert.match(js,/profile\?\.verified === true/);
  assert.match(js,/No verified counselors are listed yet/);
  assert.match(js,/href="\.\.\/about\/#contact"/);
  assert.match(js,/href="\.\.\/careers\/stream-guide\.html"/);
  assert.match(read('about/index.html'),/id="contact"/);
});

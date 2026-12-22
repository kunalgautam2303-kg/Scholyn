import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {prepareProductionSchoolSurface} from '../scripts/prepare-production-school-surface.mjs';

test('production serves the styled school gateway and isolates the fictional demo from real accounts', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(),'scholyn-no-demo-'));
  try {
    for (const dir of ['school-dashboard','admin-school-demo','schools','assets/js','assets/css','auth','school','counselor','student','src/pages/public/home','src/pages/dashboards/admin/dashboard']) {
      await fs.mkdir(path.join(root,dir),{recursive:true});
    }
    const fixtures = {
      'index.html':'<a class="hm-pill gold" href="./school-dashboard/">Explore the School Dashboard</a>',
      'school-dashboard/index.html': `School Dashboard demo. noindex,nofollow connect-src 'none' form-action 'none'`,
      'school-dashboard/school-dashboard.css':'',
      'school-dashboard/school-dashboard-utilities.css':'',
      'school-dashboard/school-dashboard-icons.js':'',
      'school-dashboard/icon-license.txt':'',
      'school-dashboard/school-dashboard.js':'const SAMPLE_SCHOOLS = [];    init();',
      'admin-school-demo/index.html':'Legacy public demo artifact',
      'assets/js/schools.js':'Demo only',
      'src/pages/public/home/index.source.html':'Preview HTML source',
      'src/pages/dashboards/admin-school-demo.js':'Build-only launcher mirror',
      'src/pages/dashboards/admin/dashboard/school-demo.source.html':'Build-only launcher page mirror',
      'schools/index.html':await fs.readFile(new URL('../schools/index.html',import.meta.url),'utf8'),
      'assets/css/school-gateway.css':'',
      'assets/js/school-gateway.js':'',
      'auth/login.html':'Existing sign in',
      'auth/register-school.html':'Existing registration',
      'auth/register-counselor.html':'Counsellor invitation',
      'auth/register-student.html':'Student school code',
      'school/dashboard.html':'School account dashboard',
      'counselor/dashboard.html':'Counsellor dashboard',
      'student/dashboard.html':'Student dashboard',
    };
    for (const [file,text] of Object.entries(fixtures)) await fs.writeFile(path.join(root,file),text);
    await prepareProductionSchoolSurface(root);
    await prepareProductionSchoolSurface(root);
    assert.match(await fs.readFile(path.join(root,'index.html'),'utf8'),/href="\.\/schools\/">Explore the School Dashboard/);
    const landing = await fs.readFile(path.join(root,'schools/index.html'),'utf8');
    assert.match(landing,/auth\/login\.html/);
    assert.match(landing,/auth\/register-school\.html/);
    assert.match(landing,/auth\/register-counselor\.html/);
    assert.match(landing,/auth\/register-student\.html/);
    assert.match(landing,/School role stream/);
    assert.match(landing,/panel-principal/);
    assert.match(landing,/panel-student/);
    assert.match(landing,/school-gateway\.css/);
    assert.match(landing,/school-gateway\.js/);
    assert.equal(landing,fixtures['schools/index.html']);
    assert.doesNotMatch(landing,/sample|demo|fake/i);
    assert.equal(await fs.readFile(path.join(root,'auth/login.html'),'utf8'),fixtures['auth/login.html']);
    await assert.rejects(fs.stat(path.join(root,'admin-school-demo')),{code:'ENOENT'});
    await assert.rejects(fs.stat(path.join(root,'school-dashboard')),{code:'ENOENT'});
    await assert.rejects(fs.stat(path.join(root,'assets/js/schools.js')),{code:'ENOENT'});
    await assert.rejects(fs.stat(path.join(root,'src/pages/public/home/index.source.html')),{code:'ENOENT'});
    await assert.rejects(fs.stat(path.join(root,'src/pages/dashboards/admin-school-demo.js')),{code:'ENOENT'});
    await assert.rejects(fs.stat(path.join(root,'src/pages/dashboards/admin/dashboard/school-demo.source.html')),{code:'ENOENT'});
    await fs.writeFile(path.join(root,'assets/js/renamed-bundle.js'),'const school = "SCH-DEMO-001";');
    await assert.rejects(prepareProductionSchoolSurface(root), /Private school demo content in public output: assets/);
  } finally { await fs.rm(root,{recursive:true,force:true}); }
});

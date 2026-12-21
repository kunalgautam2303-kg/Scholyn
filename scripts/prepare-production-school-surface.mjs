#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { assertNoPrivateSchoolDemo } from './verify-private-school-demo-output.mjs';

const previewCta = '<a class="hm-pill gold" href="./school-dashboard/">Explore the School Dashboard';
const liveCta = '<a class="hm-pill gold" href="./schools/">Explore the School Dashboard';
export async function prepareProductionSchoolSurface(root) {
  const target = path.join(root, 'index.html');
  const html = await fs.readFile(target, 'utf8');
  if (!html.includes(previewCta) && !html.includes(liveCta)) {
    throw new Error('Cannot locate the School Dashboard entry point in the built homepage.');
  }
  for (const file of ['auth/login.html', 'auth/register-school.html', 'auth/register-counselor.html', 'auth/register-student.html', 'school/dashboard.html', 'counselor/dashboard.html', 'student/dashboard.html']) {
    if (!(await fs.stat(path.join(root, file))).isFile()) throw new Error(`Missing real account route: ${file}`);
  }

  const gateway = await fs.readFile(path.join(root, 'schools/index.html'), 'utf8');
  if (!gateway.includes('class="sk-chooser"') || /SCH-DEMO-|SAMPLE_SCHOOLS|School Dashboard demo|assets\/js\/schools\.js/.test(gateway)) {
    throw new Error('Production requires the real School Dashboard, not a preview.');
  }
  for (const file of ['auth/login.html', 'auth/register-school.html', 'auth/register-counselor.html', 'auth/register-student.html',
    'assets/css/school-gateway.css', 'assets/js/school-gateway.js']) {
    if (!gateway.includes('../' + file) || !(await fs.stat(path.join(root, file))).isFile()) {
      throw new Error(`Missing School Dashboard dependency or account link: ${file}`);
    }
  }
  const productionHome = html.replace(previewCta, liveCta);
  if (productionHome.includes('href="./school-dashboard/')) throw new Error('School demo is still linked from the production homepage.');
  await fs.writeFile(target, productionHome);
  // Content is provisioned directly to the private Firestore document, never to Hosting.
  for (const name of ['school-dashboard','admin-school-demo']) {
    await fs.rm(path.join(root, name), { recursive: true, force: true });
  }
  await fs.rm(path.join(root, 'assets/js/schools.js'), { force: true });
  // Build-only HTML mirrors must not expose development-only links as public routes.
  await fs.rm(path.join(root, 'src/pages/public/home/index.source.html'), { force: true });
  // Build-only launcher mirrors must not remain addressable as parallel public routes.
  for (const source of [
    'src/pages/dashboards/admin-school-demo.js',
    'src/pages/dashboards/admin/dashboard/school-demo.source.html'
  ]) await fs.rm(path.join(root, source), { force: true });
  await assertNoPrivateSchoolDemo(root);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await prepareProductionSchoolSurface(path.resolve(process.env.SCHOLYN_PHASE1_OUTPUT || '_site'));
  console.log('Production school links route to authentic account pages; the fictional demo is isolated from real account routes.');
}

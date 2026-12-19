#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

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
  // Only the guarded admin launcher links this fictional, no-network artefact.
  // The old public /school-dashboard/ route must still be removed.
  const original = path.join(root, 'school-dashboard');
  const demo = path.join(root, 'admin-school-demo');
  const sourceExists = await fs.stat(original).then(() => true, () => false);
  const fictional = sourceExists ? original : demo;
  const demoHtml = await fs.readFile(path.join(fictional, 'index.html'), 'utf8');
  if (!demoHtml.includes("connect-src 'none'") || !demoHtml.includes("form-action 'none'") || !demoHtml.includes('noindex,nofollow')) {
    throw new Error('Admin demo is missing its network/form isolation.');
  }
  await fs.mkdir(demo, { recursive: true });
  for (const file of ['index.html','school-dashboard.css','school-dashboard.js','school-dashboard-icons.js','school-dashboard-utilities.css','icon-license.txt']) {
    if (!sourceExists) continue;
    if (file !== 'school-dashboard.js') {
      await fs.copyFile(path.join(fictional, file), path.join(demo, file));
      continue;
    }
    const script = await fs.readFile(path.join(fictional, file), 'utf8');
    const boot = '    init();';
    if (script.split(boot).length !== 2) throw new Error('Cannot safely package the demo boot sequence.');
    const launch = `
    if (new URLSearchParams(location.search).get('quick') === '1') {
      document.getElementById('fillRoleDemo')?.click();
      document.getElementById('schoolRoleEntry')?.requestSubmit();
    }`;
    await fs.writeFile(path.join(demo, file), script.replace(boot, boot + launch));

  }
  await fs.rm(path.join(root, 'school-dashboard'), { recursive: true, force: true });
  await fs.rm(path.join(root, 'assets/js/schools.js'), { force: true });
  // Build-only HTML mirrors must not expose development-only links as public routes.
  await fs.rm(path.join(root, 'src/pages/public/home/index.source.html'), { force: true });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await prepareProductionSchoolSurface(path.resolve(process.env.SCHOLYN_PHASE1_OUTPUT || '_site'));
  console.log('Production school links route to authentic account pages; the fictional demo is isolated from real account routes.');
}

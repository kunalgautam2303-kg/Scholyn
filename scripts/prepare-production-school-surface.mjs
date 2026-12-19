#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const previewCta = '<a class="hm-pill gold" href="./school-dashboard/">Explore the School Dashboard';
const liveCta = '<a class="hm-pill gold" href="./schools/">School account access';
const landing = `<!doctype html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,follow">
<title>School account access | Scholyn</title>
<link rel="icon" href="../assets/images/logo.png">
<link rel="stylesheet" href="../assets/css/scholyn-luxe.css">
<link rel="stylesheet" href="../assets/css/guidance.css">
</head>
<body class="guidance">
<header><nav aria-label="Main"><a class="brand" href="../"><img src="../assets/images/logo.png" width="36" height="36" alt="">Scholyn</a></nav></header>
<main id="main">
<section class="hero">
<h1>School account access</h1>
<p>Sign in to an existing Scholyn account to open your workspace.</p>
<p><a href="../auth/login.html">Sign in to Scholyn</a></p>
<p>Registering on behalf of a school? Use the existing school registration form. School access is verified before private tools are enabled.</p>
<p><a href="../auth/register-school.html">Register a school account</a></p>
</section>
</main>
</body>
</html>
`;

export async function prepareProductionSchoolSurface(root) {
  const target = path.join(root, 'index.html');
  const html = await fs.readFile(target, 'utf8');
  if (!html.includes(previewCta) && !html.includes(liveCta)) {
    throw new Error('Cannot locate the School Dashboard entry point in the built homepage.');
  }
  for (const file of ['auth/login.html','auth/register-school.html']) {
    if (!(await fs.stat(path.join(root, file))).isFile()) throw new Error(`Missing real account route: ${file}`);
  }

  const productionHome = html.replace(previewCta, liveCta)
    .replace('One workspace for school counsellors, students and principals.', 'Access your existing Scholyn account or register on behalf of your school.');
  if (productionHome.includes('href="./school-dashboard/')) throw new Error('School demo is still linked from the production homepage.');
  await fs.writeFile(target, productionHome);
  await fs.mkdir(path.join(root, 'schools'), { recursive: true });
  await fs.writeFile(path.join(root, 'schools/index.html'), landing);
  await fs.rm(path.join(root, 'school-dashboard'), { recursive: true, force: true });
  await fs.rm(path.join(root, 'assets/js/schools.js'), { force: true });
  // Build-only HTML mirrors must not expose development-only links as public routes.
  await fs.rm(path.join(root, 'src/pages/public/home/index.source.html'), { force: true });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await prepareProductionSchoolSurface(path.resolve(process.env.SCHOLYN_PHASE1_OUTPUT || '_site'));
  console.log('Production school links route to authentic account pages; school demo files are absent.');
}

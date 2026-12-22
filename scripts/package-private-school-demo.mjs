#!/usr/bin/env node
// Prints a Firestore REST document body to stdout. Does not contact Firebase or write Hosting files.
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

function once(source, from, to) {
  const pieces = source.split(from);
  if (pieces.length !== 2) throw new Error('Private demo packaging requires one explicit source marker: ' + from);
  return pieces.join(to);
}

export async function packagePrivateSchoolDemo() {
  const base = new URL('../school-dashboard/', import.meta.url);
  const [html, utilities, css, icons, app, license, logo] = await Promise.all([
    ...['index.html','school-dashboard-utilities.css','school-dashboard.css','school-dashboard-icons.js','school-dashboard.js','icon-license.txt']
      .map(file => readFile(new URL(file, base), 'utf8')),
    readFile(new URL('../assets/images/logo.png', base))
  ]);
  if (license.includes('-->')) throw new Error('Unexpected comment close in icon license');
  let document = html.replace(/^<!DOCTYPE html>/i, '<!doctype html>')
    .replace(/^.*<link\b[^>]*(?:fonts\.googleapis|fonts\.gstatic|rel="icon")[^>]*>[^\S\n]*\n/gm, '');
  document = once(document, 'src="../assets/images/logo.png"', 'src="data:image/png;base64,' + logo.toString('base64') + '"');
  document = once(document, '<a href="../">Back to Scholyn</a>', '<span>Private Scholyn administrator demo</span>');
  const modalStart = app.indexOf("      const linkUrl = new URL('./?role=student', window.location.href);");
  const modalEnd = app.indexOf('\n    }', modalStart);
  if (modalStart < 0 || modalEnd < modalStart) throw new Error('Private demo share modal was not safely converted');
  let privateApp = app.slice(0, modalStart) + `      body.textContent = 'This is a private demo. Use Switch role to open the fictional student view.';
      modal.classList.remove('hidden');
      document.getElementById('closeSchoolInviteBtn')?.focus();` + app.slice(modalEnd);
  privateApp = once(privateApp, 'const requested = params.get(\'role\');', "const requested = document.documentElement.dataset.demoRole || 'counsellor';");
  privateApp = once(privateApp, '    init();', `    init();
    document.getElementById('fillRoleDemo')?.click();
    document.getElementById('schoolRoleEntry')?.requestSubmit();`);
  document = once(document, '<html lang="en">', '<html lang="en" data-demo-role="counsellor">');
  for (const source of [icons, privateApp]) {
    if (/<\/script/i.test(source)) throw new Error('Unexpected script tag in private demo source');
  }
  for (const source of [utilities, css]) {
    if (/<\/style|@import\b/i.test(source)) throw new Error('Unexpected external style in private demo source');
  }
  const hashes = [icons, privateApp].map(source => "'sha256-" + createHash('sha256').update(source).digest('base64') + "'");
  const policy = "default-src 'none'; script-src " + hashes.join(' ') + "; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'; frame-src 'none'; worker-src 'none'";
  if ((document.match(/<meta http-equiv="Content-Security-Policy"[^>]*>/g) || []).length !== 1) throw new Error('Expected one demo CSP');
  document = document.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, () => '<meta http-equiv="Content-Security-Policy" content="' + policy + '">');
  for (const [file, contents] of [['school-dashboard-utilities.css',utilities],['school-dashboard.css',css]]) {
    document = once(document, '<link rel="stylesheet" href="./'+file+'" />', '<style>'+contents+'</style>');
  }
  for (const [file, contents] of [['school-dashboard-icons.js',icons],['school-dashboard.js',privateApp]]) {
    document = once(document, '<script src="./'+file+'" defer></script>', '<script>'+contents+'</script>');
  }
  document = once(document, '</head>', '<!--\n' + license + '\n-->\n</head>');
  if (Buffer.byteLength(document, 'utf8') > 900000) throw new Error('Private school demo exceeds the safe Firestore package budget');
  return { version: 1, document };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { version, document } = await packagePrivateSchoolDemo();
  process.stdout.write(JSON.stringify({ fields: { version: { integerValue: String(version) }, document: { stringValue: document } } }) + '\n');
}

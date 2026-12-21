import fs from 'node:fs/promises';
import path from 'node:path';

const demoNames = /^(?:school-dashboard|admin-school-demo)(?:-[a-z-]+\.(?:css|js)|\.(?:html|css|js))?$/i;
const demoMarker = /SCH-DEMO-001|8-Milestone Counsellor Mastery Path|Private Scholyn administrator demo/;
const textExtensions = new Set(['', '.html', '.htm', '.js', '.mjs', '.cjs', '.json', '.css', '.txt', '.xml', '.csv', '.map']);

export async function assertNoPrivateSchoolDemo(root) {
  let scanned = 0;
  async function walk(dir) {
    for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      const relative = path.relative(root, file);
      // The launcher JS is intentionally public; the package and paths are not.
      if (demoNames.test(entry.name) && relative.split(path.sep).join('/') !== 'assets/js/admin-school-demo.js') {
        throw new Error('Private school demo path in public output: ' + relative);
      }
      if (entry.isDirectory()) await walk(file);
      else if (entry.isFile() && textExtensions.has(path.extname(entry.name).toLowerCase())) {
        scanned++;
        if (demoMarker.test(await fs.readFile(file, 'utf8'))) {
          throw new Error('Private school demo content in public output: ' + relative);
        }
      }
    }
  }
  await walk(root);
  console.log('Verified no private school demo data in ' + scanned + ' public text files.');
}

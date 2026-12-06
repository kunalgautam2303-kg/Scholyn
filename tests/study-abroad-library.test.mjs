import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import test from 'node:test';

const execFileAsync = promisify(execFile);

test('Study Abroad Library has source-aware data, routes and safeguards', async () => {
  await execFileAsync('node', ['scripts/validate-study-abroad-library.mjs']);
});

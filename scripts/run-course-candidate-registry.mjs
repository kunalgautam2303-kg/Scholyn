#!/usr/bin/env node
import fs from 'node:fs/promises';

const sourcePath = 'scripts/build-course-candidate-registry.mjs';
const source = await fs.readFile(sourcePath, 'utf8');
const declarationPattern = /const GENERIC_LABELS = new Set\(\[[\s\S]*?\]\);\s*$/;
const declaration = source.match(declarationPattern)?.[0];

if (!declaration) {
  throw new Error('Course candidate builder is missing the GENERIC_LABELS declaration.');
}

const insertionPoint = "const rejected = [];\n";
if (!source.includes(insertionPoint)) {
  throw new Error('Course candidate builder initialization anchor was not found.');
}

const correctedSource = source
  .replace(declarationPattern, '')
  .replace(insertionPoint, `${insertionPoint}\n${declaration}\n`);

await import(`data:text/javascript;base64,${Buffer.from(correctedSource).toString('base64')}`);

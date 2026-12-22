import path from 'node:path';

// Only these reviewed tools have a canonical implementation under tools/.
// Every other historical R3 pair remains owned by scripts/ until migrated.
export const CANONICAL_TOOL_MOVES = Object.freeze({
  "scripts/validate-js-syntax.mjs": "tools/validation/site/validate-js-syntax.mjs",
  "scripts/validate-site.mjs": "tools/validation/site/validate-site.mjs",
  "scripts/run-node-tests.mjs": "tools/tests/run-node-tests.mjs",
  "scripts/validate-study-abroad-library.mjs": "tools/data/study-abroad/validate-study-abroad-library.mjs",
  "scripts/validate-phase4-product-scale.mjs": "tools/validation/content/validate-phase4-product-scale.mjs"
});

export function compatibilityEntryPoint(from, to) {
  const relative = path.posix.relative(path.posix.dirname(from), to);
  const specifier = relative.startsWith('.') ? relative : './' + relative;
  if (from.endsWith('.sh')) return [
    '#!/usr/bin/env bash',
    '# Compatibility entry point; edit the canonical implementation instead.',
    'set -euo pipefail',
    'SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"',
    'exec bash "$SCRIPT_DIR/' + specifier + '" "$@"',
    ''
  ].join('\n');
  if (from.endsWith('.py')) return [
    '#!/usr/bin/env python3',
    '# Compatibility entry point; edit the canonical implementation instead.',
    'from pathlib import Path',
    'import runpy',
    'if __name__ == "__main__":',
    '    runpy.run_path(str(Path(__file__).resolve().parent / ' + JSON.stringify(specifier) + '), run_name="__main__")',
    ''
  ].join('\n');
  return ['#!/usr/bin/env node', '// Compatibility entry point; edit the canonical implementation instead.', 'export * from ' + JSON.stringify(specifier) + ';', ''].join('\n');
}

// Test categorization remains a navigation/compatibility layer until each suite
// is genuinely moved. Running a categorized alias loads the original suite
// with its original import.meta.url; npm test runs root suites exactly once.
export function categorizedTestEntryPoint(from, to) {
  const relative = path.posix.relative(path.posix.dirname(from), to);
  const specifier = relative.startsWith('.') ? relative : './' + relative;
  return '// Categorized entry point; the root suite is authoritative.\nimport ' + JSON.stringify(specifier) + ';\n';
}

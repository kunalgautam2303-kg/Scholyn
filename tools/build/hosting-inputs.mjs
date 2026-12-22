// Paths are relative to the repository root, with forward slashes.
// These inputs generate public routes, but are never public routes themselves.
const buildOnly = new Set([
  'artifacts', 'config', 'content', 'docs', 'node_modules', 'ops', 'public',
  'schemas', 'scripts', 'src', 'tests', 'tmp', 'tools', '_site',
  'package.json', 'package-lock.json', 'firebase.json', 'firebase.emulators.json'
]);

export function includeHostingInput(relative) {
  const [root, subdir] = relative.split('/');
  if (root.startsWith('.') || buildOnly.has(root)) return false;
  if (root === 'data' && (subdir === 'archive' || subdir === 'staging')) return false;
  return true;
}

import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  '..',
  '..'
);

export function resolveInstitutionDataPaths(options = {}) {
  const root = path.resolve(options.root || DEFAULT_ROOT);
  const contentRoot = path.join(root, 'content', 'institutions');
  const legacyCanonicalRoot = path.join(root, 'data', 'institutions');

  return Object.freeze({
    root,
    contentRoot,
    directoryRoot: path.join(contentRoot, 'directory'),
    detailRoot: path.join(contentRoot, 'details'),
    registryRoot: path.join(contentRoot, 'registries'),
    evidenceRoot: path.join(contentRoot, 'evidence'),
    schemaRoot: path.join(contentRoot, 'schemas'),
    legacyCanonicalRoot,
    publicationIndexPath: path.join(root, 'data', 'generated', 'institutions', 'publication-index.json')
  });
}

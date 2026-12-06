import path from 'node:path';
import {
  asArray,
  findJsonByBasename,
  readJsonFile,
  resolveProjectRoot,
  safeSlug,
  toProjectPath
} from '../domain-json.mjs';

export async function loadExamDirectory(options = {}) {
  const root = resolveProjectRoot(options);
  const source = options.source || options.sourceLayer || 'auto';
  if (source === 'legacy') return loadLegacyExamDirectory(root);
  if (source === 'content') return loadContentExamDirectory(root);
  if (source !== 'auto') throw new Error(`Unsupported exam source: ${source}`);

  const content = await loadContentExamDirectory(root);
  if (content.exams.length) return content;
  return loadLegacyExamDirectory(root);
}

export async function loadExamDetail(examId, options = {}) {
  const root = resolveProjectRoot(options);
  const source = options.source || options.sourceLayer || 'auto';
  if (source === 'legacy') return loadLegacyExamDetail(root, examId);
  if (source === 'content') return loadContentExamDetail(root, examId);
  if (source !== 'auto') throw new Error(`Unsupported exam source: ${source}`);

  const content = await loadContentExamDetail(root, examId);
  if (content) return content;
  return loadLegacyExamDetail(root, examId);
}

async function loadContentExamDirectory(root) {
  const filePath = path.join(root, 'content', 'exams', 'engineering', '_directory-compat.json');
  const document = await readJsonFile(filePath, {});
  return {
    schemaVersion: document.schemaVersion || 1,
    sourceLayer: 'content/exams',
    sourceFiles: asArray(document.exams).length ? [toProjectPath(root, filePath)] : [],
    exams: asArray(document.exams)
  };
}

async function loadLegacyExamDirectory(root) {
  const filePath = path.join(root, 'data', 'exams.json');
  const document = await readJsonFile(filePath, {});
  return {
    schemaVersion: document.schemaVersion || 1,
    sourceLayer: 'data',
    sourceFiles: [toProjectPath(root, filePath)],
    exams: asArray(document.exams)
  };
}

async function loadContentExamDetail(root, examId) {
  const filePath = await findJsonByBasename(
    path.join(root, 'content', 'exams'),
    `${safeSlug(examId)}.json`
  );
  if (!filePath || path.basename(filePath).startsWith('_')) return null;
  const document = await readJsonFile(filePath, null);
  if (!document) return null;
  return {
    schemaVersion: document.schemaVersion || 1,
    sourceLayer: 'content/exams',
    sourceFile: toProjectPath(root, filePath),
    exam: document.exam || null,
    document
  };
}

async function loadLegacyExamDetail(root, examId) {
  const filePath = path.join(root, 'data', 'exam-details.json');
  const document = await readJsonFile(filePath, {});
  const exam = asArray(document.exams).find(item => item.id === examId || safeSlug(item.name) === safeSlug(examId)) || null;
  return exam ? {
    schemaVersion: document.schemaVersion || 1,
    sourceLayer: 'data',
    sourceFile: toProjectPath(root, filePath),
    exam,
    document: { exam }
  } : null;
}

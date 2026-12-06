import fs from 'node:fs/promises';
import path from 'node:path';
import { writeTextWithRetry } from '../write-file-retry.mjs';

export async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
}

export async function readJsonIfExists(filePath, fallback = null) {
  try {
    return JSON.parse(await fs.readFile(filePath, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return fallback;
    throw new Error(`Invalid JSON in ${filePath}: ${error.message}`);
  }
}

export async function writeFileSafe(filePath, content) {
  await ensureDir(path.dirname(filePath));
  const nextContent = String(content);

  try {
    const currentContent = await fs.readFile(filePath, 'utf8');
    if (currentContent === nextContent) return false;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  await writeTextWithRetry(filePath, nextContent);
  return true;
}

export function withDocumentLineEndings(fragment, document) {
  const newline = String(document).match(/\r?\n/)?.[0] || '\n';
  return String(fragment).replace(/\r?\n/g, newline);
}

export function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

export function stripHtml(value) {
  return String(value || '').replace(/<[^>]+>/g, ' ');
}

export function wordCount(value) {
  const text = Array.isArray(value) || typeof value === 'object' ? JSON.stringify(value) : value;
  return stripHtml(text).split(/\s+/).filter(Boolean).length;
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function normalizeArray(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  if (typeof value === 'object') return Object.values(value).flatMap(normalizeArray);
  return [value];
}

export function pick(entity, keys, fallback = '') {
  for (const key of keys) {
    if (entity && entity[key] !== undefined && entity[key] !== null && String(entity[key]).trim() !== '') return entity[key];
  }
  return fallback;
}

export function absoluteUrl(siteUrl, pathname) {
  const cleanPath = `/${String(pathname || '').replace(/^\/+/, '')}`;
  if (cleanPath === '/') return `${siteUrl}/`;
  if (/\.[a-z0-9]{1,8}$/i.test(cleanPath)) return `${siteUrl}${cleanPath}`;
  return `${siteUrl}${cleanPath}`.replace(/\/?$/, '/');
}

export function publicPathFor(prefix, slug) {
  return `${prefix.replace(/\/+$/, '')}/${slugify(slug)}/`;
}

export function lastmod(entity) {
  const value = entity?.lastVerifiedAt
    || entity?.lastReviewedAt
    || entity?.updatedAt
    || entity?.modifiedAt
    || entity?.publishedAt
    || '';
  const date = String(value).match(/^\d{4}-\d{2}-\d{2}/)?.[0] || '';
  return date;
}

export function isExternalUrl(value) {
  return /^https?:\/\//i.test(String(value || ''));
}

export function toDisplayTitle(type) {
  return String(type || '').replace(/-/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

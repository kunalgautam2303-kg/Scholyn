import fs from 'node:fs/promises';
import path from 'node:path';
import { writeTextWithRetry } from './write-file-retry.mjs';

export const DEFAULT_CANDIDATE_MANIFEST = 'data/course-candidates.json';
export const DEFAULT_CANDIDATE_SHARD_DIR = 'data/course-candidates';
export const DEFAULT_CANDIDATE_SHARD_SIZE = 1000;

export async function readCandidateStore(file = DEFAULT_CANDIDATE_MANIFEST) {
  const manifest = JSON.parse(await fs.readFile(file, 'utf8'));

  if (Array.isArray(manifest.candidates)) {
    return {
      meta: manifest.meta || {},
      candidates: manifest.candidates,
      promotions: Array.isArray(manifest.promotions) ? manifest.promotions : []
    };
  }

  const shardDefinitions = Array.isArray(manifest.shards) ? manifest.shards : [];
  const candidates = [];
  for (const shard of shardDefinitions) {
    const shardFile = String(shard?.file || '').trim();
    if (!shardFile) throw new Error('Course candidate manifest contains a shard without a file path.');
    const document = JSON.parse(await fs.readFile(shardFile, 'utf8'));
    const rows = Array.isArray(document) ? document : document.candidates || [];
    if (Number.isInteger(shard.count) && shard.count !== rows.length) {
      throw new Error(`Course candidate shard count drift for ${shardFile}: manifest=${shard.count}, actual=${rows.length}.`);
    }
    candidates.push(...rows);
  }

  if (Number.isInteger(manifest.candidateCount) && manifest.candidateCount !== candidates.length) {
    throw new Error(`Course candidate manifest count drift: manifest=${manifest.candidateCount}, actual=${candidates.length}.`);
  }
  if (Number.isInteger(manifest.meta?.candidateCount) && manifest.meta.candidateCount !== candidates.length) {
    throw new Error(`Course candidate metadata count drift: meta=${manifest.meta.candidateCount}, actual=${candidates.length}.`);
  }

  return {
    meta: manifest.meta || {},
    candidates,
    promotions: Array.isArray(manifest.promotions) ? manifest.promotions : []
  };
}

export async function readCandidateStoreIfExists(file = DEFAULT_CANDIDATE_MANIFEST, fallback = null) {
  try {
    return await readCandidateStore(file);
  } catch (error) {
    if (error?.code === 'ENOENT') return fallback;
    throw error;
  }
}

export async function writeCandidateStore(payload, {
  file = DEFAULT_CANDIDATE_MANIFEST,
  shardDir = DEFAULT_CANDIDATE_SHARD_DIR,
  shardSize = DEFAULT_CANDIDATE_SHARD_SIZE
} = {}) {
  const candidates = Array.isArray(payload?.candidates) ? payload.candidates : [];
  const promotions = Array.isArray(payload?.promotions) ? payload.promotions : [];
  if (!Number.isInteger(shardSize) || shardSize < 100) throw new Error('Course candidate shardSize must be an integer of at least 100.');

  await fs.mkdir(shardDir, { recursive: true });
  const previousFiles = new Set();
  try {
    for (const name of await fs.readdir(shardDir)) {
      if (/^candidates-\d{3}\.json$/.test(name)) previousFiles.add(path.join(shardDir, name).replace(/\\/g, '/'));
    }
  } catch {}

  const shards = [];
  for (let offset = 0, index = 0; offset < candidates.length; offset += shardSize, index += 1) {
    const rows = candidates.slice(offset, offset + shardSize);
    const fileName = `candidates-${String(index + 1).padStart(3, '0')}.json`;
    const shardFile = path.join(shardDir, fileName).replace(/\\/g, '/');
    const document = {
      schemaVersion: 1,
      shard: index + 1,
      candidateCount: rows.length,
      candidates: rows
    };
    await writeTextWithRetry(shardFile, JSON.stringify(document, null, 2) + '\n');
    previousFiles.delete(shardFile);
    shards.push({
      file: shardFile,
      count: rows.length,
      firstId: rows[0]?.id || null,
      lastId: rows.at(-1)?.id || null
    });
  }

  for (const staleFile of previousFiles) await fs.rm(staleFile, { force: true });

  const manifest = {
    meta: {
      ...(payload?.meta || {}),
      candidateCount: candidates.length,
      storage: 'sharded-json',
      shardCount: shards.length,
      shardSize
    },
    storage: 'sharded-json',
    candidateCount: candidates.length,
    shardCount: shards.length,
    shardSize,
    shards,
    promotions
  };

  await writeTextWithRetry(file, JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}

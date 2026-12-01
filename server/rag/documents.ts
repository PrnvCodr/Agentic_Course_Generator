import { createHash, randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import Course from '../models/Course.js';
import KnowledgeDocument from '../models/KnowledgeDocument.js';
import { ApiError, limit } from '../ai/provider.ts';
import { chunkPages, MAX_CHUNKS } from './chunking.ts';
import { cached, scopedKey } from '../infra/cache.ts';
import { denseEnabled, embed, EMBEDDING_VERSION } from './embeddings.ts';
import { fileType, parseDocument } from './parse.ts';
import { putVectors, removeVectors } from './vectors.ts';
import type { Scope } from './vectors.ts';

export async function ownedCourse(scope: Scope) {
  if (mongoose.connection.readyState !== 1) throw new ApiError(503, 'db_unavailable', 'The database is getting ready.');
  const course = await Course.findOne({ _id: scope.courseId, creator: scope.owner, deleting: { $ne: true } }).lean();
  if (!course) throw new ApiError(404, 'course_not_found', 'Course not found.');
  return course;
}

export async function registerDocument(scope: Scope, name: string, bytes: Buffer) {
  await ownedCourse(scope);
  await KnowledgeDocument.init();
  const cleanName = name.replace(/^.*[/\\]/, '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 180);
  fileType(cleanName, bytes);
  const digest = createHash('sha256').update(bytes).digest('hex');
  const key = { ...scope, digest };
  const existing = await KnowledgeDocument.findOne(key);
  if (existing) return { document: existing, created: false };
  const slots = limit('MAX_DOCUMENTS_PER_USER', 8, 1, 20);
  const occupied = new Set((await KnowledgeDocument.find({ owner: scope.owner }).select('slot').lean()).map(({ slot }) => slot));
  for (let slot = 0; slot < slots; slot++) {
    if (occupied.has(slot)) continue;
    try {
      const document = await KnowledgeDocument.create({
        ...key, slot, name: cleanName, bytes, size: bytes.length, version: randomUUID(),
      });
      return { document, created: true };
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
      const duplicate = await KnowledgeDocument.findOne(key);
      if (duplicate) return { document: duplicate, created: false };
    }
  }
  throw new ApiError(413, 'storage_limit', 'Your document storage limit has been reached.');
}

export async function indexDocument(scope: Scope, documentId: string, version: string, progress = async (_percent: number) => {}, retry = false) {
  const key = { ...scope, _id: documentId, version };
  const document = await KnowledgeDocument.findOneAndUpdate(
    { ...key, status: { $in: retry ? ['queued', 'failed', 'indexing'] : ['queued'] } },
    { status: 'indexing', failure: '' }, { new: true },
  ).select('+bytes');
  if (!document) return;
  try {
    await ownedCourse(scope);
    const updateProgress = async (percent: number) => {
      await KnowledgeDocument.updateOne({ ...key, status: 'indexing' }, { progress: percent });
      await progress(percent);
    };
    await updateProgress(10);
    const pages = await parseDocument(document.name, Buffer.from(document.bytes));
    const chunks = await chunkPages(pages, version);
    if (!chunks.length || chunks.length > MAX_CHUNKS) {
      throw new ApiError(422, 'document_chunk_limit', 'Upload a smaller document containing extractable text.');
    }
    let mode = 'lexical';
    if (denseEnabled()) {
      try {
        const vectors = [];
        for (const [i, chunk] of chunks.entries()) {
          vectors.push({ id: chunk.id, vector: await cached(scopedKey('embedding', scope, version, [EMBEDDING_VERSION, chunk.text]), 3600, () => embed(chunk.text)) });
          if (i % 10 === 0) await updateProgress(20 + Math.floor(65 * (i + 1) / chunks.length));
        }
        await putVectors(scope, documentId, version, vectors);
        mode = 'hybrid';
      } catch {
        console.warn('[RAG] Dense indexing unavailable. The document will use BM25.');
      }
    }
    await KnowledgeDocument.updateOne({ ...key, status: 'indexing' }, {
      status: 'ready', chunks, chunkCount: chunks.length, mode, progress: 100,
    });
    await removeVectors(scope, documentId, version).catch(() => console.warn('[RAG] Stale vector cleanup deferred'));
  } catch (error) {
    const failure = error instanceof ApiError ? error.message : 'Indexing failed. Re-index to retry.';
    await KnowledgeDocument.updateOne({ ...key, status: 'indexing' }, { status: 'failed', failure });
    throw error;
  }
}

export async function removeDocument(scope: Scope, documentId: string) {
  const key = { ...scope, _id: documentId };
  const document = await KnowledgeDocument.findOneAndUpdate(
    { ...key, $or: [{ status: { $ne: 'indexing' } }, { updatedAt: { $lt: new Date(Date.now() - 600000) } }] },
    { status: 'deleting' },
  );
  if (!document) {
    if (await KnowledgeDocument.exists(key)) throw new ApiError(409, 'indexing', 'Wait for indexing to finish.');
    throw new ApiError(404, 'document_not_found', 'Document not found.');
  }
  await removeVectors(scope, documentId);
  await KnowledgeDocument.deleteOne({ ...key, status: 'deleting' });
}

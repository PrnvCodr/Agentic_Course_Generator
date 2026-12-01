import { cached, scopedKey } from '../infra/cache.ts';
import KnowledgeDocument from '../models/KnowledgeDocument.js';
import { ownedCourse } from './documents.ts';
import { denseEnabled, embed, EMBEDDING_VERSION } from './embeddings.ts';
import { bm25, rerank, terms } from './ranking.ts';
import type { Evidence } from './ranking.ts';
import { findVectors } from './vectors.ts';
import type { Scope } from './vectors.ts';

export type Strategy = 'dense' | 'hybrid' | 'lexical';

export async function retrieve(scope: Scope, query: string, strategy: Strategy = 'hybrid', count = 5) {
  await ownedCourse(scope);
  const documents = await KnowledgeDocument.find({ ...scope, status: 'ready' }).select('+chunks').lean();
  const evidence: Evidence[] = documents.flatMap((doc) => doc.chunks.map((chunk) => ({
    id: chunk.id, page: chunk.page, offset: chunk.offset, text: chunk.text,
    documentId: String(doc._id), name: doc.name,
  })));
  const version = documents.map((doc) => doc.version).sort().join(':');
  const build = async () => {
    const lexical = strategy === 'dense' ? [] : bm25(query, evidence).slice(0, 16).map(({ item }) => item.id);
    const keys = documents.filter(({ mode }) => mode === 'hybrid').map((doc) => doc.version);
    let dense: string[] = [];
    if (strategy !== 'lexical' && keys.length && denseEnabled()) {
      try {
        const vector = await cached(scopedKey('embedding', scope, version, [EMBEDDING_VERSION, query]), 3600, () => embed(query));
        dense = await findVectors(scope, keys, vector);
      } catch (error) {
        if (strategy === 'dense') throw error;
        console.warn('[RAG] Dense search unavailable. Using BM25.');
      }
    }
    return rerank(query, evidence, [lexical, dense], count).map((item) => item.id);
  };
  const ids = await cached(scopedKey('retrieval', scope, version, [EMBEDDING_VERSION, query, strategy, count, denseEnabled()]), 90, build);
  const ranked = new Map(evidence.map((item) => [item.id, item]));
  return { evidence: ids.flatMap((id) => ranked.get(id) ?? []), version };
}

export function gradeEvidence(query: string, evidence: Evidence[]) {
  if (!evidence.length) return false;
  const keywords = [...new Set(terms(query))];
  const vocabulary = new Set(terms(evidence.map(({ text }) => text).join(' ')));
  const matches = keywords.filter((word) => vocabulary.has(word)).length;
  return keywords.length > 0 && matches >= Math.min(2, keywords.length) && matches / keywords.length >= 0.34;
}

import { QdrantClient } from '@qdrant/js-client-rest';
import { EMBEDDING_SIZE } from './embeddings.ts';

export type Scope = { owner: string; courseId: string };
const collection = 'text_to_learn_minilm_v1';
let qdrant: QdrantClient | undefined;
let collectionReady: Promise<unknown> | undefined;

function client() {
  return qdrant ??= new QdrantClient({
    url: process.env.QDRANT_URL,
    apiKey: process.env.QDRANT_API_KEY || undefined,
    timeout: 6000,
    checkCompatibility: false,
  });
}

async function ready() {
  collectionReady ??= (async () => {
    const api = client();
    if (!(await api.collectionExists(collection)).exists) {
      try {
        await api.createCollection(collection, { vectors: { size: EMBEDDING_SIZE, distance: 'Cosine', on_disk: true } });
      } catch (error) {
        if (!(await api.collectionExists(collection)).exists) throw error;
      }
    }
    for (const field_name of ['owner', 'courseId', 'documentId', 'indexKey']) {
      await api.createPayloadIndex(collection, { field_name, field_schema: 'keyword', wait: true });
    }
  })().catch((error) => {
    collectionReady = undefined;
    throw error;
  });
  await collectionReady;
  return client();
}

export function scopeFilter(scope: Scope) {
  return {
    must: [
      { key: 'owner', match: { value: scope.owner } },
      { key: 'courseId', match: { value: scope.courseId } },
    ],
  };
}

export async function putVectors(scope: Scope, documentId: string, indexKey: string, vectors: { id: string; vector: number[] }[]) {
  const api = await ready();
  await api.upsert(collection, {
    wait: true, points: vectors.map((point) => ({ ...point, payload: { ...scope, documentId, indexKey } })),
  });
}

export async function findVectors(scope: Scope, keys: string[], vector: number[]) {
  if (!keys.length) return [];
  const api = await ready();
  const results = await api.query(collection, {
    query: vector, limit: 16, score_threshold: 0.24,
    filter: { must: [...scopeFilter(scope).must, { key: 'indexKey', match: { any: keys } }] },
  });
  return results.points.map(({ id }) => String(id));
}

export async function removeVectors(scope: Scope, documentId: string, keepKey?: string) {
  if (!process.env.QDRANT_URL) return;
  const api = await ready();
  await api.delete(collection, {
    wait: true,
    filter: {
      must: [...scopeFilter(scope).must, { key: 'documentId', match: { value: documentId } }],
      ...(keepKey ? { must_not: [{ key: 'indexKey', match: { value: keepKey } }] } : {}),
    },
  });
}

/**
 * Dual-mode Vector Store:
 *   1. MongoDB Atlas Vector Search (via KnowledgeChunk model) when MONGO_URI is configured
 *   2. In-memory cosine-similarity fallback when no Atlas or in demo mode
 */
const mongoose = require('mongoose');
const { embed, embedBatch } = require('./embedder');

// ── Mongoose Model for Atlas Vector Search ──
const knowledgeChunkSchema = new mongoose.Schema({
  text: { type: String, required: true },
  embedding: { type: [Number], required: true },
  courseId: { type: String, index: true },
  moduleId: { type: String, index: true },
  lessonId: { type: String, index: true },
  title: { type: String, default: '' },
  type: { type: String, enum: ['course_outline', 'lesson', 'module'], default: 'lesson' },
  chunkIndex: { type: Number, default: 0 },
  courseTitle: { type: String, default: '' },
  moduleTitle: { type: String, default: '' },
}, { timestamps: true });

// Compound index for scoped queries
knowledgeChunkSchema.index({ courseId: 1, lessonId: 1 });

let KnowledgeChunk;
try {
  KnowledgeChunk = mongoose.model('KnowledgeChunk');
} catch {
  KnowledgeChunk = mongoose.model('KnowledgeChunk', knowledgeChunkSchema);
}

// ── In-Memory Fallback Store ──
const memoryStore = []; // { text, embedding, meta }

function cosineSimilarity(a, b) {
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB) || 1);
}

function isDbReady() {
  return mongoose.connection.readyState === 1;
}

/**
 * Check whether Atlas Vector Search is available.
 * We attempt a simple $vectorSearch pipeline; if the index doesn't exist,
 * we fall back to memory.
 */
let atlasVectorSearchAvailable = null; // null = untested, true/false = tested

async function checkAtlasVectorSearch() {
  if (atlasVectorSearchAvailable !== null) return atlasVectorSearchAvailable;
  if (!isDbReady()) {
    atlasVectorSearchAvailable = false;
    return false;
  }
  try {
    // Try a minimal $vectorSearch — if the index exists, this succeeds (even with 0 results)
    await KnowledgeChunk.aggregate([
      {
        $vectorSearch: {
          index: 'vector_index',
          path: 'embedding',
          queryVector: new Array(768).fill(0),
          numCandidates: 1,
          limit: 1,
        },
      },
    ]);
    atlasVectorSearchAvailable = true;
    console.log('[VectorStore] Atlas Vector Search index detected — using Atlas mode.');
  } catch {
    atlasVectorSearchAvailable = false;
    console.log('[VectorStore] No Atlas Vector Search index — using in-memory fallback.');
  }
  return atlasVectorSearchAvailable;
}

/**
 * Upsert chunks into the vector store.
 * @param {{ text: string, meta: Object }[]} chunks
 */
async function upsert(chunks) {
  if (!chunks.length) return;

  const texts = chunks.map((c) => c.text);
  const embeddings = await embedBatch(texts);

  if (isDbReady()) {
    try {
      const ops = chunks.map((chunk, i) => ({
        updateOne: {
          filter: {
            courseId: chunk.meta.courseId || '',
            lessonId: chunk.meta.lessonId || '',
            chunkIndex: chunk.meta.chunkIndex ?? i,
            type: chunk.meta.type || 'lesson',
          },
          update: {
            $set: {
              text: chunk.text,
              embedding: embeddings[i],
              courseId: chunk.meta.courseId || '',
              moduleId: chunk.meta.moduleId || '',
              lessonId: chunk.meta.lessonId || '',
              title: chunk.meta.title || '',
              type: chunk.meta.type || 'lesson',
              chunkIndex: chunk.meta.chunkIndex ?? i,
              courseTitle: chunk.meta.courseTitle || '',
              moduleTitle: chunk.meta.moduleTitle || '',
            },
          },
          upsert: true,
        },
      }));
      await KnowledgeChunk.bulkWrite(ops);
    } catch (err) {
      console.error('[VectorStore] MongoDB upsert failed, caching in memory:', err.message);
      _upsertMemory(chunks, embeddings);
    }
  } else {
    _upsertMemory(chunks, embeddings);
  }
}

function _upsertMemory(chunks, embeddings) {
  for (let i = 0; i < chunks.length; i++) {
    // De-duplicate by courseId + lessonId + chunkIndex
    const key = `${chunks[i].meta.courseId}:${chunks[i].meta.lessonId}:${chunks[i].meta.chunkIndex}`;
    const existing = memoryStore.findIndex(
      (m) =>
        `${m.meta.courseId}:${m.meta.lessonId}:${m.meta.chunkIndex}` === key
    );
    const entry = { text: chunks[i].text, embedding: embeddings[i], meta: chunks[i].meta };
    if (existing >= 0) memoryStore[existing] = entry;
    else memoryStore.push(entry);
  }
}

/**
 * Search for the top-K most similar chunks.
 * @param {string} query - Text to search for
 * @param {Object} filter - { courseId?, lessonId?, type? }
 * @param {number} topK
 * @returns {Promise<{ text: string, score: number, meta: Object }[]>}
 */
async function search(query, filter = {}, topK = 5) {
  const queryVec = await embed(query);
  const useAtlas = await checkAtlasVectorSearch();

  if (useAtlas && isDbReady()) {
    return _searchAtlas(queryVec, filter, topK);
  }
  return _searchMemory(queryVec, filter, topK);
}

async function _searchAtlas(queryVec, filter, topK) {
  try {
    const mongoFilter = {};
    if (filter.courseId) mongoFilter.courseId = filter.courseId;
    if (filter.lessonId) mongoFilter.lessonId = filter.lessonId;
    if (filter.type) mongoFilter.type = filter.type;

    const pipeline = [
      {
        $vectorSearch: {
          index: 'vector_index',
          path: 'embedding',
          queryVector: queryVec,
          numCandidates: topK * 10,
          limit: topK,
          ...(Object.keys(mongoFilter).length > 0 && { filter: mongoFilter }),
        },
      },
      {
        $project: {
          text: 1,
          courseId: 1,
          moduleId: 1,
          lessonId: 1,
          title: 1,
          type: 1,
          courseTitle: 1,
          moduleTitle: 1,
          score: { $meta: 'vectorSearchScore' },
        },
      },
    ];

    const results = await KnowledgeChunk.aggregate(pipeline);
    return results.map((r) => ({
      text: r.text,
      score: r.score,
      meta: {
        courseId: r.courseId,
        moduleId: r.moduleId,
        lessonId: r.lessonId,
        title: r.title,
        type: r.type,
        courseTitle: r.courseTitle,
        moduleTitle: r.moduleTitle,
      },
    }));
  } catch (err) {
    console.error('[VectorStore] Atlas search failed, falling back to memory:', err.message);
    return _searchMemory(queryVec, filter, topK);
  }
}

function _searchMemory(queryVec, filter, topK) {
  let candidates = memoryStore;

  // Apply metadata filters
  if (filter.courseId) {
    candidates = candidates.filter((c) => c.meta.courseId === filter.courseId);
  }
  if (filter.lessonId) {
    candidates = candidates.filter((c) => c.meta.lessonId === filter.lessonId);
  }
  if (filter.type) {
    candidates = candidates.filter((c) => c.meta.type === filter.type);
  }

  const scored = candidates.map((c) => ({
    text: c.text,
    score: cosineSimilarity(queryVec, c.embedding),
    meta: c.meta,
  }));

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK);
}

/**
 * Remove all chunks for a given courseId.
 * @param {string} courseId
 */
async function removeByCourse(courseId) {
  if (isDbReady()) {
    try {
      await KnowledgeChunk.deleteMany({ courseId });
    } catch (err) {
      console.error('[VectorStore] Delete by courseId failed:', err.message);
    }
  }
  // Also clean memory store
  for (let i = memoryStore.length - 1; i >= 0; i--) {
    if (memoryStore[i].meta.courseId === courseId) memoryStore.splice(i, 1);
  }
}

module.exports = { upsert, search, removeByCourse, KnowledgeChunk };

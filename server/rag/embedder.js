/**
 * Gemini text-embedding-004 wrapper with batching & fallback.
 * Falls back to a simple hash-based pseudo-embedding when GEMINI_API_KEY is missing.
 */
const { GoogleGenerativeAI } = require('@google/generative-ai');

const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || '').trim();
const isConfigured =
  GEMINI_API_KEY.length > 10 && !GEMINI_API_KEY.includes('YOUR_GEMINI');

const genAI = isConfigured ? new GoogleGenerativeAI(GEMINI_API_KEY) : null;
const EMBEDDING_MODEL = 'text-embedding-004';
const EMBEDDING_DIM = 768; // text-embedding-004 outputs 768-dim vectors
const MAX_BATCH = 100; // Gemini batch limit

/**
 * Generate a deterministic pseudo-embedding for demo/fallback mode.
 * Uses a simple hash to produce a consistent vector for the same text.
 */
function pseudoEmbed(text) {
  const vec = new Float32Array(EMBEDDING_DIM);
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = ((hash << 5) - hash + text.charCodeAt(i)) | 0;
  }
  for (let i = 0; i < EMBEDDING_DIM; i++) {
    hash = ((hash << 5) - hash + i) | 0;
    vec[i] = ((hash & 0xffff) / 0xffff) * 2 - 1;
  }
  // Normalize
  let norm = 0;
  for (let i = 0; i < EMBEDDING_DIM; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm) || 1;
  for (let i = 0; i < EMBEDDING_DIM; i++) vec[i] /= norm;
  return Array.from(vec);
}

/**
 * Embed a single text string.
 * @param {string} text
 * @returns {Promise<number[]>} 768-dim vector
 */
async function embed(text) {
  if (!isConfigured || !genAI) return pseudoEmbed(text);

  try {
    const model = genAI.getGenerativeModel({ model: EMBEDDING_MODEL });
    const result = await model.embedContent(text);
    return result.embedding.values;
  } catch (err) {
    console.error('[Embedder] Gemini embed failed, using pseudo-embedding:', err.message);
    return pseudoEmbed(text);
  }
}

/**
 * Embed multiple texts in batches.
 * @param {string[]} texts
 * @returns {Promise<number[][]>}
 */
async function embedBatch(texts) {
  if (!texts.length) return [];
  if (!isConfigured || !genAI) return texts.map(pseudoEmbed);

  const results = [];
  try {
    const model = genAI.getGenerativeModel({ model: EMBEDDING_MODEL });
    for (let i = 0; i < texts.length; i += MAX_BATCH) {
      const batch = texts.slice(i, i + MAX_BATCH);
      const batchResult = await model.batchEmbedContents({
        requests: batch.map((text) => ({ content: { parts: [{ text }] } })),
      });
      results.push(...batchResult.embeddings.map((e) => e.values));
    }
  } catch (err) {
    console.error('[Embedder] Batch embed failed, using pseudo-embeddings:', err.message);
    return texts.map(pseudoEmbed);
  }
  return results;
}

module.exports = { embed, embedBatch, EMBEDDING_DIM, isConfigured };

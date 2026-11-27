/**
 * Top-K retrieval with metadata filtering (courseId, moduleId, lessonId).
 * Provides a clean interface for agents to fetch relevant context.
 */
const { search } = require('./vectorStore');

const DEFAULT_TOP_K = 5;

/**
 * Retrieve relevant chunks for a query, scoped to specific metadata filters.
 * @param {string} query - The search query text
 * @param {Object} options
 * @param {string} [options.courseId] - Filter by course
 * @param {string} [options.lessonId] - Filter by lesson
 * @param {string} [options.type] - Filter by chunk type ('lesson', 'course_outline')
 * @param {number} [options.topK=5] - Number of results
 * @returns {Promise<{ text: string, score: number, meta: Object }[]>}
 */
async function retrieve(query, options = {}) {
  const { courseId, lessonId, type, topK = DEFAULT_TOP_K } = options;

  const filter = {};
  if (courseId) filter.courseId = courseId;
  if (lessonId) filter.lessonId = lessonId;
  if (type) filter.type = type;

  const results = await search(query, filter, topK);

  // Filter out very low-scoring results (noise)
  return results.filter((r) => r.score > 0.15);
}

/**
 * Retrieve and format context as a single string for agent prompts.
 * @param {string} query
 * @param {Object} options - Same as retrieve()
 * @returns {Promise<string>}
 */
async function retrieveContext(query, options = {}) {
  const chunks = await retrieve(query, options);
  if (!chunks.length) return '';

  return chunks
    .map((c, i) => `[Context ${i + 1}] (${c.meta.title || 'untitled'}, score: ${c.score.toFixed(2)}):\n${c.text}`)
    .join('\n\n---\n\n');
}

module.exports = { retrieve, retrieveContext };

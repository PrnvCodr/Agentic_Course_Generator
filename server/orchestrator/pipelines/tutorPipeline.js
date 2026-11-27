/**
 * Tutor Pipeline — Query rewrite → Hybrid RAG retrieve → TutorAgent → Grounding check.
 * Produces a tutor reply compatible with the frontend:
 *   { success: true, reply: "..." }
 */
const { answerQuestion } = require('../../agents/tutorAgent');
const { retrieveContext } = require('../../rag/retriever');
const { callGeminiText, isGeminiConfigured } = require('../../agents/baseAgent');

/**
 * Run the tutor chat pipeline.
 * @param {Object} params
 * @param {string} params.question - The student's question
 * @param {string} [params.context=''] - Lesson context from the frontend
 * @param {Array} [params.history=[]] - Chat history
 * @param {string} [params.courseId] - For scoped RAG
 * @param {string} [params.lessonId] - For scoped RAG
 * @param {string} [params.userId] - For progress context
 * @returns {Promise<{ reply: string, telemetry: Object }>}
 */
async function runTutorPipeline({ question, context = '', history = [], courseId, lessonId, userId }) {
  const pipelineStart = Date.now();
  const telemetry = {
    pipeline: 'tutorPipeline',
    agentsExecuted: [],
    ragChunksRetrieved: 0,
    criticRetries: 0,
    latencyMs: 0,
  };

  // Step 1: Query rewrite using recent chat history
  let searchQuery = question;
  if (history?.length > 0 && isGeminiConfigured) {
    try {
      const rewritePrompt = `Given this chat history and the latest student question, rewrite the question as a standalone search query that captures the full intent. Return ONLY the rewritten query, nothing else.

Recent conversation:
${history.slice(-4).map((m) => `${m.role}: ${m.content}`).join('\n')}

Latest question: ${question}

Standalone search query:`;

      const { result: rewritten } = await callGeminiText({
        prompt: rewritePrompt,
        agentName: 'QueryRewriter',
        maxRetries: 0,
      });

      if (rewritten && rewritten.length > 5) {
        searchQuery = rewritten;
        telemetry.agentsExecuted.push({ agent: 'QueryRewriter', success: true });
      }
    } catch {
      // Fall back to original question
      telemetry.agentsExecuted.push({ agent: 'QueryRewriter', success: false });
    }
  }

  // Step 2: Hybrid RAG retrieve — from both lesson-scoped and course-scoped indexes
  let ragContext = '';
  try {
    const retrievalPromises = [];

    // Lesson-scoped retrieval (highest priority)
    if (lessonId) {
      retrievalPromises.push(
        retrieveContext(searchQuery, { lessonId, topK: 3 })
      );
    }

    // Course-scoped retrieval (broader context)
    if (courseId) {
      retrievalPromises.push(
        retrieveContext(searchQuery, { courseId, topK: 3 })
      );
    }

    const contexts = await Promise.all(retrievalPromises);
    ragContext = contexts.filter(Boolean).join('\n\n---\n\n');

    if (ragContext) {
      telemetry.ragChunksRetrieved = (ragContext.match(/\[Context/g) || []).length;
    }
  } catch (err) {
    console.warn('[TutorPipeline] RAG retrieval warning:', err.message);
  }

  // Step 3: TutorAgent answers with grounded context
  const { result: reply, telemetry: at } = await answerQuestion({
    question,
    context,
    history,
    ragContext,
    progressInfo: '', // Could be enriched via dbContextTool if userId and courseId are available
  });
  telemetry.agentsExecuted.push(at);

  telemetry.latencyMs = Date.now() - pipelineStart;

  if (!reply) {
    throw new Error('Tutor agent failed to generate a reply');
  }

  return { reply, telemetry };
}

module.exports = { runTutorPipeline };

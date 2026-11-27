/**
 * Lesson Pipeline — RAG retrieve (prior lessons) → LessonAuthorAgent + YouTube Tool → CriticAgent → Vector Index.
 * Produces lesson content compatible with the frontend's LessonRenderer:
 *   { success: true, lesson: { title, objectives, content: [blocks] } }
 */
const { authorLesson } = require('../../agents/lessonAuthorAgent');
const { validateLessonContent } = require('../../agents/criticAgent');
const { retrieveContext } = require('../../rag/retriever');
const { chunkLesson } = require('../../rag/chunker');
const { upsert } = require('../../rag/vectorStore');

const MAX_CRITIC_RETRIES = 2;

/**
 * Run the lesson generation pipeline.
 * @param {Object} params
 * @param {string} params.courseTitle
 * @param {string} params.moduleTitle
 * @param {string} params.lessonTitle
 * @param {string} [params.courseId] - For scoped RAG retrieval
 * @param {string} [params.moduleId] - For metadata
 * @param {string} [params.lessonId] - For metadata
 * @returns {Promise<{ lesson: Object, telemetry: Object }>}
 */
async function runLessonPipeline({ courseTitle, moduleTitle, lessonTitle, courseId, moduleId, lessonId }) {
  const pipelineStart = Date.now();
  const telemetry = {
    pipeline: 'lessonPipeline',
    agentsExecuted: [],
    ragChunksRetrieved: 0,
    criticRetries: 0,
    latencyMs: 0,
  };

  // Step 1: RAG retrieve prior lessons in the same course for continuity
  let ragContext = '';
  let priorLessons = '';
  try {
    if (courseId) {
      ragContext = await retrieveContext(
        `${moduleTitle} ${lessonTitle}`,
        { courseId, topK: 4 }
      );
      if (ragContext) {
        telemetry.ragChunksRetrieved = (ragContext.match(/\[Context/g) || []).length;
      }
    }
    // Also retrieve using the full lesson context query
    const lessonContext = await retrieveContext(
      `${courseTitle} ${lessonTitle} concepts explanations`,
      { courseId, topK: 3 }
    );
    if (lessonContext) {
      priorLessons = lessonContext;
      telemetry.ragChunksRetrieved += (lessonContext.match(/\[Context/g) || []).length;
    }
  } catch (err) {
    console.warn('[LessonPipeline] RAG retrieval warning:', err.message);
  }

  // Step 2: LessonAuthorAgent generates content (with critic retry loop)
  let lessonResult = null;

  for (let retry = 0; retry <= MAX_CRITIC_RETRIES; retry++) {
    const feedbackPrompt = retry > 0 && lessonResult?.issues?.length
      ? `\n\nPREVIOUS ATTEMPT HAD ISSUES — please fix:\n${lessonResult.issues.join('\n')}`
      : '';

    const { result, telemetry: at } = await authorLesson({
      courseTitle,
      moduleTitle: moduleTitle + feedbackPrompt,
      lessonTitle,
      ragContext,
      priorLessons,
    });
    telemetry.agentsExecuted.push(at);

    if (!result) {
      if (retry === MAX_CRITIC_RETRIES) break;
      telemetry.criticRetries++;
      continue;
    }

    // Step 3: CriticAgent validates the lesson content
    const validation = validateLessonContent(result);
    telemetry.agentsExecuted.push({ agent: 'CriticAgent', valid: validation.valid, issues: validation.issues });

    if (validation.valid) {
      lessonResult = { data: result, issues: [] };
      break;
    } else {
      lessonResult = { data: result, issues: validation.issues };
      telemetry.criticRetries++;
      console.warn(`[LessonPipeline] Critic retry ${retry + 1}:`, validation.issues);

      if (retry === MAX_CRITIC_RETRIES) {
        console.warn('[LessonPipeline] Max critic retries reached, using best available result');
        break;
      }
    }
  }

  if (!lessonResult?.data) {
    throw new Error('Failed to generate lesson content after all retries');
  }

  // Step 4: Asynchronously index the lesson into the RAG vector store
  // (fire and forget — don't block the response)
  _indexLessonAsync(lessonResult.data, { courseId, moduleId, lessonId, courseTitle, moduleTitle });

  telemetry.latencyMs = Date.now() - pipelineStart;

  return { lesson: lessonResult.data, telemetry };
}

/**
 * Index a lesson into the RAG store (async, non-blocking).
 */
function _indexLessonAsync(lesson, meta) {
  setImmediate(async () => {
    try {
      const chunks = chunkLesson(lesson, meta);
      if (chunks.length > 0) {
        await upsert(chunks);
        console.log(`[LessonPipeline] Indexed ${chunks.length} chunks for "${lesson.title}"`);
      }
    } catch (err) {
      console.error('[LessonPipeline] Async indexing error:', err.message);
    }
  });
}

/**
 * Index an existing lesson (called when saving/updating a lesson).
 * @param {Object} lesson - { title, objectives, content }
 * @param {Object} meta - { courseId, moduleId, lessonId, courseTitle, moduleTitle }
 */
async function indexLesson(lesson, meta) {
  try {
    const chunks = chunkLesson(lesson, meta);
    if (chunks.length > 0) {
      await upsert(chunks);
    }
  } catch (err) {
    console.error('[LessonPipeline] indexLesson error:', err.message);
  }
}

module.exports = { runLessonPipeline, indexLesson };

/**
 * Course Pipeline — RAG retrieve → CurriculumAgent → CriticAgent → format.
 * Produces a course outline compatible with the existing frontend contract:
 *   { success: true, course: { title, description, tags, modules: [{ title, lessons: [string] }] } }
 */
const { planCurriculum } = require('../../agents/curriculumAgent');
const { validateCourseOutline } = require('../../agents/criticAgent');
const { retrieveContext } = require('../../rag/retriever');

const MAX_CRITIC_RETRIES = 2;

/**
 * Run the course generation pipeline.
 * @param {string} topic
 * @returns {Promise<{ course: Object, telemetry: Object }>}
 */
async function runCoursePipeline(topic) {
  const pipelineStart = Date.now();
  const telemetry = {
    pipeline: 'coursePipeline',
    agentsExecuted: [],
    ragChunksRetrieved: 0,
    criticRetries: 0,
    latencyMs: 0,
  };

  // Step 1: RAG retrieve any existing related knowledge
  let ragContext = '';
  try {
    ragContext = await retrieveContext(topic, { type: 'course_outline', topK: 3 });
    if (ragContext) {
      telemetry.ragChunksRetrieved = (ragContext.match(/\[Context/g) || []).length;
    }
  } catch (err) {
    console.warn('[CoursePipeline] RAG retrieval warning:', err.message);
  }

  // Step 2: CurriculumAgent generates the outline
  let courseResult = null;
  let agentTelemetry = null;

  for (let retry = 0; retry <= MAX_CRITIC_RETRIES; retry++) {
    const feedbackPrompt = retry > 0 && courseResult
      ? `\n\nPREVIOUS ATTEMPT HAD ISSUES — please fix:\n${courseResult.issues.join('\n')}`
      : '';

    const { result, telemetry: at } = await planCurriculum(
      topic + feedbackPrompt,
      ragContext
    );
    agentTelemetry = at;
    telemetry.agentsExecuted.push(at);

    if (!result) {
      if (retry === MAX_CRITIC_RETRIES) break;
      telemetry.criticRetries++;
      continue;
    }

    // Step 3: CriticAgent validates the outline
    const validation = validateCourseOutline(result);
    telemetry.agentsExecuted.push({ agent: 'CriticAgent', valid: validation.valid, issues: validation.issues });

    if (validation.valid) {
      courseResult = { data: result, issues: [] };
      break;
    } else {
      courseResult = { data: result, issues: validation.issues };
      telemetry.criticRetries++;
      console.warn(`[CoursePipeline] Critic retry ${retry + 1}:`, validation.issues);

      if (retry === MAX_CRITIC_RETRIES) {
        // Use the last result even if imperfect — the frontend is flexible
        console.warn('[CoursePipeline] Max critic retries reached, using best available result');
        courseResult = { data: result, issues: validation.issues };
        break;
      }
    }
  }

  telemetry.latencyMs = Date.now() - pipelineStart;

  if (!courseResult?.data) {
    throw new Error('Failed to generate course outline after all retries');
  }

  return { course: courseResult.data, telemetry };
}

module.exports = { runCoursePipeline };

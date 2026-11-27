/**
 * Central Orchestrator — State machine / DAG runner coordinating agents & tools.
 *
 * Provides a single entry point for all AI operations. Handles:
 *   - Demo mode fallback when GEMINI_API_KEY is missing
 *   - Pipeline routing and execution
 *   - Structured telemetry logging
 *   - Graceful error handling
 */
const { isGeminiConfigured } = require('../agents/baseAgent');
const { runCoursePipeline } = require('./pipelines/coursePipeline');
const { runLessonPipeline, indexLesson } = require('./pipelines/lessonPipeline');
const { runTutorPipeline } = require('./pipelines/tutorPipeline');
const { convertToHinglish } = require('../agents/hinglishAgent');
const { chunkCourse } = require('../rag/chunker');
const { upsert, removeByCourse } = require('../rag/vectorStore');

// ── Demo-mode fallback data (preserved from original promptService.js) ──

function mockCourseOutline(topic) {
  const t = (topic || 'Your Topic').trim();
  return {
    title: `${t}: A Complete Introduction`,
    description: `A hands-on, beginner-friendly course on ${t}. You'll move from core fundamentals to practical applications through structured modules, lessons, and quizzes. (Sample content — add a GEMINI_API_KEY in server/.env to generate real AI courses.)`,
    tags: [t, 'Fundamentals', 'Hands-on', 'Beginner'],
    modules: [
      { title: `Module 1: Getting Started with ${t}`, lessons: [`What is ${t}?`, `Why ${t} Matters`, 'Core Terminology'] },
      { title: 'Module 2: Core Concepts', lessons: ['Key Building Blocks', 'How It Works', 'Common Patterns'] },
      { title: `Module 3: Practical ${t}`, lessons: ['Your First Example', 'Step-by-Step Walkthrough', 'Avoiding Common Mistakes'] },
      { title: 'Module 4: Going Further', lessons: ['Best Practices', 'Real-World Applications', 'Next Steps & Resources'] },
    ],
  };
}

function mockLessonContent(courseTitle, moduleTitle, lessonTitle) {
  const title = (lessonTitle || 'Sample Lesson').trim();
  return {
    title,
    objectives: [
      `Understand the key ideas behind "${title}"`,
      `See how "${title}" fits into ${moduleTitle || 'the module'}`,
      'Apply what you learn with a simple example',
    ],
    content: [
      { type: 'heading', text: 'Introduction' },
      { type: 'paragraph', text: `Welcome to "${title}", part of ${courseTitle || 'this course'}. This is sample lesson content shown because no GEMINI_API_KEY is configured. Once you add a valid key in server/.env, this section is replaced by rich, AI-generated material tailored to the exact lesson.` },
      { type: 'heading', text: 'Core Concepts' },
      { type: 'paragraph', text: 'Every topic is easier to learn when broken into small, connected ideas. In a real generated lesson, this area explains the main concepts step by step, with clear definitions and concrete analogies so the material is easy to follow and remember.' },
      { type: 'code', language: 'javascript', text: "// Sample code block\nfunction greet(name) {\n  return `Hello, ${name}! Ready to learn?`;\n}\n\nconsole.log(greet('learner'));" },
      { type: 'heading', text: 'Key Takeaways' },
      { type: 'paragraph', text: 'You reviewed what this lesson covers and saw how the pieces fit together. Add your Gemini API key to unlock full AI-generated explanations, examples, and summaries for any topic you choose.' },
      { type: 'video', query: `${lessonTitle || courseTitle || 'learning'} tutorial for beginners` },
      { type: 'mcq', question: 'What unlocks full AI-generated lessons in this app?', options: ['A faster internet connection', 'A valid GEMINI_API_KEY in server/.env', 'Disabling the database', 'Nothing is needed'], answer: 1, explanation: 'Add a valid GEMINI_API_KEY to server/.env to replace this sample content with real AI output.' },
      { type: 'mcq', question: 'Why is demo/sample content useful?', options: ['It lets you test the full UI end to end', 'It permanently replaces AI', 'It skips learning', 'It deletes courses'], answer: 0, explanation: 'Demo mode lets you explore the entire experience without any API keys.' },
      { type: 'mcq', question: 'Which block types can a lesson contain?', options: ['Only text', 'Headings, paragraphs, code, video, and quizzes', 'Only videos', 'Only quizzes'], answer: 1, explanation: 'Lessons are composed of mixed content blocks rendered by the LessonRenderer.' },
      { type: 'mcq', question: 'Where do you configure your API keys?', options: ['In the browser console', 'In .env files', 'In package.json', 'You cannot'], answer: 1, explanation: 'Environment variables live in server/.env and client/.env.' },
    ],
  };
}

const DEMO_TUTOR_REPLY = 'Great question! The AI tutor needs a Gemini API key to give you a full, tailored answer. Add GEMINI_API_KEY to server/.env to enable live tutoring. In the meantime, revisit the lesson\'s Core Concepts and Key Takeaways, then try the quiz to reinforce what you learned.';

// ── Orchestrator Methods ──

/**
 * Generate a course outline.
 * @param {string} topic
 * @returns {Promise<{ course: Object, telemetry: Object }>}
 */
async function generateCourse(topic) {
  if (!isGeminiConfigured) {
    return {
      course: mockCourseOutline(topic),
      telemetry: { pipeline: 'coursePipeline', demoMode: true, latencyMs: 0 },
    };
  }

  const result = await runCoursePipeline(topic);
  logTelemetry(result.telemetry);
  return result;
}

/**
 * Generate lesson content.
 * @param {Object} params
 * @param {string} params.courseTitle
 * @param {string} params.moduleTitle
 * @param {string} params.lessonTitle
 * @param {string} [params.courseId]
 * @param {string} [params.moduleId]
 * @param {string} [params.lessonId]
 * @returns {Promise<{ lesson: Object, telemetry: Object }>}
 */
async function generateLesson(params) {
  if (!isGeminiConfigured) {
    return {
      lesson: mockLessonContent(params.courseTitle, params.moduleTitle, params.lessonTitle),
      telemetry: { pipeline: 'lessonPipeline', demoMode: true, latencyMs: 0 },
    };
  }

  const result = await runLessonPipeline(params);
  logTelemetry(result.telemetry);
  return result;
}

/**
 * Handle a tutor chat question.
 * @param {Object} params
 * @param {string} params.question
 * @param {string} [params.context]
 * @param {Array} [params.history]
 * @param {string} [params.courseId]
 * @param {string} [params.lessonId]
 * @param {string} [params.userId]
 * @returns {Promise<{ reply: string, telemetry: Object }>}
 */
async function handleTutor(params) {
  if (!isGeminiConfigured) {
    return {
      reply: DEMO_TUTOR_REPLY,
      telemetry: { pipeline: 'tutorPipeline', demoMode: true, latencyMs: 0 },
    };
  }

  const result = await runTutorPipeline(params);
  logTelemetry(result.telemetry);
  return result;
}

/**
 * Translate text to Hinglish for TTS.
 * @param {string} text
 * @returns {Promise<{ hinglishText: string, telemetry: Object }>}
 */
async function translateHinglish(text) {
  if (!isGeminiConfigured) {
    return {
      hinglishText: text,
      telemetry: { pipeline: 'ttsPipeline', demoMode: true, latencyMs: 0 },
    };
  }

  const startTime = Date.now();
  const { result: hinglishText, telemetry: at } = await convertToHinglish(text);

  const telemetry = {
    pipeline: 'ttsPipeline',
    agentsExecuted: [at],
    latencyMs: Date.now() - startTime,
  };
  logTelemetry(telemetry);

  return { hinglishText: hinglishText || text, telemetry };
}

/**
 * Index a course outline into the RAG store (called after saving a course).
 * @param {Object} course - { title, description, modules }
 * @param {string} courseId
 */
async function indexCourse(course, courseId) {
  try {
    const chunks = chunkCourse(course, courseId);
    if (chunks.length > 0) {
      await upsert(chunks);
      console.log(`[Orchestrator] Indexed ${chunks.length} chunks for course "${course.title}"`);
    }
  } catch (err) {
    console.error('[Orchestrator] Course indexing error:', err.message);
  }
}

/**
 * Remove a course from the RAG index (called on course deletion).
 * @param {string} courseId
 */
async function deindexCourse(courseId) {
  try {
    await removeByCourse(courseId);
  } catch (err) {
    console.error('[Orchestrator] Course de-indexing error:', err.message);
  }
}

// ── Telemetry Logging ──

function logTelemetry(telemetry) {
  const log = {
    timestamp: new Date().toISOString(),
    pipeline: telemetry.pipeline,
    agentsExecuted: (telemetry.agentsExecuted || []).map((a) => a.agent || 'unknown'),
    ragChunksRetrieved: telemetry.ragChunksRetrieved || 0,
    criticRetries: telemetry.criticRetries || 0,
    latencyMs: telemetry.latencyMs || 0,
    demoMode: telemetry.demoMode || false,
  };
  console.log('[Orchestrator]', JSON.stringify(log));
}

module.exports = {
  generateCourse,
  generateLesson,
  handleTutor,
  translateHinglish,
  indexCourse,
  indexLesson,
  deindexCourse,
};

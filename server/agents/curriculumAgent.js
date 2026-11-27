/**
 * CurriculumAgent — Plans structured 4-5 module × 3-4 lesson outlines.
 * Uses RAG context (if available) to avoid duplicate topics.
 */
const { callGemini } = require('./baseAgent');

const AGENT_NAME = 'CurriculumAgent';

/**
 * Generate a course outline from a topic, optionally informed by existing knowledge.
 * @param {string} topic
 * @param {string} [ragContext=''] - Retrieved context from prior courses
 * @returns {Promise<{ result: Object, telemetry: Object }>}
 */
async function planCurriculum(topic, ragContext = '') {
  const contextSection = ragContext
    ? `\n\nExisting knowledge base context (use this to avoid duplicating existing content and to build upon what already exists):\n${ragContext}\n`
    : '';

  const prompt = `You are an expert curriculum designer. Generate a comprehensive online course for the following topic: "${topic}"
${contextSection}
Return ONLY a valid JSON object in this exact format:
{
  "title": "Course Title",
  "description": "A detailed 2-3 sentence course description covering what students will learn",
  "tags": ["tag1", "tag2", "tag3", "tag4"],
  "modules": [
    {
      "title": "Module 1: Title",
      "lessons": [
        "Lesson Title 1",
        "Lesson Title 2",
        "Lesson Title 3"
      ]
    }
  ]
}

Rules:
- Generate exactly 4-5 modules
- Each module must have exactly 3-4 lessons
- Progress logically from beginner to advanced concepts
- Make titles specific and descriptive
- Tags should be relevant keywords
- Each module title MUST be unique and non-overlapping
- Each lesson title MUST be unique across the entire course
- Return raw JSON only`;

  return callGemini({ prompt, agentName: AGENT_NAME });
}

module.exports = { planCurriculum };

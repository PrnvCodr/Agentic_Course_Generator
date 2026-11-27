/**
 * LessonAuthorAgent — Generates rich lesson content, code blocks, MCQs, & YouTube queries.
 * Uses RAG context from prior lessons for continuity.
 */
const { callGemini } = require('./baseAgent');

const AGENT_NAME = 'LessonAuthorAgent';

/**
 * Generate detailed lesson content.
 * @param {Object} params
 * @param {string} params.courseTitle
 * @param {string} params.moduleTitle
 * @param {string} params.lessonTitle
 * @param {string} [params.ragContext=''] - Summaries of prior lessons for continuity
 * @param {string} [params.priorLessons=''] - Previously generated lesson summaries
 * @returns {Promise<{ result: Object, telemetry: Object }>}
 */
async function authorLesson({ courseTitle, moduleTitle, lessonTitle, ragContext = '', priorLessons = '' }) {
  const contextSection = ragContext
    ? `\n\nRelevant context from the knowledge base (use for accuracy and continuity):\n${ragContext}\n`
    : '';

  const priorSection = priorLessons
    ? `\n\nPreviously covered lessons in this course (do NOT repeat their explanations — build upon them and reference prior concepts where appropriate):\n${priorLessons}\n`
    : '';

  const prompt = `You are an expert educator. Create detailed lesson content for:
Course: "${courseTitle}"
Module: "${moduleTitle}"
Lesson: "${lessonTitle}"
${contextSection}${priorSection}
Return ONLY a valid JSON object in this exact format:
{
  "title": "${lessonTitle}",
  "objectives": [
    "Understand ...",
    "Identify ...",
    "Apply ..."
  ],
  "content": [
    { "type": "heading", "text": "Introduction" },
    { "type": "paragraph", "text": "Detailed explanation paragraph..." },
    { "type": "heading", "text": "Core Concepts" },
    { "type": "paragraph", "text": "More detailed content..." },
    { "type": "code", "language": "python", "text": "# Example code here\\nprint('Hello World')" },
    { "type": "heading", "text": "Key Takeaways" },
    { "type": "paragraph", "text": "Summary of what was covered..." },
    { "type": "video", "query": "relevant youtube search query for this lesson" },
    { "type": "mcq", "question": "Question 1?", "options": ["Option A", "Option B", "Option C", "Option D"], "answer": 0, "explanation": "Explanation of why this is correct" },
    { "type": "mcq", "question": "Question 2?", "options": ["Option A", "Option B", "Option C", "Option D"], "answer": 1, "explanation": "Explanation" },
    { "type": "mcq", "question": "Question 3?", "options": ["Option A", "Option B", "Option C", "Option D"], "answer": 2, "explanation": "Explanation" },
    { "type": "mcq", "question": "Question 4?", "options": ["Option A", "Option B", "Option C", "Option D"], "answer": 0, "explanation": "Explanation" }
  ]
}

Rules:
- objectives: exactly 3-4 learning objectives
- content: must include at least 3 headings, 3 paragraphs, 1 code block (if relevant), 1 video block, and 4 MCQs at the end
- Paragraphs should be substantial (3-5 sentences each)
- Code blocks: only include if the lesson involves programming; set language appropriately
- video query: a specific YouTube search string (e.g., "Python list comprehension tutorial")
- MCQ answer: 0-indexed integer corresponding to the correct option
- Each MCQ must have exactly 4 options
- Return raw JSON only`;

  return callGemini({ prompt, agentName: AGENT_NAME });
}

module.exports = { authorLesson };

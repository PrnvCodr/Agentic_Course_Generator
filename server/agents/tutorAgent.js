/**
 * TutorAgent — Grounded RAG Q&A tutor with course/lesson awareness.
 * Uses retrieved context and user progress for personalized answers.
 */
const { callGeminiText } = require('./baseAgent');

const AGENT_NAME = 'TutorAgent';

/**
 * Generate a tutor response grounded in course context.
 * @param {Object} params
 * @param {string} params.question - The student's question
 * @param {string} [params.context=''] - Lesson text from the frontend
 * @param {Array} [params.history=[]] - Chat history
 * @param {string} [params.ragContext=''] - Retrieved knowledge chunks
 * @param {string} [params.progressInfo=''] - User progress context
 * @returns {Promise<{ result: string, telemetry: Object }>}
 */
async function answerQuestion({ question, context = '', history = [], ragContext = '', progressInfo = '' }) {
  const convo = (history || [])
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'Student' : 'Tutor'}: ${m.content}`)
    .join('\n');

  const ragSection = ragContext
    ? `\n\nRetrieved course knowledge (ground your answer in this — cite relevant sections):\n${ragContext}\n`
    : '';

  const progressSection = progressInfo
    ? `\n\nStudent progress information:\n${progressInfo}\n`
    : '';

  const prompt = `You are a friendly, encouraging AI tutor helping a student understand a lesson. Answer concisely (2-5 sentences), clearly, and supportively. Use a simple example when it helps. If the question is unrelated to learning, gently steer back to the lesson.

IMPORTANT GROUNDING RULES:
- Base your answer STRICTLY on the retrieved course context and lesson content provided below.
- Reference the specific section or concept from the course material when answering.
- If the question goes beyond what is covered in the current lesson/course, explicitly say: "This goes beyond what we cover in this lesson, but here's a brief pointer..."
- Never make up information not supported by the provided context.

Lesson context:
${String(context || '').slice(0, 4000)}
${ragSection}${progressSection}
${convo ? `Conversation so far:\n${convo}\n` : ''}Student's question: ${question}

Tutor's answer:`;

  return callGeminiText({ prompt, agentName: AGENT_NAME });
}

module.exports = { answerQuestion };

/**
 * CriticAgent — Validates schema, factual/quiz accuracy, and grounding.
 * Returns validation result with feedback for the authoring agent to correct.
 */
const { callGemini } = require('./baseAgent');

const AGENT_NAME = 'CriticAgent';

/**
 * Validate a course outline.
 * @param {Object} course - The generated course outline
 * @returns {{ valid: boolean, issues: string[] }}
 */
function validateCourseOutline(course) {
  const issues = [];

  if (!course) { issues.push('Course outline is null/undefined'); return { valid: false, issues }; }
  if (!course.title || typeof course.title !== 'string') issues.push('Missing or invalid title');
  if (!course.description || typeof course.description !== 'string') issues.push('Missing or invalid description');
  if (!Array.isArray(course.tags) || course.tags.length < 1) issues.push('Missing or empty tags array');
  if (!Array.isArray(course.modules)) { issues.push('Missing modules array'); return { valid: false, issues }; }

  if (course.modules.length < 4 || course.modules.length > 5) {
    issues.push(`Expected 4-5 modules, got ${course.modules.length}`);
  }

  const moduleTitles = new Set();
  const allLessonTitles = new Set();

  for (let i = 0; i < course.modules.length; i++) {
    const mod = course.modules[i];
    if (!mod.title) issues.push(`Module ${i} missing title`);

    if (moduleTitles.has(mod.title?.toLowerCase())) {
      issues.push(`Duplicate module title: "${mod.title}"`);
    }
    moduleTitles.add(mod.title?.toLowerCase());

    if (!Array.isArray(mod.lessons)) {
      issues.push(`Module ${i} missing lessons array`);
      continue;
    }

    if (mod.lessons.length < 3 || mod.lessons.length > 4) {
      issues.push(`Module ${i} should have 3-4 lessons, got ${mod.lessons.length}`);
    }

    for (let j = 0; j < mod.lessons.length; j++) {
      const lesson = mod.lessons[j];
      const lessonTitle = typeof lesson === 'string' ? lesson : lesson?.title;
      if (!lessonTitle) issues.push(`Module ${i}, Lesson ${j} missing title`);

      if (allLessonTitles.has(lessonTitle?.toLowerCase())) {
        issues.push(`Duplicate lesson title across course: "${lessonTitle}"`);
      }
      allLessonTitles.add(lessonTitle?.toLowerCase());
    }
  }

  return { valid: issues.length === 0, issues };
}

/**
 * Validate lesson content against the frontend's LessonRenderer schema.
 * @param {Object} lesson - The generated lesson
 * @returns {{ valid: boolean, issues: string[] }}
 */
function validateLessonContent(lesson) {
  const issues = [];

  if (!lesson) { issues.push('Lesson is null/undefined'); return { valid: false, issues }; }
  if (!lesson.title || typeof lesson.title !== 'string') issues.push('Missing or invalid title');

  if (!Array.isArray(lesson.objectives) || lesson.objectives.length < 3) {
    issues.push(`Expected 3-4 objectives, got ${lesson.objectives?.length || 0}`);
  }

  if (!Array.isArray(lesson.content) || lesson.content.length === 0) {
    issues.push('Missing or empty content array');
    return { valid: false, issues };
  }

  const validTypes = new Set(['heading', 'paragraph', 'code', 'video', 'mcq']);
  let headingCount = 0, paragraphCount = 0, mcqCount = 0, videoCount = 0;

  for (let i = 0; i < lesson.content.length; i++) {
    const block = lesson.content[i];

    if (!block.type || !validTypes.has(block.type)) {
      issues.push(`Content block ${i}: invalid type "${block.type}"`);
      continue;
    }

    switch (block.type) {
      case 'heading':
        headingCount++;
        if (!block.text) issues.push(`Content block ${i} (heading): missing text`);
        break;
      case 'paragraph':
        paragraphCount++;
        if (!block.text) issues.push(`Content block ${i} (paragraph): missing text`);
        break;
      case 'code':
        if (!block.text) issues.push(`Content block ${i} (code): missing text`);
        if (!block.language) issues.push(`Content block ${i} (code): missing language`);
        break;
      case 'video':
        videoCount++;
        if (!block.query) issues.push(`Content block ${i} (video): missing query`);
        break;
      case 'mcq':
        mcqCount++;
        if (!block.question) issues.push(`Content block ${i} (mcq): missing question`);
        if (!Array.isArray(block.options) || block.options.length !== 4) {
          issues.push(`Content block ${i} (mcq): must have exactly 4 options`);
        }
        if (typeof block.answer !== 'number' || block.answer < 0 || block.answer > 3) {
          issues.push(`Content block ${i} (mcq): answer must be 0-3, got ${block.answer}`);
        }
        if (!block.explanation) issues.push(`Content block ${i} (mcq): missing explanation`);
        break;
    }
  }

  if (headingCount < 3) issues.push(`Expected at least 3 headings, got ${headingCount}`);
  if (paragraphCount < 3) issues.push(`Expected at least 3 paragraphs, got ${paragraphCount}`);
  if (mcqCount < 4) issues.push(`Expected at least 4 MCQs, got ${mcqCount}`);

  return { valid: issues.length === 0, issues };
}

/**
 * Ask CriticAgent (via Gemini) to review and suggest improvements.
 * Used when structural validation passes but we want factual/pedagogical review.
 * @param {string} type - 'course' or 'lesson'
 * @param {Object} content - The content to review
 * @param {string[]} issues - Structural issues found
 * @returns {Promise<{ result: Object, telemetry: Object }>}
 */
async function reviewWithAI(type, content, issues = []) {
  const prompt = `You are a strict educational content critic. Review this ${type} content for:
1. Factual accuracy
2. Pedagogical quality
3. Schema compliance

Content to review:
${JSON.stringify(content, null, 2)}

${issues.length > 0 ? `Known structural issues:\n${issues.map((i) => `- ${i}`).join('\n')}\n` : ''}

Return a JSON object:
{
  "valid": true/false,
  "issues": ["issue1", "issue2"],
  "suggestions": ["suggestion1"]
}

If the content is well-formed and factually reasonable, set valid to true with an empty issues array.`;

  return callGemini({ prompt, agentName: AGENT_NAME, maxRetries: 1 });
}

module.exports = { validateCourseOutline, validateLessonContent, reviewWithAI };

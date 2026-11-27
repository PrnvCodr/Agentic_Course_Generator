/**
 * Semantic / recursive text chunker for courses, modules, and lessons.
 * Produces overlapping text chunks with metadata for RAG indexing.
 */

const MAX_CHUNK_SIZE = 1200; // characters per chunk
const CHUNK_OVERLAP = 150;
const MIN_CHUNK_SIZE = 100;

/**
 * Split text into overlapping chunks.
 * @param {string} text
 * @param {Object} meta - Base metadata to attach to every chunk
 * @returns {{ text: string, meta: Object }[]}
 */
function chunkText(text, meta = {}) {
  if (!text || text.length < MIN_CHUNK_SIZE) {
    return text ? [{ text, meta }] : [];
  }

  const chunks = [];
  // Split on paragraph/double-newline boundaries first
  const paragraphs = text.split(/\n\n+/);
  let buffer = '';

  for (const para of paragraphs) {
    if ((buffer + '\n\n' + para).length > MAX_CHUNK_SIZE && buffer.length >= MIN_CHUNK_SIZE) {
      chunks.push({ text: buffer.trim(), meta: { ...meta, chunkIndex: chunks.length } });
      // Keep overlap
      const words = buffer.split(/\s+/);
      const overlapWords = words.slice(-Math.ceil(CHUNK_OVERLAP / 6));
      buffer = overlapWords.join(' ') + '\n\n' + para;
    } else {
      buffer = buffer ? buffer + '\n\n' + para : para;
    }
  }

  if (buffer.trim().length >= MIN_CHUNK_SIZE) {
    chunks.push({ text: buffer.trim(), meta: { ...meta, chunkIndex: chunks.length } });
  } else if (buffer.trim().length > 0 && chunks.length > 0) {
    // Append small remainder to last chunk
    chunks[chunks.length - 1].text += '\n\n' + buffer.trim();
  } else if (buffer.trim().length > 0) {
    chunks.push({ text: buffer.trim(), meta: { ...meta, chunkIndex: 0 } });
  }

  return chunks;
}

/**
 * Chunk a lesson's content blocks into indexable text chunks.
 * @param {{ content: Array, title: string, objectives: string[] }} lesson
 * @param {{ courseId: string, moduleId: string, lessonId: string, courseTitle: string, moduleTitle: string }} meta
 * @returns {{ text: string, meta: Object }[]}
 */
function chunkLesson(lesson, meta) {
  const parts = [];

  // Title + objectives as a summary chunk
  if (lesson.title) parts.push(`# ${lesson.title}`);
  if (lesson.objectives?.length) {
    parts.push('Learning Objectives:\n' + lesson.objectives.map((o) => `- ${o}`).join('\n'));
  }

  // Extract text from content blocks
  for (const block of lesson.content || []) {
    switch (block.type) {
      case 'heading':
        parts.push(`\n## ${block.text}`);
        break;
      case 'paragraph':
        parts.push(block.text);
        break;
      case 'code':
        parts.push(`Code (${block.language || 'code'}):\n${block.text}`);
        break;
      case 'mcq':
        parts.push(
          `Quiz: ${block.question}\nOptions: ${(block.options || []).join(', ')}\nAnswer: ${block.options?.[block.answer] || ''}\nExplanation: ${block.explanation || ''}`
        );
        break;
      // Skip video blocks — they're just search queries
      default:
        break;
    }
  }

  const fullText = parts.join('\n\n');
  return chunkText(fullText, {
    ...meta,
    title: lesson.title,
    type: 'lesson',
  });
}

/**
 * Chunk a course outline into indexable text chunks.
 * @param {{ title: string, description: string, modules: Array }} course
 * @param {string} courseId
 * @returns {{ text: string, meta: Object }[]}
 */
function chunkCourse(course, courseId) {
  const parts = [`# ${course.title}`, course.description || ''];

  for (const mod of course.modules || []) {
    const modTitle = mod.title || '';
    const lessons = (mod.lessons || [])
      .map((ls) => (typeof ls === 'string' ? ls : ls.title))
      .join(', ');
    parts.push(`## ${modTitle}\nLessons: ${lessons}`);
  }

  return chunkText(parts.join('\n\n'), {
    courseId,
    type: 'course_outline',
    title: course.title,
  });
}

module.exports = { chunkText, chunkLesson, chunkCourse };

const { GoogleGenerativeAI } = require('@google/generative-ai');

const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || '').trim();

// Gemini counts as configured only with a real, non-placeholder key.
const isGeminiConfigured =
  GEMINI_API_KEY.length > 10 && !GEMINI_API_KEY.includes('YOUR_GEMINI');

const genAI = isGeminiConfigured ? new GoogleGenerativeAI(GEMINI_API_KEY) : null;

if (!isGeminiConfigured) {
  console.warn('[AI] GEMINI_API_KEY not configured — serving sample content (demo mode).');
}

/**
 * Generate a structured course outline from a topic prompt.
 * Falls back to sample content when no API key is configured.
 */
const generateCourseOutline = async (topic) => {
  if (!isGeminiConfigured) return mockCourseOutline(topic);

  const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

  const prompt = `You are an expert curriculum designer. Generate a comprehensive online course for the following topic: "${topic}"

Return ONLY a valid JSON object (no markdown, no backticks, no explanation) in this exact format:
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
- Return raw JSON only`;

  const result = await model.generateContent(prompt);
  const text = result.response.text().trim();
  
  // Strip markdown backticks if present
  const cleaned = text.replace(/^```json\n?/i, '').replace(/^```\n?/i, '').replace(/\n?```$/i, '').trim();
  
  return JSON.parse(cleaned);
};

/**
 * Generate detailed lesson content from course/module/lesson context.
 */
const generateLessonContent = async (courseTitle, moduleTitle, lessonTitle) => {
  if (!isGeminiConfigured) return mockLessonContent(courseTitle, moduleTitle, lessonTitle);

  const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

  const prompt = `You are an expert educator. Create detailed lesson content for:
Course: "${courseTitle}"
Module: "${moduleTitle}"
Lesson: "${lessonTitle}"

Return ONLY a valid JSON object (no markdown, no backticks, no explanation) in this exact format:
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
    { "type": "code", "language": "python", "text": "# Example code here\nprint('Hello World')" },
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
- Return raw JSON only`;

  const result = await model.generateContent(prompt);
  const text = result.response.text().trim();
  const cleaned = text.replace(/^```json\n?/i, '').replace(/^```\n?/i, '').replace(/\n?```$/i, '').trim();
  
  return JSON.parse(cleaned);
};

/**
 * Translate text to Hinglish using Gemini.
 */
const translateToHinglish = async (text) => {
  if (!isGeminiConfigured) return text;

  const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

  const prompt = `Translate the following educational English text into Hinglish (a natural mix of Hindi and English commonly spoken in India). Keep technical terms in English. Make it conversational and easy to understand for students with partial English fluency.

Text to translate:
"${text}"

Return only the translated Hinglish text, no explanation.`;

  const result = await model.generateContent(prompt);
  return result.response.text().trim();
};

/**
 * Answer a student's question about a lesson (AI tutor).
 */
const generateTutorReply = async (question, context = '', history = []) => {
  if (!isGeminiConfigured) {
    return 'Great question! The AI tutor needs a Gemini API key to give you a full, tailored answer. Add GEMINI_API_KEY to server/.env to enable live tutoring. In the meantime, revisit the lesson\'s Core Concepts and Key Takeaways, then try the quiz to reinforce what you learned.';
  }

  const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
  const convo = (history || [])
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'Student' : 'Tutor'}: ${m.content}`)
    .join('\n');

  const prompt = `You are a friendly, encouraging AI tutor helping a student understand a lesson. Answer concisely (2-5 sentences), clearly, and supportively. Use a simple example when it helps. If the question is unrelated to learning, gently steer back to the lesson.

Lesson context:
${String(context || '').slice(0, 4000)}

${convo ? `Conversation so far:\n${convo}\n` : ''}Student's question: ${question}

Tutor's answer:`;

  const result = await model.generateContent(prompt);
  return result.response.text().trim();
};

// ── Demo-mode sample content (used when GEMINI_API_KEY is not configured) ──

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

module.exports = { generateCourseOutline, generateLessonContent, translateToHinglish, generateTutorReply };

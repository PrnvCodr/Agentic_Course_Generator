const { z } = require('zod');

const generateCourseSchema = z.object({
  topic: z.string().trim().min(3, 'Please provide a valid topic (at least 3 characters)').max(200),
});

const generateLessonSchema = z.object({
  courseTitle: z.string().trim().min(1, 'courseTitle is required'),
  moduleTitle: z.string().trim().min(1, 'moduleTitle is required'),
  lessonTitle: z.string().trim().min(1, 'lessonTitle is required'),
});

const tutorSchema = z.object({
  question: z.string().trim().min(1, 'question is required').max(2000),
  context: z.string().max(8000).optional(),
  history: z
    .array(z.object({ role: z.string(), content: z.string() }))
    .max(20)
    .optional(),
});

const ttsSchema = z.object({
  text: z.string().trim().min(1, 'text is required'),
});

module.exports = { generateCourseSchema, generateLessonSchema, tutorSchema, ttsSchema };

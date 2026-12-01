const { z } = require('zod');

const title = z.string().trim().min(1).max(250);
const id = z.string().regex(/^[a-f0-9]{24}$/i);
const generateCourseSchema = z.object({
  topic: z.string().trim().min(3).max(200),
  courseId: id.optional(),
});
const generateLessonSchema = z.object({
  courseTitle: title, moduleTitle: title, lessonTitle: title,
  courseId: id.optional(), lessonId: id.optional(),
});
const tutorSchema = z.object({
  question: z.string().trim().min(1).max(2000),
  courseId: id.optional(), lessonId: id.optional(),
  context: z.string().max(6000).optional(),
  history: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(2000) })).max(12).optional(),
});
const ttsSchema = z.object({ text: z.string().trim().min(1).max(2000) });
const citationsSchema = z.array(z.object({
  id: z.string().max(100), name: title, page: z.number().int().min(1), excerpt: z.string().max(1500),
})).max(8);
const outlineSchema = z.object({
  title,
  description: z.string().max(2000).default(''),
  tags: z.array(title).max(10).default([]),
  modules: z.array(z.object({
    title, lessons: z.array(z.union([title, z.object({ title })])).min(1).max(8),
  })).min(1).max(8),
  citations: citationsSchema.optional(),
});
const lessonSchema = z.object({
  title, objectives: z.array(title).max(10),
  content: z.array(z.discriminatedUnion('type', [
    z.object({ type: z.enum(['heading', 'paragraph']), text: z.string().max(6000) }),
    z.object({ type: z.literal('code'), language: z.string().max(50), text: z.string().max(6000) }),
    z.object({ type: z.literal('video'), query: title }),
    z.object({ type: z.literal('mcq'), question: title, options: z.tuple([title, title, title, title]), answer: z.number().int().min(0).max(3), explanation: z.string().max(1500) }),
  ])).min(1).max(32),
});
const progressSchema = z.object({
  completedLessons: z.array(z.string().regex(/^\d{1,2}-\d{1,2}$/)).max(100).optional(),
  quizScores: z.record(z.string().regex(/^\d{1,2}-\d{1,2}$/), z.object({
    correct: z.number().int().min(0).max(32), total: z.number().int().min(1).max(32),
  }).refine(({ correct, total }) => correct <= total)).optional(),
  lastLesson: z.string().max(150).optional(),
});
module.exports = { id, generateCourseSchema, generateLessonSchema, tutorSchema, ttsSchema, outlineSchema, lessonSchema, progressSchema };

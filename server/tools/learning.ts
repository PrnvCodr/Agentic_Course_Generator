import { tool } from '@langchain/core/tools';
import { z } from 'zod';
import Course from '../models/Course.js';
import Lesson from '../models/Lesson.js';
import Module from '../models/Module.js';
import Progress from '../models/Progress.js';
import { ApiError } from '../ai/provider.ts';
import { pointId } from '../rag/chunking.ts';
import { ownedCourse } from '../rag/documents.ts';
import { retrieve } from '../rag/retrieval.ts';
import type { Evidence } from '../rag/ranking.ts';
import type { Scope } from '../rag/vectors.ts';

export async function lessonEvidence(scope: Scope, lessonId: string): Promise<Evidence[]> {
  await ownedCourse(scope);
  const lesson = await Lesson.findById(lessonId).lean();
  const parent = lesson && await Module.exists({ _id: lesson.module, course: scope.courseId });
  if (!lesson || !parent) throw new ApiError(404, 'lesson_not_found', 'Lesson not found.');
  return lesson.content.filter((block) => block.type === 'paragraph' || block.type === 'code')
    .slice(0, 4).map((block, index) => ({
      id: pointId(`lesson:${lessonId}:${index}`), documentId: lessonId, name: `Lesson: ${lesson.title}`,
      text: String(block.text).slice(0, 850), page: 1, offset: index,
    }));
}

export async function learnerProgress(scope: Scope) {
  await ownedCourse(scope);
  const progress = await Progress.findOne({ user: scope.owner, course: scope.courseId }).lean();
  return {
    completedLessons: progress?.completedLessons ?? [],
    quizScores: progress?.quizScores ?? {},
    lastLesson: progress?.lastLesson ?? '',
  };
}

export async function courseInformation(scope: Scope) {
  await ownedCourse(scope);
  return Course.findOne({ _id: scope.courseId, creator: scope.owner })
    .select('title description modules')
    .populate({ path: 'modules', select: 'title order lessons', populate: { path: 'lessons', select: 'title order' } })
    .lean();
}

export async function recommend(scope: Scope) {
  const [course, progress] = await Promise.all([courseInformation(scope), learnerProgress(scope)]);
  const completed = new Set(progress.completedLessons);
  const weak = new Set(Object.entries(progress.quizScores as Record<string, { correct: number; total: number }>)
    .filter(([, score]) => score.total > 0 && score.correct / score.total < 0.7).map(([key]) => key));
  const modules = (course?.modules ?? []) as unknown as { lessons: { title: string }[] }[];
  const lessons = modules.flatMap((mod, mi) => mod.lessons.map(({ title }, li) => ({
    title, path: `/course/${scope.courseId}/module/${mi}/lesson/${li}`, key: `${mi}-${li}`,
  })));
  const lesson = lessons.find((row) => weak.has(row.key)) ?? lessons.find((row) => !completed.has(row.key));
  return lesson ? { ...lesson, reason: weak.has(lesson.key) ? 'Review a lesson with a low quiz score.' : 'Continue with your first incomplete lesson.' } : null;
}

export const searchInput = z.object({
  query: z.string().trim().min(1).max(2000),
  strategy: z.enum(['dense', 'hybrid', 'lexical']).default('hybrid'),
});

export function scopedTools(scope: Scope) {
  return {
    search: tool(({ query, strategy }) => retrieve(scope, query, strategy), {
      name: 'search_documents', description: 'Search indexed documents for this course.', schema: searchInput,
    }),
    lesson: tool(({ lessonId }) => lessonEvidence(scope, lessonId), {
      name: 'lesson_context', description: 'Read lesson excerpts from this course.', schema: z.object({ lessonId: z.string().regex(/^[a-f0-9]{24}$/i) }),
    }),
    course: tool(() => courseInformation(scope), {
      name: 'course_info', description: 'Get the course outline.', schema: z.object({}),
    }),
    progress: tool(() => learnerProgress(scope), {
      name: 'learner_progress', description: 'Read the learner’s progress and quiz scores.', schema: z.object({}),
    }),
    next: tool(() => recommend(scope), {
      name: 'next_lesson', description: 'Recommend a review or first incomplete lesson.', schema: z.object({}),
    }),
  };
}

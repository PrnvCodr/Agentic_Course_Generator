import { z } from 'zod';
import KnowledgeDocument from '../models/KnowledgeDocument.js';
import TutorMemory from '../models/TutorMemory.js';
import { cached, digest, scopedKey } from '../infra/cache.ts';
import { ownedCourse } from '../rag/documents.ts';
import { terms } from '../rag/ranking.ts';
import { learnerProgress, lessonEvidence } from '../tools/learning.ts';
import { runWorkflow } from './workflows.ts';
import type { WorkflowInput } from './workflows.ts';
import type { Scope } from '../rag/vectors.ts';

export const preferenceInput = z.object({
  experience: z.enum(['beginner', 'intermediate', 'advanced']),
  style: z.enum(['examples', 'concise', 'step_by_step']),
});

export async function getMemory(scope: Scope) {
  await ownedCourse(scope);
  return TutorMemory.findOne(scope).lean();
}

export async function setPreferences(scope: Scope, preferences: z.infer<typeof preferenceInput>) {
  await ownedCourse(scope);
  await TutorMemory.findOneAndUpdate(scope, { $set: { preferences } }, { upsert: true });
}

export async function clearMemory(scope: Scope) {
  await ownedCourse(scope);
  await TutorMemory.deleteOne(scope);
}

export async function documentRevision(scope: Scope) {
  const documents = await KnowledgeDocument.find({ ...scope, status: 'ready' }).select('version mode').lean();
  return documents.map(({ version, mode }) => `${version}:${mode}`).sort().join('|');
}

export async function tutor(input: WorkflowInput & { scope: Scope }) {
  const { scope, query, lessonId, signal } = input;
  await ownedCourse(scope);
  await TutorMemory.init();
  // Create the memory row first so deletion during a run cannot recreate it.
  const entry = await TutorMemory.findOneAndUpdate(scope, { $setOnInsert: scope }, { upsert: true, new: true }).lean();
  const [revision, progress] = await Promise.all([documentRevision(scope), learnerProgress(scope)]);
  const turns = entry?.turns ?? [];
  const recent = turns.slice(-4).map(({ question, reply }) => ({ question, reply }));
  const past = turns.slice(0, -4);
  const topics = [...new Set(past.flatMap((turn) => turn.topics))].slice(-12);
  const queryWords = new Set(terms(query));
  const summaries = past.filter((turn) => turn.topics.some((term) => queryWords.has(term)))
    .slice(-3).map((turn) => (turn.question ?? '').slice(0, 140));
  const learner = {
    preferences: entry?.preferences ?? {},
    completedLessons: progress.completedLessons.length,
    weakLessons: Object.entries(progress.quizScores as Record<string, { correct: number; total: number }>)
      .filter(([, score]) => score.total && score.correct / score.total < 0.7).map(([key]) => key).slice(-8),
    topics, summaries,
  };
  const lessonCacheVersion = lessonId ? digest(await lessonEvidence(scope, lessonId)) : '';
  const key = scopedKey('tutor', scope, revision, { query, lessonCacheVersion, lessonId, memory: String(entry?._id), recent, learner });
  const run = () => runWorkflow('tutor', { ...input, history: recent, learner });
  const result = await cached(key, 300, run, true);
  signal?.throwIfAborted();
  await TutorMemory.updateOne({ ...scope, _id: entry?._id }, {
    $push: { turns: { $each: [{
      question: query, reply: result.reply, citations: result.citations,
      topics: [...new Set(terms(query))].slice(0, 8), createdAt: new Date(),
    }], $slice: -30 } },
  });
  return result;
}

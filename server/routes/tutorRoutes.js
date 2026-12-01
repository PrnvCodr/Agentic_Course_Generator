const express = require('express');
const { generateTutorReply } = require('../services/promptService');
const { demoOrAuth, requireAuth } = require('../middlewares/authMiddleware');
const { reserveAI } = require('../ai/quotas');
const { ApiError } = require('../ai/provider.ts');
const { tutor, getMemory, setPreferences, clearMemory, preferenceInput } = require('../agents/tutoring.ts');
const { recommend } = require('../tools/learning.ts');
const { verifiedStream } = require('../infra/stream');
const validate = require('../middlewares/validate');
const { tutorSchema, id } = require('../validators/schemas');

const router = express.Router();
async function answer(req, options = {}) {
  const { question, courseId, lessonId } = req.body;
  if (req.demo) {
    const reply = await generateTutorReply(question, '', [], { demo: true });
    return { success: true, reply, citations: [] };
  }
  if (!courseId) throw new ApiError(400, 'missing_course', 'Save the course before using the live tutor.');
  const scope = { owner: req.auth.payload.sub, courseId };
  const result = await tutor({ query: question, scope, lessonId, ...options });
  return { success: true, ...result };
}

router.post('/tutor', demoOrAuth, validate(tutorSchema), reserveAI, async (req, res, next) => {
  if (req.get('Accept')?.includes('text/event-stream')) return verifiedStream(answer)(req, res, next);
  try {
    res.json(await answer(req, { signal: AbortSignal.timeout(90000) }));
  } catch (error) {
    next(error);
  }
});

function privateCourse(handler) {
  return async (req, res, next) => {
    try {
      const courseId = id.safeParse(req.params.courseId);
      if (!courseId.success) throw new ApiError(400, 'invalid_course', 'Invalid course ID.');
      await handler(req, res, { owner: req.auth.payload.sub, courseId: courseId.data });
    } catch (error) {
      next(error);
    }
  };
}
const memoryRoute = '/courses/:courseId/memory';
router.get(memoryRoute, requireAuth, privateCourse(async (_req, res, scope) => {
  const data = await getMemory(scope);
  res.json({ turns: data?.turns ?? [], preferences: data?.preferences ?? null });
}));
router.delete(memoryRoute, requireAuth, privateCourse(async (_req, res, scope) => {
  await clearMemory(scope);
  res.status(204).end();
}));
router.put(memoryRoute, requireAuth, validate(preferenceInput), privateCourse(async (req, res, scope) => {
  await setPreferences(scope, req.body);
  res.status(204).end();
}));
router.get('/courses/:courseId/next-lesson', requireAuth, privateCourse(async (_req, res, scope) => {
  res.json({ lesson: await recommend(scope) });
}));

module.exports = router;

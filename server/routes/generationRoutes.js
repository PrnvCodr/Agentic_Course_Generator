const express = require('express');
const { z } = require('zod');
const { ApiError } = require('../ai/provider.ts');
const { reserveAI } = require('../ai/quotas');
const { requireAuth } = require('../middlewares/authMiddleware');
const validate = require('../middlewares/validate');
const { generateCourseSchema, id } = require('../validators/schemas');
const { createGeneration, findGeneration, cancelGeneration } = require('../infra/jobs.ts');

const router = express.Router();
const base = '/courses/:courseId/generation';
const params = z.object({ courseId: id, jobId: z.string().regex(/^[a-f0-9]{64}$/).optional() });
function privateJob(handler) {
  return async (req, res, next) => {
    try {
      const args = params.safeParse(req.params);
      if (!args.success) throw new ApiError(400, 'invalid_id', 'Invalid course or job ID.');
      const scope = { owner: req.auth.payload.sub, courseId: args.data.courseId };
      await handler(req, res, scope, args.data.jobId);
    } catch (error) { next(error); }
  };
}
function describe(job) {
  const { _id, status, timeline, course, error, code, usage } = job;
  return { id: _id, status, timeline, course, error, code, usage };
}

router.post(base, requireAuth, validate(generateCourseSchema), reserveAI, privateJob(async (req, res, scope) => {
  res.status(202).json({ job: describe(await createGeneration(scope, req.body.topic)) });
}));
router.get(`${base}/:jobId`, requireAuth, privateJob(async (_req, res, scope, id) => {
  res.json({ job: describe(await findGeneration(scope, id)) });
}));
router.delete(`${base}/:jobId`, requireAuth, privateJob(async (_req, res, scope, id) => {
  await cancelGeneration(scope, id);
  res.status(204).end();
}));
module.exports = router;

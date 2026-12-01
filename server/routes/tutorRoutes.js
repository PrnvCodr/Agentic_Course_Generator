const express = require('express');
const router = express.Router();
const { generateTutorReply } = require('../services/promptService');
const { demoOrAuth } = require('../middlewares/authMiddleware');
const { reserveAI } = require('../ai/quotas');
const { runWorkflow } = require('../agents/workflows.ts');
const validate = require('../middlewares/validate');
const { tutorSchema } = require('../validators/schemas');

/**
 * POST /api/tutor — ask the AI tutor a question about the current lesson.
 */
router.post('/tutor', demoOrAuth, validate(tutorSchema), reserveAI, async (req, res, next) => {
  try {
    const { question, courseId, lessonId } = req.body;
    if (req.demo) {
      const reply = await generateTutorReply(question, '', [], { demo: true });
      return res.json({ success: true, reply, citations: [] });
    }
    const scope = courseId ? { owner: req.auth.payload.sub, courseId } : undefined;
    const answer = await runWorkflow('tutor', { query: question, scope, lessonId });
    res.json({ success: true, ...answer });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

const express = require('express');
const router = express.Router();
const { handleTutor } = require('../orchestrator/orchestrator');
const validate = require('../middlewares/validate');
const { tutorSchema } = require('../validators/schemas');

/**
 * POST /api/tutor — ask the AI tutor a question about the current lesson.
 * Routes through the Agentic RAG TutorPipeline.
 * Response: { success: true, reply: "..." }
 */
router.post('/tutor', validate(tutorSchema), async (req, res, next) => {
  try {
    const { question, context, history } = req.body;

    const { reply } = await handleTutor({
      question,
      context,
      history,
      // If the frontend ever sends courseId/lessonId, they'll be picked up here
      courseId: req.body.courseId,
      lessonId: req.body.lessonId,
      userId: req.auth?.payload?.sub,
    });

    res.json({ success: true, reply });
  } catch (error) {
    console.error('Tutor error:', error.message);
    next(error);
  }
});

module.exports = router;
